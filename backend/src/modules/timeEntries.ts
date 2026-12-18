import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { supabaseAdmin as db } from '../lib/supabase';
import { HttpError, unwrap } from '../lib/errors';
import { authenticate, requireStaff } from '../lib/auth';
import { EntryRow, loadRules, present } from '../services/calc';

const SELECT = '*, breaks(*), shift:shifts(planned_start, planned_end, location)';
const ADMIN_SELECT = SELECT + ', profiles!time_entries_user_id_fkey(name)';
const idParam = z.object({ id: z.string().uuid() });

async function getOwnedEntry(entryId: string, userId: string): Promise<EntryRow> {
  const rows = unwrap(await db.from('time_entries').select(SELECT).eq('id', entryId).eq('user_id', userId)) as unknown as EntryRow[];
  if (!rows.length) throw new HttpError(404, 'Time entry not found');
  return rows[0];
}

export async function timeEntryRoutes(app: FastifyInstance) {
  // ---------- CLOCK IN ----------
  app.post('/time-entries/clock-in', { preHandler: authenticate }, async (req, reply) => {
    const now = new Date();
    const lo = new Date(now.getTime() - 12 * 3600e3).toISOString();
    const hi = new Date(now.getTime() + 12 * 3600e3).toISOString();
    const shifts = unwrap(await db.from('shifts').select('id, planned_start')
      .eq('user_id', req.user.id).eq('cancelled', false).gte('planned_start', lo).lte('planned_start', hi));
    const nearest = [...shifts].sort((a, b) =>
      Math.abs(new Date(a.planned_start).getTime() - now.getTime()) -
      Math.abs(new Date(b.planned_start).getTime() - now.getTime()))[0];

    // The partial unique index turns a double-clock-in into a 409.
    const created = unwrap(await db.from('time_entries').insert({
      user_id: req.user.id, shift_id: nearest?.id ?? null, clock_in: now.toISOString(),
    }).select(SELECT).single()) as unknown as EntryRow;
    return reply.code(201).send(present(created, await loadRules()));
  });

  // ---------- CLOCK OUT ----------
  app.post('/time-entries/clock-out', { preHandler: authenticate }, async (req) => {
    const open = unwrap(await db.from('time_entries').select('id')
      .eq('user_id', req.user.id).is('clock_out', null)) ;
    if (!open.length) throw new HttpError(409, 'You are not clocked in');
    const now = new Date().toISOString();
    // close a running break first so it is counted correctly
    unwrap(await db.from('breaks').update({ end_at: now }).eq('time_entry_id', open[0].id).is('end_at', null).select());
    unwrap(await db.from('time_entries').update({ clock_out: now }).eq('id', open[0].id).select());
    const entry = await getOwnedEntry(open[0].id, req.user.id);
    return present(entry, await loadRules());   // includes the applied break-rule result
  });

  // ---------- BREAKS ----------
  app.post('/time-entries/:id/breaks', { preHandler: authenticate }, async (req, reply) => {
    const { id } = idParam.parse(req.params);
    const entry = await getOwnedEntry(id, req.user.id);
    if (entry.clock_out) throw new HttpError(409, 'Entry is already closed');
    const brk = unwrap(await db.from('breaks')
      .insert({ time_entry_id: id, start_at: new Date().toISOString() }).select().single());
    return reply.code(201).send(brk);
  });

  app.patch('/breaks/:id/end', { preHandler: authenticate }, async (req) => {
    const { id } = idParam.parse(req.params);
    const brk = unwrap(await db.from('breaks').select('id, time_entry_id, end_at').eq('id', id));
    if (!brk.length) throw new HttpError(404, 'Break not found');
    await getOwnedEntry(brk[0].time_entry_id, req.user.id);   // ownership check
    if (brk[0].end_at) throw new HttpError(409, 'Break already ended');
    return unwrap(await db.from('breaks').update({ end_at: new Date().toISOString() }).eq('id', id).select().single());
  });

  // ---------- LISTS ----------
  app.get('/time-entries/my', { preHandler: authenticate }, async (req) => {
    const q = z.object({
      page: z.coerce.number().int().min(1).default(1),
      page_size: z.coerce.number().int().min(1).max(100).default(20),
      from: z.coerce.date().optional(), to: z.coerce.date().optional(),
    }).parse(req.query);
    const fromIdx = (q.page - 1) * q.page_size;
    let query = db.from('time_entries').select(SELECT, { count: 'exact' })
      .eq('user_id', req.user.id).order('clock_in', { ascending: false }).range(fromIdx, fromIdx + q.page_size - 1);
    if (q.from) query = query.gte('clock_in', q.from.toISOString());
    if (q.to) query = query.lte('clock_in', q.to.toISOString());
    const res = await query;
    const rows = unwrap(res) as unknown as EntryRow[];
    const rules = await loadRules();
    return { data: rows.map((r) => present(r, rules)), page: q.page, page_size: q.page_size, total: res.count ?? 0 };
  });

  app.get('/time-entries', { preHandler: requireStaff }, async (req) => {
    const q = z.object({
      employee_id: z.string().uuid().optional(),
      status: z.enum(['pending', 'approved', 'corrected']).optional(),
      from: z.coerce.date().optional(), to: z.coerce.date().optional(),
      page: z.coerce.number().int().min(1).default(1),
      page_size: z.coerce.number().int().min(1).max(100).default(25),
    }).parse(req.query);
    const fromIdx = (q.page - 1) * q.page_size;
    let query = db.from('time_entries').select(ADMIN_SELECT, { count: 'exact' })
      .order('clock_in', { ascending: false }).range(fromIdx, fromIdx + q.page_size - 1);
    if (q.employee_id) query = query.eq('user_id', q.employee_id);
    if (q.status) query = query.eq('status', q.status);
    if (q.from) query = query.gte('clock_in', q.from.toISOString());
    if (q.to) query = query.lte('clock_in', q.to.toISOString());
    const res = await query;
    const rows = unwrap(res) as unknown as EntryRow[];
    const rules = await loadRules();
    return { data: rows.map((r) => present(r, rules)), page: q.page, page_size: q.page_size, total: res.count ?? 0 };
  });

  // ---------- ADMIN: CORRECT + APPROVE ----------
  app.patch('/time-entries/:id', { preHandler: requireStaff }, async (req) => {
    const { id } = idParam.parse(req.params);
    const b = z.object({
      clock_in: z.coerce.date().optional(),
      clock_out: z.coerce.date().optional(),
      note: z.string().trim().min(3, 'A correction note is mandatory').max(500),
    }).refine((v) => v.clock_in || v.clock_out, { message: 'Provide clock_in and/or clock_out' }).parse(req.body);

    const current = unwrap(await db.from('time_entries').select('clock_in, clock_out').eq('id', id));
    if (!current.length) throw new HttpError(404, 'Time entry not found');
    const newIn = b.clock_in ?? new Date(current[0].clock_in);
    const newOut = b.clock_out ?? (current[0].clock_out ? new Date(current[0].clock_out) : null);
    if (newOut && newOut <= newIn) throw new HttpError(400, 'clock_out must be after clock_in');

    unwrap(await db.from('time_entries').update({
      clock_in: newIn.toISOString(), clock_out: newOut?.toISOString() ?? null,
      status: 'corrected', corrected_by: req.user.id, correction_note: b.note,
    }).eq('id', id).select());
    const rows = unwrap(await db.from('time_entries').select(ADMIN_SELECT).eq('id', id)) as unknown as EntryRow[];
    return present(rows[0], await loadRules());
  });

  app.patch('/time-entries/:id/approve', { preHandler: requireStaff }, async (req) => {
    const { id } = idParam.parse(req.params);
    const rows = unwrap(await db.from('time_entries').update({ status: 'approved' })
      .eq('id', id).not('clock_out', 'is', null).select());
    if (!rows.length) throw new HttpError(404, 'Entry not found or still open');
    return rows[0];
  });
}
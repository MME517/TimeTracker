import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { supabaseAdmin } from '../lib/supabase';
import { HttpError, unwrap } from '../lib/errors';
import { authenticate, requireStaff } from '../lib/auth';

const range = z.object({ from: z.coerce.date().optional(), to: z.coerce.date().optional() });
const createBody = z.object({
  user_id: z.string().uuid(),
  planned_start: z.coerce.date(),
  planned_end: z.coerce.date(),
  location: z.string().trim().min(1).max(120),
}).refine((v) => v.planned_end > v.planned_start, { message: 'planned_end must be after planned_start', path: ['planned_end'] });

const patchBody = z.object({
  planned_start: z.coerce.date().optional(),
  planned_end: z.coerce.date().optional(),
  location: z.string().trim().min(1).max(120).optional(),
  cancelled: z.boolean().optional(),
}).refine((v) => Object.keys(v).length > 0, { message: 'Provide at least one field' });

export async function shiftRoutes(app: FastifyInstance) {
  app.get('/shifts/my', { preHandler: authenticate }, async (req) => {
    const q = range.parse(req.query);
    let query = supabaseAdmin.from('shifts').select('*')
      .eq('user_id', req.user.id).eq('cancelled', false).order('planned_start');
    if (q.from) query = query.gte('planned_start', q.from.toISOString());
    if (q.to) query = query.lte('planned_start', q.to.toISOString());
    return unwrap(await query);
  });

  app.get('/shifts', { preHandler: requireStaff }, async (req) => {
    const q = z.object({
      employee_id: z.string().uuid().optional(),
      week_start: z.coerce.date().optional(),   // the Monday of the week to show
    }).parse(req.query);
    let query = supabaseAdmin.from('shifts').select('*, profiles(name)').order('planned_start');
    if (q.employee_id) query = query.eq('user_id', q.employee_id);
    if (q.week_start) {
      const end = new Date(q.week_start.getTime() + 7 * 86400000);
      query = query.gte('planned_start', q.week_start.toISOString()).lt('planned_start', end.toISOString());
    }
    return unwrap(await query);
  });

  app.post('/shifts', { preHandler: requireStaff }, async (req, reply) => {
    const b = createBody.parse(req.body);
    const row = unwrap(await supabaseAdmin.from('shifts').insert({
      user_id: b.user_id, location: b.location,
      planned_start: b.planned_start.toISOString(), planned_end: b.planned_end.toISOString(),
    }).select().single());
    return reply.code(201).send(row);
  });

  app.patch('/shifts/:id', { preHandler: requireStaff }, async (req) => {
    const { id } = z.object({ id: z.string().uuid() }).parse(req.params);
    const b = patchBody.parse(req.body);
    const update = {
      ...(b.location !== undefined && { location: b.location }),
      ...(b.cancelled !== undefined && { cancelled: b.cancelled }),
      ...(b.planned_start && { planned_start: b.planned_start.toISOString() }),
      ...(b.planned_end && { planned_end: b.planned_end.toISOString() }),
    };
    const rows = unwrap(await supabaseAdmin.from('shifts').update(update).eq('id', id).select());
    if (!rows.length) throw new HttpError(404, 'Shift not found');
    return rows[0];
  });
}
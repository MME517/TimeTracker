import type { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { supabaseAdmin as db } from '../lib/supabase';
import { unwrap } from '../lib/errors';
import { requireStaff } from '../lib/auth';
import { env } from '../lib/env';
import { EntryRow, computeEntry, isLate, loadRules, minutesBetween } from '../services/calc';

const query = z.object({
  from: z.coerce.date(), to: z.coerce.date(),
  group_by: z.enum(['day', 'week', 'month']).default('day'),
  employee_id: z.string().uuid().optional(),
});
type Query = z.infer<typeof query>;

const ymd = (d: Date) => d.toLocaleDateString('en-CA', { timeZone: env.APP_TIMEZONE }); // YYYY-MM-DD Cairo time

function periodKey(d: Date, g: Query['group_by']): string {
  const day = ymd(d);
  if (g === 'day') return day;
  if (g === 'month') return day.slice(0, 7);
  const dt = new Date(`${day}T00:00:00Z`);
  dt.setUTCDate(dt.getUTCDate() - ((dt.getUTCDay() + 6) % 7)); // back to Monday
  return dt.toISOString().slice(0, 10);
}

async function buildReport(q: Query) {
  let qb = db.from('time_entries')
    .select('*, breaks(*), shift:shifts(planned_start, planned_end, location), profiles!time_entries_user_id_fkey(name)')
    .not('clock_out', 'is', null)
    .gte('clock_in', q.from.toISOString()).lte('clock_in', q.to.toISOString());
  if (q.employee_id) qb = qb.eq('user_id', q.employee_id);
  const entries = unwrap(await qb) as unknown as EntryRow[];
  const rules = await loadRules();

  const map = new Map<string, { period: string; user_id: string; employee: string;
    worked_minutes: number; overtime_minutes: number; late_arrivals: number; entries: number }>();
  for (const e of entries) {
    const period = periodKey(new Date(e.clock_in), q.group_by);
    const key = `${period}|${e.user_id}`;
    const row = map.get(key) ?? { period, user_id: e.user_id, employee: e.profiles?.name ?? 'Unknown',
      worked_minutes: 0, overtime_minutes: 0, late_arrivals: 0, entries: 0 };
    const planned = e.shift ? minutesBetween(e.shift.planned_start, e.shift.planned_end) : null;
    const c = computeEntry({ clockIn: e.clock_in, clockOut: e.clock_out!, breaks: e.breaks, rules, plannedMinutes: planned });
    row.worked_minutes += c.netMinutes;
    row.overtime_minutes += c.overtimeMinutes;
    row.late_arrivals += e.shift && isLate(e.clock_in, e.shift.planned_start) ? 1 : 0;
    row.entries += 1;
    map.set(key, row);
  }
  const rows = [...map.values()].sort((a, b) => a.period.localeCompare(b.period) || a.employee.localeCompare(b.employee));
  const totals = rows.reduce((t, r) => ({
    worked_minutes: t.worked_minutes + r.worked_minutes,
    overtime_minutes: t.overtime_minutes + r.overtime_minutes,
    late_arrivals: t.late_arrivals + r.late_arrivals,
  }), { worked_minutes: 0, overtime_minutes: 0, late_arrivals: 0 });
  return { rows, totals };
}

// Neutralise spreadsheet formula injection (=, +, -, @) and quote properly
const cell = (v: string | number) => {
  const s = String(v);
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return `"${safe.replace(/"/g, '""')}"`;
};

export async function reportRoutes(app: FastifyInstance) {
  app.get('/reports/summary', { preHandler: requireStaff }, async (req) =>
    buildReport(query.parse(req.query)));

  app.get('/reports/export', { preHandler: requireStaff }, async (req, reply) => {
    const q = query.parse(req.query);
    const { rows } = await buildReport(q);
    const header = ['Period', 'Employee', 'Entries', 'Hours worked', 'Overtime hours', 'Late arrivals'];
    const lines = rows.map((r) => [r.period, r.employee, r.entries,
      (r.worked_minutes / 60).toFixed(2), (r.overtime_minutes / 60).toFixed(2), r.late_arrivals].map(cell).join(','));
    const csv = [header.map(cell).join(','), ...lines].join('\r\n');

    const path = `reports/${new Date().toISOString().replace(/[:.]/g, '-')}-${req.user.id}.csv`;
    const up = await db.storage.from('exports').upload(path, csv, { contentType: 'text/csv' });
    if (up.error) req.log.error(up.error); // storage failure shouldn't block the download

    return reply
      .header('Content-Type', 'text/csv; charset=utf-8')
      .header('Content-Disposition', `attachment; filename="report-${q.group_by}.csv"`)
      .send(csv);
  });
}
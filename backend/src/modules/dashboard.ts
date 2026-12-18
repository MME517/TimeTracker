import type { FastifyInstance } from 'fastify';
import { supabaseAdmin as db } from '../lib/supabase';
import { unwrap } from '../lib/errors';
import { requireStaff } from '../lib/auth';
import { env } from '../lib/env';
import { startOfDayTz, startOfWeekTz } from '../lib/time';
import { EntryRow, computeEntry, isLate, loadRules, minutesBetween } from '../services/calc';

const round1 = (n: number) => Math.round(n * 10) / 10;

export async function dashboardRoutes(app: FastifyInstance) {
  app.get('/employees', { preHandler: requireStaff }, async () =>
    unwrap(await db.from('profiles').select('id, name, role, weekly_target_hours, avatar_url').order('name')));

  app.get('/dashboard/kpis', { preHandler: requireStaff }, async () => {
    const now = new Date();
    const weekStart = startOfWeekTz(now, env.APP_TIMEZONE);
    const todayStart = startOfDayTz(now, env.APP_TIMEZONE);

    const open = await db.from('time_entries').select('id', { count: 'exact', head: true }).is('clock_out', null);
    if (open.error) throw open.error;

    const rows = unwrap(await db.from('time_entries')
      .select('*, breaks(*), shift:shifts(planned_start, planned_end, location)')
      .gte('clock_in', weekStart.toISOString())) as unknown as EntryRow[];
    const rules = await loadRules();

    let worked = 0, overtime = 0, lateToday = 0;
    for (const e of rows) {
      const planned = e.shift ? minutesBetween(e.shift.planned_start, e.shift.planned_end) : null;
      if (e.clock_out) {
        const c = computeEntry({ clockIn: e.clock_in, clockOut: e.clock_out, breaks: e.breaks, rules, plannedMinutes: planned });
        worked += c.netMinutes;
        overtime += c.overtimeMinutes;
      } else {
        // still running: count elapsed time minus breaks; the break rule only applies at clock-out
        const brk = e.breaks.reduce((s, b) => s + minutesBetween(b.start_at, b.end_at ?? now), 0);
        worked += Math.max(0, minutesBetween(e.clock_in, now) - brk);
      }
      if (e.shift && new Date(e.clock_in) >= todayStart && isLate(e.clock_in, e.shift.planned_start)) lateToday++;
    }
    return {
      clocked_in_now: open.count ?? 0,
      hours_this_week: round1(worked / 60),
      overtime_hours_this_week: round1(overtime / 60),
      late_arrivals_today: lateToday,
    };
  });
}
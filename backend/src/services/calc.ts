import { supabaseAdmin } from '../lib/supabase';
import { unwrap } from '../lib/errors';

export interface BreakRule { min_work_minutes: number; required_break_minutes: number }
export interface BreakLike { start_at: string; end_at: string | null }

export const DEFAULT_DAILY_MINUTES = 480;
export const LATE_GRACE_MINUTES = 5;

export const minutesBetween = (a: string | Date, b: string | Date): number =>
  Math.max(0, Math.round((new Date(b).getTime() - new Date(a).getTime()) / 60000));

export function pickRule(grossMinutes: number, rules: BreakRule[]): BreakRule | null {
  return rules
    .filter((r) => grossMinutes >= r.min_work_minutes)
    .sort((a, b) => b.min_work_minutes - a.min_work_minutes)[0] ?? null;
}

export function computeEntry(input: {
  clockIn: string; clockOut: string; breaks: BreakLike[];
  rules: BreakRule[]; plannedMinutes: number | null;
}) {
  const grossMinutes = minutesBetween(input.clockIn, input.clockOut);
  const breakMinutes = input.breaks.reduce(
    (sum, b) => sum + minutesBetween(b.start_at, b.end_at ?? input.clockOut), 0);
  const rule = pickRule(grossMinutes, input.rules);
  const breakDeficit = rule ? Math.max(0, rule.required_break_minutes - breakMinutes) : 0;
  const netMinutes = Math.max(0, grossMinutes - breakMinutes - breakDeficit);
  const overtimeMinutes = Math.max(0, netMinutes - (input.plannedMinutes ?? DEFAULT_DAILY_MINUTES));
  return { grossMinutes, breakMinutes, breakDeficit, netMinutes, overtimeMinutes };
}

export const isLate = (clockIn: string, plannedStart: string): boolean =>
  new Date(clockIn).getTime() > new Date(plannedStart).getTime() + LATE_GRACE_MINUTES * 60000;

export async function loadRules(): Promise<BreakRule[]> {
  return unwrap(await supabaseAdmin.from('break_rules').select('min_work_minutes, required_break_minutes'));
}

export interface ShiftLite { planned_start: string; planned_end: string; location: string }
export interface EntryRow {
  id: string; user_id: string; shift_id: string | null;
  clock_in: string; clock_out: string | null;
  status: 'pending' | 'approved' | 'corrected';
  corrected_by: string | null; correction_note: string | null;
  breaks: (BreakLike & { id: string })[];
  shift: ShiftLite | null;
  profiles?: { name: string } | null;
}

/** Adds computed fields so every client shows identical numbers. */
export function present(e: EntryRow, rules: BreakRule[]) {
  const planned = e.shift ? minutesBetween(e.shift.planned_start, e.shift.planned_end) : null;
  return {
    ...e,
    is_late: e.shift ? isLate(e.clock_in, e.shift.planned_start) : false,
    calc: e.clock_out
      ? computeEntry({ clockIn: e.clock_in, clockOut: e.clock_out, breaks: e.breaks, rules, plannedMinutes: planned })
      : null,
  };
}
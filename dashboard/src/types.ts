export type Status = 'pending' | 'approved' | 'corrected';

export interface Break { id: string; start_at: string; end_at: string | null }
export interface Calc { grossMinutes: number; breakMinutes: number; breakDeficit: number; netMinutes: number; overtimeMinutes: number }

export interface Entry {
  id: string; user_id: string; shift_id: string | null;
  clock_in: string; clock_out: string | null;
  status: Status; corrected_by: string | null; correction_note: string | null;
  breaks: Break[];
  shift: { planned_start: string; planned_end: string; location: string } | null;
  profiles?: { name: string } | null;
  is_late: boolean; calc: Calc | null;
}
export interface Paged<T> { data: T[]; page: number; page_size: number; total: number }
export interface Employee { id: string; name: string; role: 'employee' | 'manager' | 'admin'; weekly_target_hours: number; avatar_url: string | null }
export interface Shift {
  id: string; user_id: string; planned_start: string; planned_end: string;
  location: string; cancelled: boolean; profiles?: { name: string } | null;
}
export interface Kpis { clocked_in_now: number; hours_this_week: number; overtime_hours_this_week: number; late_arrivals_today: number }
export interface ReportRow {
  period: string; user_id: string; employee: string;
  worked_minutes: number; overtime_minutes: number; late_arrivals: number; entries: number;
}
export interface Report {
  rows: ReportRow[];
  totals: { worked_minutes: number; overtime_minutes: number; late_arrivals: number };
}
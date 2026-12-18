export type Status = 'pending' | 'approved' | 'corrected';

export interface Break { id: string; start_at: string; end_at: string | null }
export interface Calc { grossMinutes: number; breakMinutes: number; breakDeficit: number; netMinutes: number; overtimeMinutes: number }
export interface ShiftLite { planned_start: string; planned_end: string; location: string }
export interface Shift extends ShiftLite { id: string }
export interface BreakRule { min_work_minutes: number; required_break_minutes: number }

export interface Entry {
  id: string; user_id: string; shift_id: string | null;
  clock_in: string; clock_out: string | null;
  status: Status; corrected_by: string | null; correction_note: string | null;
  breaks: Break[]; shift: ShiftLite | null;
  is_late: boolean; calc: Calc | null;
}
export interface Paged<T> { data: T[]; page: number; page_size: number; total: number }

export interface User {
  id: string; name: string; email: string;
  role: 'employee' | 'manager' | 'admin';
  weekly_target_hours: number; avatar_url: string | null;
}
export interface AuthResponse { access_token: string; expires_at: number; user: User }
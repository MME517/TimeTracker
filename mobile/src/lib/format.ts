const pad = (n: number) => String(n).padStart(2, '0');

export const fmtTime = (v: string | number | Date) =>
  new Date(v).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
export const fmtShortDate = (d: Date) =>
  d.toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });
export const fmtDayLong = (d: Date) =>
  d.toLocaleDateString([], { weekday: 'long', day: 'numeric', month: 'long' });
export const fmtDuration = (min: number) => `${Math.floor(min / 60)}h ${pad(min % 60)}m`;
export const fmtClock = (ms: number) => {
  const s = Math.max(0, Math.floor(ms / 1000));
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
};

export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const startOfDay = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x; };
export const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const startOfWeek = (d: Date) => addDays(startOfDay(d), -((d.getDay() + 6) % 7)); // Monday

export function relativeDay(d: Date): string {
  const today = startOfDay(new Date());
  const key = dayKey(d);
  if (key === dayKey(today)) return 'Today';
  if (key === dayKey(addDays(today, 1))) return 'Tomorrow';
  if (key === dayKey(addDays(today, -1))) return 'Yesterday';
  return fmtShortDate(d);
}
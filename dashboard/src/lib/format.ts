const pad = (n: number) => String(n).padStart(2, '0');

export const fmtTime = (iso: string) =>
  new Date(iso).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
export const fmtDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'short' });
export const fmtDuration = (min: number) => `${Math.floor(min / 60)}h ${pad(min % 60)}m`;

/** Local YYYY-MM-DD (what <input type="date"> uses) */
export const localDayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
/** ISO string -> value for <input type="datetime-local"> */
export const toLocalInput = (iso: string) => {
  const d = new Date(iso);
  return `${localDayKey(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};
export const dateInputToIso = (v: string, endOfDay = false) =>
  new Date(`${v}T${endOfDay ? '23:59:59.999' : '00:00:00'}`).toISOString();

export const addDays = (d: Date, n: number) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
export const startOfWeek = (d: Date) => { const x = new Date(d); x.setHours(0, 0, 0, 0); return addDays(x, -((x.getDay() + 6) % 7)); };
export const withHour = (d: Date, h: number) => { const x = new Date(d); x.setHours(h, 0, 0, 0); return x; };
function ymd(d: Date, tz: string): [number, number, number] {
  return d.toLocaleDateString('en-CA', { timeZone: tz }).split('-').map(Number) as [number, number, number];
}

function tzOffsetMinutes(d: Date, tz: string): number {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hour12: false, year: 'numeric', month: '2-digit', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(d);
  const get = (t: string) => Number(parts.find((p) => p.type === t)!.value);
  const asUtc = Date.UTC(get('year'), get('month') - 1, get('day'), get('hour') % 24, get('minute'), get('second'));
  return (asUtc - d.getTime()) / 60000;
}

/** The instant when the calendar day containing `d` starts in timezone `tz`. */
export function startOfDayTz(d: Date, tz: string): Date {
  const [y, m, day] = ymd(d, tz);
  const guess = Date.UTC(y, m - 1, day);
  return new Date(guess - tzOffsetMinutes(new Date(guess), tz) * 60000);
}

/** Monday 00:00 of the week containing `d`, in timezone `tz`. */
export function startOfWeekTz(d: Date, tz: string): Date {
  const [y, m, day] = ymd(d, tz);
  const back = (new Date(Date.UTC(y, m - 1, day)).getUTCDay() + 6) % 7;
  return startOfDayTz(new Date(Date.UTC(y, m - 1, day - back, 12)), tz);
}
import { randomUUID } from 'node:crypto';
import { supabaseAdmin as db } from '../src/lib/supabase';

const PASSWORD = 'Passw0rd!'; // demo only
const HOUR = 3600e3;
const MIN = 60e3;

type Role = 'employee' | 'manager' | 'admin';

const STAFF: { email: string; name: string; role: Role }[] = [
  { email: 'admin@demo.com', name: 'Nour Admin', role: 'admin' },
  { email: 'manager@demo.com', name: 'Karim Manager', role: 'manager' },
];

// startHour is UTC: 7 = 09:00 in Cairo (UTC+2 in winter)
const EMPLOYEES = [
  { email: 'employee@demo.com', name: 'Test Employee', startHour: 7, lateRate: 0.1, overtimeRate: 0.25, skipBreakRate: 0.1, location: 'Maadi Branch' },
  { email: 'ahmed@demo.com', name: 'Ahmed Hassan', startHour: 7, lateRate: 0.35, overtimeRate: 0.3, skipBreakRate: 0.2, location: 'Maadi Branch' },
  { email: 'sara@demo.com', name: 'Sara Mostafa', startHour: 8, lateRate: 0.15, overtimeRate: 0.4, skipBreakRate: 0.1, location: 'Zamalek Branch' },
  { email: 'omar@demo.com', name: 'Omar Khaled', startHour: 6, lateRate: 0.5, overtimeRate: 0.2, skipBreakRate: 0.3, location: 'Heliopolis Branch' },
  { email: 'mona@demo.com', name: 'Mona Adel', startHour: 7, lateRate: 0.05, overtimeRate: 0.5, skipBreakRate: 0.05, location: 'Zamalek Branch' },
  { email: 'youssef@demo.com', name: 'Youssef Ali', startHour: 9, lateRate: 0.25, overtimeRate: 0.15, skipBreakRate: 0.15, location: 'Heliopolis Branch' },
];

// deterministic random numbers: the same data every run
let seed = 20260101;
const rand = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

function ok(res: { error: { message: string } | null }) {
  if (res.error) throw new Error(res.error.message);
}

async function ensureUser(email: string, name: string, role: Role): Promise<string> {
  const list = await db.auth.admin.listUsers({ perPage: 1000 });
  if (list.error) throw list.error;
  let user = list.data.users.find((u) => u.email === email);
  if (user) {
    ok(await db.auth.admin.updateUserById(user.id, {
      password: PASSWORD, user_metadata: { name }, app_metadata: { role },
    }));
  } else {
    const created = await db.auth.admin.createUser({
      email, password: PASSWORD, email_confirm: true, user_metadata: { name }, app_metadata: { role },
    });
    if (created.error) throw created.error;
    user = created.data.user;
  }
  ok(await db.from('profiles').upsert({ id: user.id, name, role, weekly_target_hours: 40 }));
  return user.id;
}

async function main() {
  const staffIds: Record<string, string> = {};
  for (const s of STAFF) staffIds[s.email] = await ensureUser(s.email, s.name, s.role);
  const adminId = staffIds['admin@demo.com'];

  const now = new Date();
  const at = (offset: number, hour: number) =>
    new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + offset, hour));
  let n = 0;

  for (const [i, emp] of EMPLOYEES.entries()) {
    const userId = await ensureUser(emp.email, emp.name, 'employee');

    // re-runnable: wipe this user's old seed data first (breaks cascade from entries)
    ok(await db.from('time_entries').delete().eq('user_id', userId));
    ok(await db.from('shifts').delete().eq('user_id', userId));

    const shifts: object[] = [], entries: object[] = [], breaks: object[] = [];

    for (let offset = -14; offset <= 7; offset++) {
      const dow = at(offset, 0).getUTCDay();
      if (offset !== 0 && (dow === 0 || dow === 6)) continue; // Mon-Fri only (today always gets a shift)

      // today's shift starts ~1h ago so the demo employee can always clock in against it
      const start = offset === 0
        ? new Date(Math.floor((now.getTime() - HOUR) / HOUR) * HOUR)
        : at(offset, emp.startHour);
      const end = new Date(start.getTime() + 8 * HOUR);
      const shiftId = randomUUID();
      shifts.push({ id: shiftId, user_id: userId, planned_start: start.toISOString(), planned_end: end.toISOString(), location: emp.location });

      if (offset > 0) continue; // future shifts have no entries
      const entryId = randomUUID();

      if (offset === 0) {
        // two employees are "clocked in now" (one is late, one is on a break); the demo employee stays free
        if (i === 1 || i === 2) {
          const clockIn = new Date(start.getTime() + (i === 1 ? 2 : 20) * MIN);
          entries.push({ id: entryId, user_id: userId, shift_id: shiftId, clock_in: clockIn.toISOString(), clock_out: null, status: 'pending' });
          if (i === 2) breaks.push({ id: randomUUID(), time_entry_id: entryId, start_at: new Date(now.getTime() - 10 * MIN).toISOString(), end_at: null });
        }
        continue;
      }

      const late = rand() < emp.lateRate ? 6 + Math.floor(rand() * 35) : Math.floor(rand() * 4); // >5 min = late
      const extra = rand() < emp.overtimeRate ? 75 + Math.floor(rand() * 90) : Math.floor(rand() * 8);
      const clockIn = new Date(start.getTime() + late * MIN);
      const clockOut = new Date(end.getTime() + extra * MIN);
      const breakLen = rand() < emp.skipBreakRate ? 10 : 30 + Math.floor(rand() * 11); // 10 min = rule violation
      const breakStart = new Date(clockIn.getTime() + 4 * HOUR);

      n++;
      const corrected = offset <= -5 && n % 9 === 0;
      entries.push({
        id: entryId, user_id: userId, shift_id: shiftId,
        clock_in: clockIn.toISOString(), clock_out: clockOut.toISOString(),
        status: corrected ? 'corrected' : offset <= -5 ? 'approved' : 'pending',
        corrected_by: corrected ? adminId : null,
        correction_note: corrected ? 'Clock-out adjusted after manager review' : null,
      });
      breaks.push({ id: randomUUID(), time_entry_id: entryId, start_at: breakStart.toISOString(), end_at: new Date(breakStart.getTime() + breakLen * MIN).toISOString() });
    }

    ok(await db.from('shifts').insert(shifts));
    ok(await db.from('time_entries').insert(entries));
    ok(await db.from('breaks').insert(breaks));
    console.log(`✔ ${emp.name}: ${shifts.length} shifts, ${entries.length} entries`);
  }

  console.log('\nSeed complete. Password for every account:', PASSWORD);
  console.log('Admin:    admin@demo.com\nManager:  manager@demo.com\nEmployee: employee@demo.com');
}

main().catch((e) => { console.error(e); process.exit(1); });
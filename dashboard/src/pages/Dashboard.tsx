import { useCallback, useEffect, useState } from 'react';
import { api, errMsg } from '../lib/api';
import { supabase } from '../lib/supabase';
import { useToast } from '../components/Toast';
import { Card, EmptyState, Skeleton } from '../components/ui';
import { fmtDuration, fmtTime } from '../lib/format';
import type { Kpis } from '../types';

interface LiveRow {
  id: string; clock_in: string; user_id: string;
  profiles: { name: string } | null;
  breaks: { start_at: string; end_at: string | null }[];
  shift: { planned_start: string; location: string } | null;
}

function Kpi({ label, value, hint }: { label: string; value: string | number | undefined; hint?: string }) {
  return (
    <Card>
      <p className="text-sm text-slate-500">{label}</p>
      {value === undefined ? <Skeleton className="mt-2 h-9 w-20" /> : <p className="mt-1 text-3xl font-semibold">{value}</p>}
      {hint && <p className="mt-1 text-xs text-slate-400">{hint}</p>}
    </Card>
  );
}

export default function Dashboard() {
  const toast = useToast();
  const [kpis, setKpis] = useState<Kpis | null>(null);
  const [live, setLive] = useState<LiveRow[] | null>(null);
  // eslint-disable-next-line react-hooks/purity
  const [now, setNow] = useState(Date.now());

  const load = useCallback(async () => {
    try {
      const [k, l] = await Promise.all([
        api.get<Kpis>('/dashboard/kpis'),
        // direct Supabase query with the STAFF user's JWT: RLS decides what is visible
        supabase.from('time_entries')
          .select('id, clock_in, user_id, profiles!time_entries_user_id_fkey(name), breaks(start_at, end_at), shift:shifts(planned_start, location)')
          .is('clock_out', null).order('clock_in'),
      ]);
      if (l.error) throw l.error;
      setKpis(k);
      setLive(l.data as unknown as LiveRow[]);
    } catch (e) { toast.error(errMsg(e)); }
  }, [toast]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
    const channel = supabase.channel('live-board')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'time_entries' }, () => void load())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'breaks' }, () => void load())
      .subscribe();
    const tick = setInterval(() => setNow(Date.now()), 30_000); // refresh the elapsed timers
    return () => { void supabase.removeChannel(channel); clearInterval(tick); };
  }, [load]);

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Dashboard</h1>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Clocked in now" value={kpis?.clocked_in_now} />
        <Kpi label="Hours this week" value={kpis?.hours_this_week} hint="Net of breaks" />
        <Kpi label="Overtime this week" value={kpis ? `${kpis.overtime_hours_this_week} h` : undefined} />
        <Kpi label="Late arrivals today" value={kpis?.late_arrivals_today} hint="More than 5 min after shift start" />
      </div>

      <Card>
        <div className="mb-4 flex items-center gap-2">
          <h2 className="font-semibold">Who is clocked in</h2>
          <span className="flex items-center gap-1 text-xs text-emerald-600">
            <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" /> Live
          </span>
        </div>
        {live === null ? (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {[0, 1, 2].map((i) => <Skeleton key={i} className="h-20" />)}
          </div>
        ) : live.length === 0 ? (
          <EmptyState text="Nobody is clocked in right now." />
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {live.map((r) => {
              const onBreak = r.breaks.some((b) => !b.end_at);
              const late = r.shift && new Date(r.clock_in).getTime() > new Date(r.shift.planned_start).getTime() + 5 * 60_000;
              const name = r.profiles?.name ?? 'Unknown';
              return (
                <div key={r.id} className="flex items-center gap-3 rounded-lg border border-slate-200 p-3 dark:border-slate-800">
                  <div className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-indigo-100 font-semibold text-indigo-700 dark:bg-indigo-500/20 dark:text-indigo-300">
                    {name.split(' ').map((p) => p[0]).slice(0, 2).join('')}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{name}</p>
                    <p className="text-xs text-slate-500">
                      Since {fmtTime(r.clock_in)} · {fmtDuration(Math.max(0, Math.round((now - new Date(r.clock_in).getTime()) / 60000)))}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${onBreak ? 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300' : 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300'}`}>
                      {onBreak ? 'On break' : 'Working'}
                    </span>
                    {late && <span className="text-xs text-rose-600">Late</span>}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
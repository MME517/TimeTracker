import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { api, errMsg } from '../lib/api';
import { useToast } from '../components/Toast';
import { btnGhost, btnPrimary, Card, inputCls, Modal, Skeleton } from '../components/ui';
import { addDays, fmtTime, localDayKey, startOfWeek, toLocalInput, withHour } from '../lib/format';
import type { Employee, Shift } from '../types';

interface ModalCtx { shift?: Shift; userId: string; day: Date }

function ShiftModal({ ctx, employees, onClose, onSaved }: {
  ctx: ModalCtx; employees: Employee[]; onClose: () => void; onSaved: () => void;
}) {
  const toast = useToast();
  const { shift } = ctx;
  const [userId, setUserId] = useState(ctx.userId);
  const [start, setStart] = useState(shift ? toLocalInput(shift.planned_start) : toLocalInput(withHour(ctx.day, 9).toISOString()));
  const [end, setEnd] = useState(shift ? toLocalInput(shift.planned_end) : toLocalInput(withHour(ctx.day, 17).toISOString()));
  const [location, setLocation] = useState(shift?.location ?? 'Maadi Branch');
  const [busy, setBusy] = useState(false);

  async function run(fn: () => Promise<unknown>, okMsg: string) {
    setBusy(true);
    try { await fn(); toast.success(okMsg); onSaved(); }
    catch (e) { toast.error(errMsg(e)); }
    finally { setBusy(false); }
  }

  function save() {
    if (new Date(end) <= new Date(start)) { toast.error('End must be after start.'); return; }
    if (!location.trim()) { toast.error('Location is required.'); return; }
    const body = { planned_start: new Date(start).toISOString(), planned_end: new Date(end).toISOString(), location: location.trim() };
    void run(
      () => (shift ? api.patch(`/shifts/${shift.id}`, body) : api.post('/shifts', { user_id: userId, ...body })),
      shift ? 'Shift updated.' : 'Shift created.',
    );
  }

  return (
    <Modal title={shift ? 'Edit shift' : 'New shift'} onClose={onClose}>
      <div className="space-y-3">
        <label className="block text-sm">Employee
          <select className={`${inputCls} mt-1`} value={userId} onChange={(e) => setUserId(e.target.value)} disabled={!!shift}>
            {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
        </label>
        <label className="block text-sm">Start
          <input type="datetime-local" className={`${inputCls} mt-1`} value={start} onChange={(e) => setStart(e.target.value)} />
        </label>
        <label className="block text-sm">End
          <input type="datetime-local" className={`${inputCls} mt-1`} value={end} onChange={(e) => setEnd(e.target.value)} />
        </label>
        <label className="block text-sm">Location
          <input className={`${inputCls} mt-1`} value={location} onChange={(e) => setLocation(e.target.value)} />
        </label>
        <div className="flex items-center justify-between pt-2">
          {shift ? (
            <button className={btnGhost} disabled={busy}
              onClick={() => void run(() => api.patch(`/shifts/${shift.id}`, { cancelled: !shift.cancelled }), shift.cancelled ? 'Shift restored.' : 'Shift cancelled.')}>
              {shift.cancelled ? 'Restore shift' : 'Cancel shift'}
            </button>
          ) : <span />}
          <div className="flex gap-2">
            <button className={btnGhost} onClick={onClose}>Close</button>
            <button className={btnPrimary} onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save'}</button>
          </div>
        </div>
      </div>
    </Modal>
  );
}

export default function ShiftPlanner() {
  const toast = useToast();
  const [weekStart, setWeekStart] = useState(() => startOfWeek(new Date()));
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [shifts, setShifts] = useState<Shift[] | null>(null);
  const [modal, setModal] = useState<ModalCtx | null>(null);

  const days = useMemo(() => Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)), [weekStart]);
  const staff = employees.filter((e) => e.role === 'employee');

  useEffect(() => { api.get<Employee[]>('/employees').then(setEmployees).catch((e) => toast.error(errMsg(e))); }, [toast]);

  const load = useCallback(async () => {
    setShifts(null);
    try { setShifts(await api.get<Shift[]>(`/shifts?${new URLSearchParams({ week_start: weekStart.toISOString() })}`)); }
    catch (e) { toast.error(errMsg(e)); setShifts([]); }
  }, [weekStart, toast]);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load(); }, [load]);

  const cellShifts = (userId: string, day: Date) =>
    (shifts ?? []).filter((s) => s.user_id === userId && localDayKey(new Date(s.planned_start)) === localDayKey(day));

  return (
    <Card className="space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button className={btnGhost} onClick={() => setWeekStart(addDays(weekStart, -7))} aria-label="Previous week"><ChevronLeft size={16} /></button>
          <button className={btnGhost} onClick={() => setWeekStart(startOfWeek(new Date()))}>This week</button>
          <button className={btnGhost} onClick={() => setWeekStart(addDays(weekStart, 7))} aria-label="Next week"><ChevronRight size={16} /></button>
        </div>
        <p className="text-sm font-medium">
          {days[0].toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} – {days[6].toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] table-fixed border-collapse text-sm">
          <thead>
            <tr>
              <th className="w-36 p-2 text-left font-medium text-slate-500">Employee</th>
              {days.map((d) => (
                <th key={d.toISOString()} className="p-2 text-left font-medium text-slate-500">
                  {d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric' })}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shifts === null
              ? Array.from({ length: 5 }).map((_, i) => <tr key={i}><td colSpan={8} className="p-1"><Skeleton className="h-14" /></td></tr>)
              : staff.map((emp) => (
                  <tr key={emp.id} className="border-t border-slate-100 align-top dark:border-slate-800">
                    <td className="p-2 font-medium">{emp.name}</td>
                    {days.map((d) => (
                      <td key={d.toISOString()} className="space-y-1 p-1">
                        {cellShifts(emp.id, d).map((s) => (
                          <button key={s.id} onClick={() => setModal({ shift: s, userId: emp.id, day: d })}
                            className={`block w-full rounded-md px-2 py-1 text-left text-xs ${s.cancelled
                              ? 'bg-slate-100 text-slate-400 line-through dark:bg-slate-800'
                              : 'bg-indigo-50 text-indigo-800 hover:bg-indigo-100 dark:bg-indigo-500/15 dark:text-indigo-200'}`}>
                            {fmtTime(s.planned_start)}–{fmtTime(s.planned_end)}
                            <span className="block truncate opacity-70">{s.location}</span>
                          </button>
                        ))}
                        <button onClick={() => setModal({ userId: emp.id, day: d })} title="Add shift"
                          className="grid w-full place-items-center rounded-md border border-dashed border-slate-300 py-0.5 text-slate-400 hover:text-indigo-600 dark:border-slate-700">
                          <Plus size={12} />
                        </button>
                      </td>
                    ))}
                  </tr>))}
          </tbody>
        </table>
      </div>

      {modal && <ShiftModal ctx={modal} employees={staff} onClose={() => setModal(null)} onSaved={() => { setModal(null); void load(); }} />}
    </Card>
  );
}
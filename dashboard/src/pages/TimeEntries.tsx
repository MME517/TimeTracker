import { useCallback, useEffect, useState } from 'react';
import { api, errMsg } from '../lib/api';
import { useToast } from '../components/Toast';
import { btnGhost, btnPrimary, Card, EmptyState, inputCls, Modal, Skeleton, StatusBadge } from '../components/ui';
import { dateInputToIso, fmtDate, fmtDuration, fmtTime, toLocalInput } from '../lib/format';
import type { Employee, Entry, Paged } from '../types';

const PAGE_SIZE = 15;

function CorrectModal({ entry, onClose, onSaved }: { entry: Entry; onClose: () => void; onSaved: () => void }) {
  const toast = useToast();
  const [clockIn, setClockIn] = useState(toLocalInput(entry.clock_in));
  const [clockOut, setClockOut] = useState(entry.clock_out ? toLocalInput(entry.clock_out) : '');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);

  async function save() {
    if (note.trim().length < 3) { toast.error('A correction note is mandatory.'); return; }
    setBusy(true);
    try {
      await api.patch(`/time-entries/${entry.id}`, {
        clock_in: new Date(clockIn).toISOString(),
        ...(clockOut && { clock_out: new Date(clockOut).toISOString() }),
        note: note.trim(),
      });
      toast.success('Entry corrected.');
      onSaved();
    } catch (e) { toast.error(errMsg(e)); }
    finally { setBusy(false); }
  }

  return (
    <Modal title={`Correct entry · ${entry.profiles?.name ?? ''}`} onClose={onClose}>
      <div className="space-y-3">
        <label className="block text-sm">Clock in
          <input type="datetime-local" className={`${inputCls} mt-1`} value={clockIn} onChange={(e) => setClockIn(e.target.value)} />
        </label>
        <label className="block text-sm">Clock out
          <input type="datetime-local" className={`${inputCls} mt-1`} value={clockOut} onChange={(e) => setClockOut(e.target.value)} />
        </label>
        <label className="block text-sm">Note (required)
          <textarea className={`${inputCls} mt-1`} rows={3} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Why is this being corrected?" />
        </label>
        <div className="flex justify-end gap-2 pt-2">
          <button className={btnGhost} onClick={onClose}>Cancel</button>
          <button className={btnPrimary} onClick={save} disabled={busy}>{busy ? 'Saving…' : 'Save correction'}</button>
        </div>
      </div>
    </Modal>
  );
}

export default function TimeEntries() {
  const toast = useToast();
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [employee, setEmployee] = useState('');
  const [status, setStatus] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  const [data, setData] = useState<Paged<Entry> | null>(null);
  const [loading, setLoading] = useState(true);
  const [correcting, setCorrecting] = useState<Entry | null>(null);

  useEffect(() => { api.get<Employee[]>('/employees').then(setEmployees).catch((e) => toast.error(errMsg(e))); }, [toast]);

  const load = useCallback(async () => {
    setLoading(true);
    const p = new URLSearchParams({ page: String(page), page_size: String(PAGE_SIZE) });
    if (employee) p.set('employee_id', employee);
    if (status) p.set('status', status);
    if (from) p.set('from', dateInputToIso(from));
    if (to) p.set('to', dateInputToIso(to, true));
    try { setData(await api.get<Paged<Entry>>(`/time-entries?${p}`)); }
    catch (e) { toast.error(errMsg(e)); }
    finally { setLoading(false); }
  }, [page, employee, status, from, to, toast]);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load(); }, [load]);

  const filter = (fn: () => void) => { fn(); setPage(1); };

  async function approve(id: string) {
    try { await api.patch(`/time-entries/${id}/approve`); toast.success('Entry approved.'); void load(); }
    catch (e) { toast.error(errMsg(e)); }
  }

  const pages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Time Entries</h1>

      <Card className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <select className={inputCls} value={employee} onChange={(e) => filter(() => setEmployee(e.target.value))}>
          <option value="">All employees</option>
          {employees.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
        </select>
        <select className={inputCls} value={status} onChange={(e) => filter(() => setStatus(e.target.value))}>
          <option value="">All statuses</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="corrected">Corrected</option>
        </select>
        <input type="date" className={inputCls} value={from} onChange={(e) => filter(() => setFrom(e.target.value))} aria-label="From date" />
        <input type="date" className={inputCls} value={to} onChange={(e) => filter(() => setTo(e.target.value))} aria-label="To date" />
      </Card>

      <Card className="overflow-x-auto p-0">
        <table className="w-full min-w-[820px] text-left text-sm">
          <thead className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-800">
            <tr>{['Employee', 'Date', 'In', 'Out', 'Break', 'Worked', 'Overtime', 'Status', ''].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr>
          </thead>
          <tbody>
            {loading && !data
              ? Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i}><td colSpan={9} className="px-4 py-2"><Skeleton className="h-8" /></td></tr>))
              : data?.data.map((e) => (
                  <tr key={e.id} className="border-b border-slate-100 last:border-0 dark:border-slate-800/60">
                    <td className="px-4 py-3 font-medium">
                      {e.profiles?.name}
                      {e.is_late && <span className="ml-2 rounded bg-rose-100 px-1.5 py-0.5 text-xs text-rose-700 dark:bg-rose-500/20 dark:text-rose-300">Late</span>}
                    </td>
                    <td className="px-4 py-3">{fmtDate(e.clock_in)}</td>
                    <td className="px-4 py-3">{fmtTime(e.clock_in)}</td>
                    <td className="px-4 py-3">{e.clock_out ? fmtTime(e.clock_out) : '—'}</td>
                    <td className="px-4 py-3">
                      {e.calc ? fmtDuration(e.calc.breakMinutes) : '—'}
                      {e.calc && e.calc.breakDeficit > 0 && (
                        <span title="Break rule not met: shortfall deducted" className="ml-1 text-xs text-amber-600">−{e.calc.breakDeficit}m</span>
                      )}
                    </td>
                    <td className="px-4 py-3">{e.calc ? fmtDuration(e.calc.netMinutes) : '—'}</td>
                    <td className="px-4 py-3">{e.calc && e.calc.overtimeMinutes > 0 ? <span className="font-medium text-indigo-600 dark:text-indigo-300">+{fmtDuration(e.calc.overtimeMinutes)}</span> : '—'}</td>
                    <td className="px-4 py-3" title={e.correction_note ?? undefined}>
                      <StatusBadge status={e.clock_out ? e.status : 'running'} />
                    </td>
                    <td className="space-x-2 whitespace-nowrap px-4 py-3 text-right">
                      <button className={btnGhost} onClick={() => setCorrecting(e)}>Correct</button>
                      {e.clock_out && e.status !== 'approved' && <button className={btnPrimary} onClick={() => approve(e.id)}>Approve</button>}
                    </td>
                  </tr>))}
          </tbody>
        </table>
        {data && data.data.length === 0 && <EmptyState text="No time entries match these filters." />}
      </Card>

      <div className="flex items-center justify-between text-sm text-slate-500">
        <span>{data?.total ?? 0} entries</span>
        <div className="flex items-center gap-2">
          <button className={btnGhost} disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>Previous</button>
          <span>Page {page} / {pages}</span>
          <button className={btnGhost} disabled={page >= pages} onClick={() => setPage((p) => p + 1)}>Next</button>
        </div>
      </div>

      {correcting && <CorrectModal entry={correcting} onClose={() => setCorrecting(null)} onSaved={() => { setCorrecting(null); void load(); }} />}
    </div>
  );
}
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { api, errMsg } from '../lib/api';
import { useToast } from '../components/Toast';
import { btnGhost, Card, EmptyState, inputCls, Skeleton } from '../components/ui';
import { addDays, dateInputToIso, fmtDuration, localDayKey } from '../lib/format';
import type { Employee, Report } from '../types';

export default function Reports() {
  const toast = useToast();
  const [from, setFrom] = useState(() => localDayKey(addDays(new Date(), -14)));
  const [to, setTo] = useState(() => localDayKey(new Date()));
  const [groupBy, setGroupBy] = useState<'day' | 'week' | 'month'>('day');
  const [employee, setEmployee] = useState('');
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [report, setReport] = useState<Report | null>(null);
  const [exporting, setExporting] = useState(false);

  useEffect(() => { api.get<Employee[]>('/employees').then(setEmployees).catch((e) => toast.error(errMsg(e))); }, [toast]);

  const qs = useCallback(() => {
    const p = new URLSearchParams({ from: dateInputToIso(from), to: dateInputToIso(to, true), group_by: groupBy });
    if (employee) p.set('employee_id', employee);
    return p.toString();
  }, [from, to, groupBy, employee]);

  const load = useCallback(async () => {
    setReport(null);
    try { setReport(await api.get<Report>(`/reports/summary?${qs()}`)); }
    catch (e) { toast.error(errMsg(e)); setReport({ rows: [], totals: { worked_minutes: 0, overtime_minutes: 0, late_arrivals: 0 } }); }
  }, [qs, toast]);

  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load(); }, [load]);

  async function exportCsv() {
    setExporting(true);
    try { await api.download(`/reports/export?${qs()}`, `report-${groupBy}.csv`); toast.success('CSV downloaded.'); }
    catch (e) { toast.error(errMsg(e)); }
    finally { setExporting(false); }
  }

  // total worked minutes per period, for the bar chart
  const chart = useMemo(() => {
    const m = new Map<string, number>();
    report?.rows.forEach((r) => m.set(r.period, (m.get(r.period) ?? 0) + r.worked_minutes));
    const list = [...m.entries()].map(([period, minutes]) => ({ period, minutes }));
    return { list, max: Math.max(1, ...list.map((i) => i.minutes)) };
  }, [report]);

  return (
    <div className="space-y-6">
      <Card className="grid items-center gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <input type="date" className={inputCls} value={from} onChange={(e) => setFrom(e.target.value)} aria-label="From" />
        <input type="date" className={inputCls} value={to} onChange={(e) => setTo(e.target.value)} aria-label="To" />
        <select className={inputCls} value={groupBy} onChange={(e) => setGroupBy(e.target.value as 'day' | 'week' | 'month')}>
          <option value="day">Per day</option><option value="week">Per week</option><option value="month">Per month</option>
        </select>
        <select className={inputCls} value={employee} onChange={(e) => setEmployee(e.target.value)}>
          <option value="">All employees</option>
          {employees.filter((e) => e.role === 'employee').map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
        </select>
        <button className={`${btnGhost} gap-2`} onClick={exportCsv} disabled={exporting}>
          <Download size={16} /> {exporting ? 'Exporting…' : 'Export CSV'}
        </button>
      </Card>

      <div className="grid gap-4 sm:grid-cols-3">
        {[
          ['Hours worked', report && fmtDuration(report.totals.worked_minutes)],
          ['Overtime', report && fmtDuration(report.totals.overtime_minutes)],
          ['Late arrivals', report?.totals.late_arrivals],
        ].map(([label, value]) => (
          <Card key={String(label)}>
            <p className="text-sm text-slate-500">{label}</p>
            {value === null || value === undefined ? <Skeleton className="mt-2 h-9 w-24" /> : <p className="mt-1 text-3xl font-semibold">{value}</p>}
          </Card>
        ))}
      </div>

      <Card>
        <h2 className="mb-4 font-semibold">Hours per {groupBy}</h2>
        {!report ? <Skeleton className="h-44" /> : chart.list.length === 0 ? <EmptyState text="No data for this range." /> : (
          <div className="flex h-44 items-end gap-2 overflow-x-auto">
            {chart.list.map((i) => (
              <div key={i.period} className="flex h-full min-w-8 flex-1 flex-col items-center justify-end gap-1">
                <div className="w-full rounded-t bg-indigo-500" style={{ height: `${(i.minutes / chart.max) * 100}%` }} title={`${i.period}: ${fmtDuration(i.minutes)}`} />
                <span className="text-[10px] text-slate-500">{groupBy === 'month' ? i.period : i.period.slice(5)}</span>
              </div>
            ))}
          </div>
        )}
      </Card>

      <Card className="overflow-x-auto p-0">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-800">
            <tr>{['Period', 'Employee', 'Entries', 'Worked', 'Overtime', 'Late'].map((h) => <th key={h} className="px-4 py-3 font-medium">{h}</th>)}</tr>
          </thead>
          <tbody>
            {!report
              ? Array.from({ length: 5 }).map((_, i) => <tr key={i}><td colSpan={6} className="px-4 py-2"><Skeleton className="h-7" /></td></tr>)
              : report.rows.map((r) => (
                  <tr key={`${r.period}-${r.user_id}`} className="border-b border-slate-100 last:border-0 dark:border-slate-800/60">
                    <td className="px-4 py-3">{r.period}</td>
                    <td className="px-4 py-3 font-medium">{r.employee}</td>
                    <td className="px-4 py-3">{r.entries}</td>
                    <td className="px-4 py-3">{fmtDuration(r.worked_minutes)}</td>
                    <td className="px-4 py-3">{r.overtime_minutes ? fmtDuration(r.overtime_minutes) : '—'}</td>
                    <td className="px-4 py-3">{r.late_arrivals || '—'}</td>
                  </tr>))}
          </tbody>
        </table>
        {report && report.rows.length === 0 && <EmptyState text="No entries in this range." />}
      </Card>
    </div>
  );
}
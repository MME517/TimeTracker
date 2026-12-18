import { useState } from 'react';
import ShiftPlanner from './ShiftPlanner';
import Reports from './Reports';

export default function ShiftsReports() {
  const [tab, setTab] = useState<'planner' | 'reports'>('planner');
  const tabCls = (t: string) =>
    `rounded-lg px-4 py-2 text-sm font-medium ${tab === t
      ? 'bg-indigo-600 text-white'
      : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'}`;
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-semibold">Shifts & Reports</h1>
      <div className="flex gap-2">
        <button className={tabCls('planner')} onClick={() => setTab('planner')}>Weekly planner</button>
        <button className={tabCls('reports')} onClick={() => setTab('reports')}>Reports</button>
      </div>
      {tab === 'planner' ? <ShiftPlanner /> : <Reports />}
    </div>
  );
}
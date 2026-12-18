import { NavLink, Outlet } from 'react-router';
import { CalendarDays, Clock, LayoutDashboard, LogOut, Moon, Sun } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../lib/theme';

const nav = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard, end: true },
  { to: '/time-entries', label: 'Time Entries', icon: Clock, end: false },
  { to: '/shifts-reports', label: 'Shifts & Reports', icon: CalendarDays, end: false },
];

const item = 'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium';

export default function Layout() {
  const { session, signOut } = useAuth();
  const { dark, toggle } = useTheme();

  // Sidebar collapses to icons on tablet (w-16) and expands on desktop (lg:w-60)
  return (
    <div className="flex min-h-screen">
      <aside className="sticky top-0 flex h-screen w-16 shrink-0 flex-col border-r border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900 lg:w-60">
        <div className="flex h-16 items-center gap-2 px-4 font-semibold">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-indigo-600 text-white">T</span>
          <span className="hidden lg:inline">TimeTracker</span>
        </div>
        <nav className="flex-1 space-y-1 p-2">
          {nav.map(({ to, label, icon: Icon, end }) => (
            <NavLink key={to} to={to} end={end} title={label}
              className={({ isActive }) =>
                `${item} ${isActive
                  ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/10 dark:text-indigo-300'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'}`}>
              <Icon size={18} className="shrink-0" />
              <span className="hidden lg:inline">{label}</span>
            </NavLink>
          ))}
        </nav>
        <div className="space-y-1 border-t border-slate-200 p-2 dark:border-slate-800">
          <p className="hidden truncate px-3 py-1 text-xs text-slate-500 lg:block">{session?.user.email}</p>
          <button onClick={toggle} title="Toggle theme" className={`${item} w-full text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800`}>
            {dark ? <Sun size={18} className="shrink-0" /> : <Moon size={18} className="shrink-0" />}
            <span className="hidden lg:inline">{dark ? 'Light mode' : 'Dark mode'}</span>
          </button>
          <button onClick={signOut} title="Sign out" className={`${item} w-full text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800`}>
            <LogOut size={18} className="shrink-0" />
            <span className="hidden lg:inline">Sign out</span>
          </button>
        </div>
      </aside>
      <main className="min-w-0 flex-1 p-4 md:p-8">
        <Outlet />
      </main>
    </div>
  );
}
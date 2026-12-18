# Admin Dashboard (React + Vite + Tailwind)

## Setup
```bash
npm install
cp .env.example .env     # Windows PowerShell: Copy-Item .env.example .env
npm run dev              # http://localhost:5173 (the port is fixed: Supabase redirects use it)
npm run build
```
Uses the Supabase **anon** key only. The backend must be running.

## Pages
- **Login**: admin and manager accounts only. Employee accounts are signed out with a message.
- **Dashboard**: KPI cards and the live "who is clocked in" board (Supabase Realtime).
- **Time Entries**: filters, pagination, correction (mandatory note) and approval.
- **Shifts & Reports**: weekly planner, then reports per day, week or month with CSV export.
- Sidebar collapses to icons on tablet. Skeletons and toast notifications on every action. Dark / light theme.
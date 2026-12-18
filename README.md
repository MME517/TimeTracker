# Time Tracker

Mobile time clock, REST API and admin dashboard as one connected system.

| Part | Stack | Folder |
|---|---|---|
| Mobile app | Expo (React Native), TypeScript, Expo Router | [`/mobile`](./mobile) |
| Backend API | Node.js, Fastify 5, Zod, TypeScript | [`/backend`](./backend) |
| Admin dashboard | React (Vite), TypeScript, Tailwind CSS v4 | [`/dashboard`](./dashboard) |
| Database / Auth / Storage | Supabase (PostgreSQL, Auth, Storage, Realtime) | `/backend/supabase/schema.sql` |

## Videos
- Walkthrough (4-5 min): <https://drive.google.com/file/d/1LNvmuVYjcV0i51hJ5I_YBMK3QAHLT82g/view?usp=drive_link>
- Strength Showcase (2-3 min, area: <Backend | Mobile | Dashboard | Frontend>): <https://drive.google.com/file/d/1H80-MG1DMFggdsZn-Jw82PMWcxy8HqQ7/view?usp=drive_link>

## Test credentials
All seeded accounts use the password `Passw0rd!`.

| Role | Email | Use |
|---|---|---|
| Admin | `admin@demo.com` | Dashboard |
| Manager | `manager@demo.com` | Dashboard |
| Employee | `employee@demo.com` | Mobile app |

The dashboard rejects employee accounts. Other seeded employees: ahmed, sara, omar, mona, youssef (`@demo.com`).

## Architecture
```
mobile (Expo)      --REST-->  backend (Fastify) --service role--> Supabase
dashboard (React)  --REST-->  backend
dashboard          --Supabase Auth + Realtime (staff JWT, RLS)--> Supabase
```
- The API holds all business logic, so the rules live in one place and not in two clients.
- RLS is enabled on every table. The dashboard's Realtime connection uses the staff user's JWT, so RLS protects it.
- The role lives in `app_metadata.role` (writable only with the service key), included in the JWT, and read by both the API and the RLS policies.

## Quick start
1. Create a Supabase project, then run `backend/supabase/schema.sql` in the SQL editor.
2. Start the backend (see `backend/README.md`), then run `npm run seed`.
3. Start the dashboard (see `dashboard/README.md`).
4. Start the mobile app (see `mobile/README.md`).

## Business rules (the spec leaves these open)
- **Late arrival**: clock-in more than 5 minutes after `planned_start`.
- **Overtime (per entry)**: net worked minutes beyond the planned shift length (8 h if there is no shift).
- **Break rule**: if gross time reaches `min_work_minutes` and breaks taken are below `required_break_minutes`, the shortfall is deducted from net time. Applied at read and clock-out time by one pure function (`backend/src/services/calc.ts`), so every client shows identical numbers.
- **Today's shift**: the non-cancelled shift starting closest to now within +-12 h. This avoids midnight and timezone bugs.
- **Timestamps**: always server-side. The phone clock is never trusted.
- **One open entry per user / one open break per entry**: enforced by partial unique indexes in the database.

## Bonus items implemented
- Live "who is clocked in" board (Supabase Realtime).
- Shift and break reminders (Expo Notifications, scheduled locally on the device).
- Dark / light theme on mobile and dashboard.

## Known limitations
- Reminders are local notifications, not remote push (no push tokens or server job).
- No refresh-token flow on mobile: the session ends at JWT expiry (auto-logout as specified).
- The password-reset email links to the dashboard's `/reset-password` page (`localhost` in development).
- Seed data uses fixed UTC hours (Cairo winter time).
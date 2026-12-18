# Backend API (Fastify + Supabase)

## Setup
```bash
npm install
cp .env.example .env     # Windows PowerShell: Copy-Item .env.example .env
# fill in the Supabase values, then:
npm run dev              # http://localhost:3000
npm run seed             # demo data: 2 staff, 6 employees, 2 weeks of shifts and entries
npm run build && npm start
```
Requires Node 20 or newer. Run `supabase/schema.sql` in the Supabase SQL editor first.

## Environment variables
See `.env.example`. `SUPABASE_SERVICE_ROLE_KEY` is a secret and is used only by this service.

## Endpoints
All errors use `{ statusCode, error, message }`. Every route validates input with Zod.

| Method | Route | Access |
|---|---|---|
| POST | /auth/register, /auth/login, /auth/forgot-password | public |
| GET | /auth/me | user |
| POST | /auth/me/avatar | user |
| GET | /shifts/my | user |
| GET, POST | /shifts | admin/manager |
| PATCH | /shifts/:id | admin/manager |
| POST | /time-entries/clock-in, /time-entries/clock-out | user |
| POST | /time-entries/:id/breaks | user |
| PATCH | /breaks/:id/end | user |
| GET | /time-entries/my, /time-entries/current, /shifts/today, /break-rules | user |
| GET | /time-entries | admin/manager |
| PATCH | /time-entries/:id, /time-entries/:id/approve | admin/manager |
| GET | /reports/summary, /reports/export (CSV) | admin/manager |
| GET | /employees, /dashboard/kpis | admin/manager |

Extra routes beyond the spec (`/time-entries/current`, `/shifts/today`, `/break-rules`, `/auth/me/avatar`, `/employees`, `/dashboard/kpis`) exist because the mobile app and dashboard need them.

## Security notes
- Role comes from `app_metadata`, never from the request body.
- Helmet, CORS allow-list, rate limiting, and a global error handler that never leaks stack traces.
- CSV cells are neutralised against spreadsheet formula injection.
- Avatars go to the `avatars` bucket (public read, path locked to `<user-id>/`), exports to the private `exports` bucket.
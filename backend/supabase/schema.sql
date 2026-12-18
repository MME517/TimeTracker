--  ENUMS 
create type user_role as enum ('employee', 'manager', 'admin');
create type entry_status as enum ('pending', 'approved', 'corrected');

--  TABLES 
create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null,
  role user_role not null default 'employee',
  weekly_target_hours numeric(5,2) not null default 40,
  avatar_url text,
  created_at timestamptz not null default now()
);

create table public.shifts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  planned_start timestamptz not null,
  planned_end timestamptz not null,
  location text not null,
  cancelled boolean not null default false,   -- "cancel" in PATCH /shifts/:id
  created_at timestamptz not null default now(),
  check (planned_end > planned_start)
);
create index shifts_user_start_idx on public.shifts (user_id, planned_start);

create table public.time_entries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  shift_id uuid references public.shifts(id) on delete set null,
  clock_in timestamptz not null,
  clock_out timestamptz,
  status entry_status not null default 'pending',
  corrected_by uuid references public.profiles(id),
  correction_note text,
  created_at timestamptz not null default now(),
  check (clock_out is null or clock_out > clock_in)
);
create index time_entries_user_in_idx on public.time_entries (user_id, clock_in desc);
-- DB-level guarantee: a user can have only ONE open entry
create unique index one_open_entry_per_user
  on public.time_entries (user_id) where clock_out is null;

create table public.breaks (
  id uuid primary key default gen_random_uuid(),
  time_entry_id uuid not null references public.time_entries(id) on delete cascade,
  start_at timestamptz not null,
  end_at timestamptz,
  check (end_at is null or end_at > start_at)
);
create unique index one_open_break_per_entry
  on public.breaks (time_entry_id) where end_at is null;

create table public.break_rules (
  id uuid primary key default gen_random_uuid(),
  min_work_minutes int not null,
  required_break_minutes int not null
);
insert into public.break_rules (min_work_minutes, required_break_minutes) values (360, 30);

--  AUTO-CREATE PROFILE ON SIGNUP 
-- Role is ALWAYS 'employee' here; admins are promoted by us via app_metadata.
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'name', split_part(new.email, '@', 1)));
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

--  RLS 
create or replace function public.is_staff()
returns boolean language sql stable as $$
  select coalesce(auth.jwt() -> 'app_metadata' ->> 'role', 'employee') in ('admin', 'manager');
$$;

alter table public.profiles    enable row level security;
alter table public.shifts      enable row level security;
alter table public.time_entries enable row level security;
alter table public.breaks      enable row level security;
alter table public.break_rules enable row level security;

-- Read: own rows, or everything if staff
create policy "profiles read"  on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_staff());
create policy "shifts read"    on public.shifts for select to authenticated
  using (user_id = auth.uid() or public.is_staff());
create policy "entries read"   on public.time_entries for select to authenticated
  using (user_id = auth.uid() or public.is_staff());
create policy "breaks read"    on public.breaks for select to authenticated
  using (public.is_staff() or exists (
    select 1 from public.time_entries t where t.id = time_entry_id and t.user_id = auth.uid()));
create policy "rules read"     on public.break_rules for select to authenticated using (true);

-- Write: staff only (employees write exclusively through the API/service role)
create policy "shifts staff write"  on public.shifts for all to authenticated
  using (public.is_staff()) with check (public.is_staff());
create policy "entries staff write" on public.time_entries for update to authenticated
  using (public.is_staff()) with check (public.is_staff());

--REALTIME (live "who is clocked in" board) 
alter publication supabase_realtime add table public.time_entries;

--  STORAGE
insert into storage.buckets (id, name, public) values
  ('avatars', 'avatars', true),
  ('exports', 'exports', false)
on conflict (id) do nothing;

-- Users may upload only into their own folder: avatars/<user-id>/...
create policy "avatar upload own folder" on storage.objects for insert to authenticated
  with check (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "avatar update own folder" on storage.objects for update to authenticated
  using (bucket_id = 'avatars' and (storage.foldername(name))[1] = auth.uid()::text);
-- 'exports' has no policies: only the backend (service role) can read/write it.

alter publication supabase_realtime add table public.breaks;
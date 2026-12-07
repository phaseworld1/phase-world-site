-- PHASE.WORLD recruitment system
-- Applications are written only by the submit-application Edge Function
-- (service role). Only users listed in public.admins can read or change them.

create extension if not exists pgcrypto;

create table if not exists public.admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;
create policy "admins read themselves" on public.admins
  for select to authenticated using (user_id = auth.uid());

create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.admins where user_id = auth.uid());
$$;

do $$ begin
  create type public.application_status as enum ('new', 'reviewing', 'shortlisted', 'contacted', 'rejected');
exception when duplicate_object then null; end $$;

create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  first_name text not null check (char_length(first_name) between 1 and 80),
  last_name text not null check (char_length(last_name) between 1 and 80),
  phone text not null check (char_length(phone) between 7 and 24),
  email text not null check (char_length(email) between 5 and 160),
  location text check (char_length(location) <= 120),
  job_title text not null,
  experience text not null,
  categories text[] not null check (cardinality(categories) between 1 and 20),
  equipment text check (char_length(equipment) <= 2000),
  portfolio_url text not null check (char_length(portfolio_url) <= 300),
  cv_path text,
  work_preference text,
  availability text,
  about text check (char_length(about) <= 1500),
  consent boolean not null check (consent),
  status public.application_status not null default 'new',
  notes text not null default '',
  updated_at timestamptz not null default now()
);
create index if not exists applications_created_idx on public.applications (created_at desc);
create index if not exists applications_email_idx on public.applications (lower(email));

alter table public.applications enable row level security;
-- no insert policy for anon/authenticated: inserts only via the Edge Function
create policy "admins read" on public.applications for select to authenticated using (public.is_admin());
create policy "admins update" on public.applications for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy "admins delete" on public.applications for delete to authenticated using (public.is_admin());

-- admins may only change status and notes
revoke update on public.applications from authenticated;
grant update (status, notes, updated_at) on public.applications to authenticated;

-- rate limiting log (hashed IPs only, never raw addresses)
create table if not exists public.submission_log (
  id bigserial primary key,
  ip_hash text not null,
  created_at timestamptz not null default now()
);
create index if not exists submission_log_ip_idx on public.submission_log (ip_hash, created_at desc);
alter table public.submission_log enable row level security; -- no policies: service role only

-- private CV storage
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('cvs', 'cvs', false, 5242880, array['application/pdf'])
on conflict (id) do update set public = false, file_size_limit = 5242880, allowed_mime_types = array['application/pdf'];

create policy "admins read cvs" on storage.objects for select to authenticated
  using (bucket_id = 'cvs' and public.is_admin());
create policy "admins delete cvs" on storage.objects for delete to authenticated
  using (bucket_id = 'cvs' and public.is_admin());

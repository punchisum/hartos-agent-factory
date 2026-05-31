-- Migration: describe_change_here
-- Notes:
-- - Keep writes idempotent where possible.
-- - Review RLS before deploying.

create table if not exists public.example_records (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.example_records enable row level security;

-- Replace with project-specific policies.
-- create policy "example_records_select" on public.example_records
-- for select using (auth.role() = 'authenticated');

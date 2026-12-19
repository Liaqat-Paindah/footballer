create table public.nexus_snapshots (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  title text not null,
  workspace jsonb not null
);
create index nexus_user_time on public.nexus_snapshots(owner_id, created_at desc);
alter table public.nexus_snapshots enable row level security;
revoke all on public.nexus_snapshots from anon, authenticated;
grant select, insert on public.nexus_snapshots to authenticated;
create policy "Read own saves" on public.nexus_snapshots for select to authenticated
  using (owner_id = (select auth.uid()));
create policy "Save own workspace" on public.nexus_snapshots for insert to authenticated
  with check (owner_id = (select auth.uid()));

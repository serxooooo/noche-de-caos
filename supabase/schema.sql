-- Isolated party-game storage. No access to other application tables.
create table public.ndc_rooms_v1 (
  code text primary key check (code ~ '^[A-Z0-9]{6}$'),
  version bigint not null default 0,
  room jsonb not null check (jsonb_typeof(room)='object'),
  expires_at timestamptz not null default now() + interval '12 hours'
);
alter table public.ndc_rooms_v1 enable row level security;
revoke all on table public.ndc_rooms_v1 from public, anon, authenticated;
grant select,insert,update,delete on table public.ndc_rooms_v1 to service_role;
create index ndc_rooms_v1_expiry_idx on public.ndc_rooms_v1(expires_at);

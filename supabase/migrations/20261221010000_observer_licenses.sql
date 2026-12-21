create table if not exists public.observer_licenses (
  installation_id uuid primary key,
  email text not null,
  issued_at timestamptz not null
);

create table if not exists public.observer_license_deliveries (
  id uuid primary key default gen_random_uuid(),
  email text not null,
  requested_at timestamptz not null
);

create index if not exists observer_license_deliveries_requested_at_idx
  on public.observer_license_deliveries (requested_at);

alter table public.observer_licenses enable row level security;
alter table public.observer_license_deliveries enable row level security;
revoke all on public.observer_licenses, public.observer_license_deliveries from public, anon, authenticated;
grant select, insert on public.observer_licenses to service_role;
grant select, insert, delete on public.observer_license_deliveries to service_role;

create or replace function public.reserve_observer_license(installation uuid, recipient text)
returns table (status integer, issued_at timestamptz, delivery_id uuid)
language plpgsql
set search_path = ''
as $$
declare
  now_at timestamptz;
  existing public.observer_licenses%rowtype;
  reserved_id uuid;
begin
  -- The email and service-wide limits must hold across concurrent Vercel invocations.
  perform pg_catalog.pg_advisory_xact_lock(1350458139, 1);
  now_at := pg_catalog.clock_timestamp();

  select license.* into existing
  from public.observer_licenses as license where license.installation_id = installation;

  if found and existing.email <> recipient then
    return query select 409, null::timestamptz, null::uuid;
    return;
  end if;

  delete from public.observer_license_deliveries where requested_at <= now_at - interval '24 hours';
  if (select count(*) from public.observer_license_deliveries) >= 60
     or exists (
       select from public.observer_license_deliveries
       where email = recipient and requested_at > now_at - interval '1 minute'
     )
     or (select count(*) from public.observer_license_deliveries where email = recipient) >= 3 then
    return query select 429, null::timestamptz, null::uuid;
    return;
  end if;

  if existing.issued_at is null then
    existing.issued_at := now_at;
    insert into public.observer_licenses values (installation, recipient, now_at);
  end if;

  insert into public.observer_license_deliveries (email, requested_at)
    values (recipient, now_at) returning id into reserved_id;
  return query select 202, existing.issued_at, reserved_id;
end;
$$;

revoke all on function public.reserve_observer_license(uuid, text) from public, anon, authenticated;
grant execute on function public.reserve_observer_license(uuid, text) to service_role;

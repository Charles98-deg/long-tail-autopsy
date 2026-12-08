-- Public heartbeat for the health check and the website: when the last
-- scheduled run finished and how. Pooled health only, no study data.
create table public.status_rows (
  id smallint primary key default 1 check (id = 1),
  last_run_at timestamptz not null,
  last_status text not null,
  last_pages_ok int,
  last_calls int,
  high_alerts_1h int not null,
  brake_stopped boolean not null
);
alter table public.status_rows enable row level security;
create policy status_read on public.status_rows for select to anon, authenticated using (true);
create view public.status_v with (security_invoker = true) as select * from public.status_rows;
revoke all on public.status_rows, public.status_v from public, anon, authenticated, service_role;
grant select on public.status_rows, public.status_v to anon, authenticated;

create function collector.publish_status() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.status_rows
  values (1, new.finished_at, new.status, new.pages_ok, new.calls,
    (select count(*)::int from collector.alerts where severity = 'high' and at > now() - interval '1 hour'),
    exists (select 1 from collector.call_budget where utc_day = (now() at time zone 'utc')::date and stopped))
  on conflict (id) do update set
    last_run_at = excluded.last_run_at, last_status = excluded.last_status,
    last_pages_ok = excluded.last_pages_ok, last_calls = excluded.last_calls,
    high_alerts_1h = excluded.high_alerts_1h, brake_stopped = excluded.brake_stopped;
  return null;
end $$;
revoke all on function collector.publish_status() from public, anon, authenticated, service_role;

create trigger runs_publish_status after update of finished_at on collector.runs
  for each row when (new.finished_at is not null and new.kind = 'scheduled')
  execute function collector.publish_status();

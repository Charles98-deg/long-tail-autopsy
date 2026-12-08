-- The public heartbeat: pooled health only. Synthetic data only.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select * from no_plan();

insert into collector.runs (run_id, slot, kind) values
  ('2026-12-09T10:00:05Z', '2026-12-09T10:00:00Z', 'probe');
update collector.runs set status = 'ok', pages_ok = 15, calls = 15, finished_at = now()
  where run_id = '2026-12-09T10:00:05Z';
select is_empty($$ select * from public.status_v $$, 'a probe run does not show');

insert into collector.runs (run_id, slot, kind) values
  ('2026-12-09T10:15:05Z', '2026-12-09T10:15:00Z', 'scheduled');
insert into collector.alerts (severity, code) values ('high', 'run_failed'), ('info', 'not_started_busy');
update collector.runs set status = 'ok', pages_ok = 15, calls = 22, finished_at = now()
  where run_id = '2026-12-09T10:15:05Z';
select results_eq(
  $$ select last_status, last_pages_ok, last_calls, high_alerts_1h, brake_stopped from public.status_v $$,
  $$ values ('ok'::text, 15, 22, 1, false) $$,
  'a finished scheduled run shows its status and the count of serious alerts');

insert into collector.call_budget (utc_day, stopped) values ((now() at time zone 'utc')::date, true)
  on conflict (utc_day) do update set stopped = true;
insert into collector.runs (run_id, slot, kind) values
  ('2026-12-09T10:30:05Z', '2026-12-09T10:30:00Z', 'scheduled');
update collector.runs set status = 'partial', pages_ok = 3, calls = 3, finished_at = now()
  where run_id = '2026-12-09T10:30:05Z';
select results_eq(
  $$ select last_status, brake_stopped from public.status_v $$,
  $$ values ('partial'::text, true) $$,
  'the next run replaces the row and a stopped brake shows');

select is_empty(
  $$ select o, r, p from unnest(array['public.status_rows','public.status_v']) o
     cross join unnest(array['anon','authenticated','service_role']) r
     cross join unnest(array['insert','update','delete','truncate']) p
     where has_table_privilege(r, o, p) $$,
  'nobody public can write the heartbeat');
set local role anon;
select isnt_empty($$ select * from public.status_v $$, 'an anonymous visitor can read it');
reset role;

select * from finish();
rollback;

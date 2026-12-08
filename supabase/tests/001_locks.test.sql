-- Locks of the collector database. Synthetic data only.
begin;
create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions;
select * from no_plan();

-- 1. The private schema is closed to the public roles.
select ok(not has_schema_privilege('anon', 'collector', 'usage'), 'anon cannot enter collector');
select ok(not has_schema_privilege('authenticated', 'collector', 'usage'), 'signed-in users cannot enter collector');
select ok(not has_schema_privilege('service_role', 'collector', 'usage'), 'the server key cannot enter collector');
select is_empty(
  $$ select c.relname from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'collector' and c.relkind = 'r' and not c.relrowsecurity $$,
  'row security is on for every private table');
select is_empty(
  $$ select tablename from pg_policies where schemaname = 'collector'
     and roles && array['anon','authenticated','service_role','public']::name[] $$,
  'no policy opens a private table to a public role');
select is_empty(
  $$ select p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     cross join unnest(array['anon','authenticated','service_role']) r
     where n.nspname in ('collector','public') and has_function_privilege(r, p.oid, 'execute') $$,
  'no public role is granted any of our functions');
create function collector.added_later() returns int language sql as 'select 1';
select ok(not has_function_privilege('anon', 'collector.added_later()', 'execute'),
  'a function added later is not public either');
select is_empty(
  $$ select o, r, p from unnest(array['public.board_rows','public.result_rows','public.board_v','public.result_v']) o
     cross join unnest(array['anon','authenticated','service_role']) r
     cross join unnest(array['select','insert','update','delete','truncate']) p
     where has_table_privilege(r, o, p) <> (p = 'select' and r <> 'service_role') $$,
  'public roles read the four public objects and nothing more; the server key not at all');

-- Seed: one armed run, one trending pool that fell, one lookalike; and one probe run.
insert into collector.runs (run_id, slot, kind, status) values
  ('2026-12-08T00:00:00Z', '2026-12-08T00:00:00Z', 'scheduled', 'ok'),
  ('2026-12-07T23:00:00Z', '2026-12-07T23:00:00Z', 'probe', 'ok');
insert into collector.events (event_id, pool, base_token, pool_name, dex_id, rank, run_id, t0, pool_created_at, l0, t0_value, w, grp)
  values ('e1', 'TREATSYNTH', 'TOKA', 'A / SOL', 'dex-x', 3, '2026-12-08T00:00:00Z',
          '2026-12-08T00:00:00Z', '2026-12-07T23:00:00Z', 1000, 1100, 0.9, 'main');
select lives_ok(
  $$ insert into collector.events (event_id, pool, base_token, rank, run_id, t0, pool_created_at, l0, t0_value, w, grp)
     values ('p1', 'TREATSYNTH', 'TOKA', 3, '2026-12-07T23:00:00Z', now(), now(), 1, 1, 0.9, 'main') $$,
  'a probe event does not block the real one');
insert into collector.controls (event_id, list, pool, base_token, pool_created_at, selection_run_id, l0, t0_value, w)
  values ('e1', 'primary', 'CTRLSYNTH', 'TOKB', '2026-12-08T00:00:00Z', '2026-12-08T00:00:00Z', 777.77, 888.88, 0.9);
insert into collector.checks (event_id, subject_kind, pool, offset_h, due_at, state, l, t, l_status, t_status) values
  ('e1', 'treated', 'TREATSYNTH', 1,  '2026-12-08T01:00:00Z', 'read',   12.5, 555.55, 'ok', 'ok'),
  ('e1', 'treated', 'TREATSYNTH', 6,  '2026-12-08T06:00:00Z', 'read',   null, null,   'missing', 'missing'),
  ('e1', 'treated', 'TREATSYNTH', 24, '2026-12-09T00:00:00Z', 'missed', null, null,   null, null),
  ('e1', 'treated', 'TREATSYNTH', 48, '2026-12-10T00:00:00Z', 'pending', null, null,  null, null),
  ('e1', 'control', 'CTRLSYNTH',  1,  '2026-12-08T01:00:00Z', 'read',   666.66, 444.44, 'ok', 'ok');

-- 2. A lookalike cannot be passed off as the trending pool.
select throws_ok(
  $$ insert into collector.checks (event_id, subject_kind, pool, offset_h, due_at)
     values ('e1', 'treated', 'CTRLSYNTH', 72, now()) $$, '23514');
select throws_ok(
  $$ insert into collector.checks (event_id, subject_kind, pool, offset_h, due_at)
     values ('e1', 'control', 'TREATSYNTH', 72, now()) $$, '23514');
-- ...and even a row that got past that rule never reaches the board.
set local session_replication_role = replica;
insert into collector.checks (event_id, subject_kind, pool, offset_h, due_at, state, l)
  values ('e1', 'treated', 'CTRLSYNTH', 72, now(), 'read', 666.66);
set local session_replication_role = origin;
select collector.refresh_board();

-- 3. The public view holds exactly the allowed columns and values.
select columns_are('public', 'board_v', array[
  'pool_address','pool_name','dex_id','rank_at_entry','t0','age_at_t0_s','w','group_label','control_count','l0_usd',
  'chk_1h_state','chk_1h_l_usd','chk_6h_state','chk_6h_l_usd','chk_24h_state','chk_24h_l_usd',
  'chk_48h_state','chk_48h_l_usd','chk_72h_state','chk_72h_l_usd','collector_last_run_at','collector_last_status']);
select results_eq(
  $$ select chk_1h_state, chk_6h_state, chk_24h_state, chk_48h_state, chk_72h_state from public.board_v $$,
  $$ values ('read'::text, 'read'::text, 'missed (request failed)'::text, 'not yet due'::text, 'not yet due'::text) $$,
  'one row, probe events left out; a missing reading shows only as read');
select results_eq($$ select control_count, chk_1h_l_usd, chk_72h_l_usd from public.board_v $$,
  $$ values (1, 12.5::numeric, null::numeric) $$, 'trending numbers shown, lookalikes as a count');
select is_empty(
  $$ select 1 from public.board_v r where r::text ~ 'CTRLSYNTH|TOKB|777\.77|888\.88|666\.66|444\.44|555\.55' $$,
  'no lookalike name or number, and no token total, is on the board');

-- 4. The public key can read the views and nothing else.
set local role anon;
select lives_ok($$ select * from public.board_v $$, 'anon reads the view');
select throws_ok($$ select * from collector.raw_responses $$, '42501');
select throws_ok($$ select * from collector.events $$, '42501');
select throws_ok($$ select collector.refresh_board() $$, '42501');
select throws_ok($$ update public.board_rows set w = 1 $$, '42501');
select throws_ok($$ delete from public.board_v $$, '42501');
select throws_ok($$ insert into public.result_rows (label) values ('x') $$, '42501');
reset role;

-- 5. A result exists only if scored, never opens early, and is written once.
select throws_ok($$ insert into public.result_rows (label) values ('unscored') $$, '23502');
select throws_ok(
  $$ insert into public.result_rows (label, scored_at, snapshot_sha256, reveal_at)
     values ('early', '2026-12-15 02:00+00', repeat('a', 64), '2026-12-14 00:00+00') $$, '23514');
insert into public.result_rows (label, difference, scored_at, snapshot_sha256, reveal_at)
  values ('synthetic', 0.5, '2026-12-15 02:00+00', repeat('a', 64),
          greatest(now() + interval '1 day', timestamptz '2026-12-15 01:15:00+00'));
set local role anon;
select is_empty($$ select * from public.result_v $$, 'result hidden before its reveal time');
reset role;
select throws_ok($$ update public.result_rows set difference = 0 $$, 'P0001');
select throws_ok($$ delete from public.result_rows $$, 'P0001');

-- 6. Stored responses and calls cannot be changed, removed, or carry a key.
insert into collector.raw_responses (run_id, url, params, source, http_status, sha256, body_gz)
  values ('2026-12-08T00:00:00Z', 'https://example.test/x', '{}', 'pro', 200, repeat('a', 64), '\x00');
insert into collector.api_calls (run_id, endpoint, status) values ('2026-12-08T00:00:00Z', '/x', 200);
select throws_ok($$ update collector.raw_responses set http_status = 500 $$, 'P0001');
select throws_ok($$ delete from collector.raw_responses $$, 'P0001');
select throws_ok($$ truncate collector.raw_responses $$, 'P0001');
select throws_ok($$ delete from collector.api_calls $$, 'P0001');
set local session_replication_role = replica;
select throws_ok($$ delete from collector.raw_responses $$, 'P0001');
set local session_replication_role = origin;
select throws_ok(
  $$ insert into collector.raw_responses (run_id, url, params, source, http_status, sha256, body_gz)
     values ('2026-12-08T00:00:00Z', 'https://example.test/x', '{"x_cg_pro_api_key":"z"}', 'pro', 200, repeat('a', 64), '\x00') $$,
  '23514');

select lives_ok(
  $$ insert into collector.raw_responses (run_id, url, params, source, http_status, sha256, body_gz)
     values ('2026-12-08T00:00:00Z', 'https://example.test/pools/multi/abcApiKeyxyz', '{"a":"apikey"}', 'pro', 200, repeat('a', 64), '\x00') $$,
  'an address that happens to spell "apikey" is stored');
select throws_ok(
  $$ insert into collector.raw_responses (run_id, url, params, source, http_status, sha256, body_gz)
     values ('2026-12-08T00:00:00Z', 'https://example.test/x?x_cg_pro_api_key=z', '{}', 'pro', 200, repeat('a', 64), '\x00') $$,
  '23514');

-- 7. Control rules (amendment item 15).
insert into collector.events (event_id, pool, base_token, rank, run_id, t0, pool_created_at, l0, t0_value, w, grp)
  values ('e2', 'TREAT2', 'TOKC', 4, '2026-12-08T00:00:00Z', now(), now(), 1, 1, 0.9, 'main');
select lives_ok(
  $$ insert into collector.controls (event_id, list, pool, base_token, pool_created_at, selection_run_id, l0, t0_value, w)
     values ('e1', 'relaxed', 'CTRLSYNTH', 'TOKB', now(), '2026-12-08T00:00:00Z', 1, 1, 1) $$,
  'both lists of one event may share a pool');
select throws_ok(
  $$ insert into collector.controls (event_id, list, pool, base_token, pool_created_at, selection_run_id, l0, t0_value, w)
     values ('e2', 'primary', 'CTRLSYNTH', 'TOKB', now(), '2026-12-08T00:00:00Z', 1, 1, 1) $$, '23505');
select throws_ok(
  $$ insert into collector.controls (event_id, list, pool, base_token, pool_created_at, selection_run_id, l0, t0_value, w)
     values ('e1', 'primary', 'CTRL2', 'TOKB', now(), '2026-12-08T00:00:00Z', 1, 1, 1) $$, '23505');

-- 8. A pool that was skipped or dropped stays on record.
insert into collector.first_seen (kind, pool, seen_run_id, rank, first_seen_at, state, reason)
  values ('scheduled', 'SKIPSYNTH', '2026-12-08T00:00:00Z', 9, now(), 'skipped', 'brake_level_1');
select throws_ok($$ delete from collector.first_seen $$, 'P0001');
select throws_ok(
  $$ insert into collector.first_seen (kind, pool, seen_run_id, rank, first_seen_at, state)
     values ('scheduled', 'SKIPSYNTH', '2026-12-08T00:00:00Z', 9, now(), 'pending') $$, '23505');

-- 9. The 20,000 brake: alert on the last call, one extra call for a started pair.
insert into collector.call_budget (utc_day, used) values ((now() at time zone 'utc')::date, 19999);
select is(collector.reserve_call(false), true, 'call 20,000 leaves');
select isnt_empty($$ select 1 from collector.alerts where code = 'brake_level_2' $$, 'reaching 20,000 alerts at once');
select is(collector.reserve_call(false), false, 'call 20,001 does not');
select is(collector.reserve_call(true), true, 'the second half of a pair does');
select is(collector.reserve_call(true), false, 'but only that one call');

-- 10. One run at a time, one scheduled run per slot, a dead run is reported.
update collector.arming set armed_at = now();
select is(collector.begin_run('2026-12-09T10:00:05Z'), 'ok', 'first run starts');
select is(collector.begin_run('2026-12-09T10:15:05Z'), 'busy', 'no second run while the lock is held');
update collector.run_lock set lease_until = now() - interval '1 second';
select is(collector.beat('2026-12-09T10:00:05Z', 'sweep'), false, 'a run that lost its lease is told so');
select is(collector.begin_run('2026-12-09T10:00:40Z'), 'slot_taken', 'a slot runs once');
select isnt_empty(
  $$ select 1 from collector.runs r join collector.alerts a on a.run_id = r.run_id
     where r.run_id = '2026-12-09T10:00:05Z' and r.status = 'killed' and a.code = 'run_killed' $$,
  'the run that never finished is marked killed and alerted');
select is(collector.begin_run('2026-12-09T10:15:05Z'), 'ok', 'the next slot starts');
select is(collector.beat('2026-12-09T10:15:05Z', 'sweep'), true, 'its heartbeat is kept');
select is(collector.finish_run('2026-12-09T10:00:05Z', 'ok', 15, 20), false, 'a dead run cannot close another');
select is(collector.finish_run('2026-12-09T10:15:05Z', 'ok', 15, 20), true, 'the holder closes its run');
select is(collector.begin_run('2026-12-09T10:16:00Z', true), 'ok', 'a manual probe may share a slot');
select results_eq($$ select kind from collector.runs where run_id = '2026-12-09T10:16:00Z' $$,
  $$ values ('probe'::text) $$, 'and is marked a probe even when armed');

-- 11. After a 20,000 stop, exactly one scheduled run of a later day is held back.
insert into collector.call_budget (utc_day, used, stopped)
  values ((now() at time zone 'utc')::date - 1, 20000, true);
select is(collector.take_restart('2026-12-09T10:16:00Z'), false, 'a probe does not use it up');
select is(collector.take_restart('2026-12-09T10:15:05Z'), true, 'the first scheduled run is held back');
select is(collector.take_restart('2026-12-09T10:15:05Z'), false, 'later ones are not');

-- 12. The writer account can do the work, and cannot rewrite history.
grant collector_writer to postgres with set true;
grant usage on schema extensions to collector_writer; -- the test tools only; rolled back
set local role collector_writer;
select isnt_empty($$ select 1 from collector.events $$, 'the writer sees the rows');
select lives_ok($$ select collector.refresh_board() $$, 'the writer refreshes the board');
select lives_ok($$ select collector.reserve_call(false) $$, 'the writer reserves calls');
select throws_ok($$ delete from collector.raw_responses $$, '42501');
select throws_ok($$ delete from collector.events $$, '42501');
select throws_ok($$ update collector.arming set armed_at = now() $$, '42501');
select throws_ok($$ update collector.call_budget set used = 0 $$, '42501');
select throws_ok($$ insert into public.result_rows (label) values ('x') $$, '42501');
select throws_ok($$ update collector.events set l0 = 1 $$, '42501');
select throws_ok($$ update collector.events set pool = 'CTRLSYNTH' $$, '42501');
select throws_ok($$ update collector.controls set l0 = 1 $$, '42501');
select throws_ok($$ update collector.checks set due_at = now() $$, '42501');
select throws_ok($$ update collector.first_seen set rank = 1 $$, '42501');
select throws_ok($$ update collector.checks set l = 1 where state = 'read' $$, 'P0001');
select throws_ok($$ update collector.first_seen set state = 'pending' where state = 'skipped' $$, 'P0001');
select lives_ok($$ update collector.arming set s_run_id = 'first', s_at = now() $$, 'S is written once');
select throws_ok($$ update collector.arming set s_run_id = 'second' $$, 'P0001');
reset role;

-- 12b. A finished search and a censoring mark are written once.
update collector.events set selection_status = 'done', candidates_sha256 = repeat('b', 64) where event_id = 'e2';
select throws_ok($$ update collector.events set candidates_sha256 = repeat('c', 64) where event_id = 'e2' $$, 'P0001');
select throws_ok(
  $$ insert into collector.controls (event_id, list, pool, base_token, pool_created_at, selection_run_id, l0, t0_value, w)
     values ('e2', 'primary', 'LATECTRL', 'TOKZ', now(), '2026-12-08T00:00:00Z', 1, 1, 1) $$, 'P0001');
update collector.controls set censored_run_id = '2026-12-08T00:00:00Z' where pool = 'CTRLSYNTH';
select throws_ok($$ update collector.controls set censored_run_id = null where pool = 'CTRLSYNTH' $$, 'P0001');

update collector.events set selection_status = 'none' where event_id = 'e1' and selection_status = 'pending';
select throws_ok($$ update collector.events set selection_status = 'pending' where event_id = 'e1' $$, 'P0001');
-- Not even the owner removes what a result rests on.
insert into collector.list_entries (run_id, duration, rank, pool, base_token)
  values ('2026-12-08T00:00:00Z', '1h', 99, 'KEPTPOOL', 'KEPTTOKEN');
select isnt_empty($$ select 1 from collector.control_pools $$, 'there is a claimed pool to try to remove');
select isnt_empty($$ select 1 from collector.checks $$, 'there is a check to try to remove');
select has_index('collector', 'list_entries', 'list_entries_base_token', 'censoring can look a token up');
select throws_ok($$ delete from collector.events $$, 'P0001');
select throws_ok($$ truncate collector.events cascade $$, 'P0001');
select throws_ok($$ delete from collector.controls $$, 'P0001');
select throws_ok($$ delete from collector.checks $$, 'P0001');
select throws_ok($$ delete from collector.control_pools $$, 'P0001');
select throws_ok($$ delete from collector.list_entries $$, 'P0001');
set local role collector_writer;
select throws_ok($$ update collector.events set selection_reason = 'again' where event_id = 'e2' $$, 'P0001');
reset role;

-- 13. A held-back run that dies passes the restriction to the next one.
update collector.runs set status = 'killed' where run_id = '2026-12-09T10:15:05Z';
select is(collector.finish_run('2026-12-09T10:16:00Z', 'ok', 0, 0), true, 'the probe closes first');
select is(collector.begin_run('2026-12-09T10:30:05Z'), 'ok', 'another scheduled run');
select is(collector.take_restart('2026-12-09T10:30:05Z'), true, 'it is held back instead');
select is(collector.begin_run('2026-12-09T10:30:06Z'), 'busy', 'still one at a time');

select * from finish();
rollback;

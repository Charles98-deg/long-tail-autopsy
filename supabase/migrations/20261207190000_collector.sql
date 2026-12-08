-- Collector store (amendment of 2026-12-07). Everything raw or sealed lives in
-- schema "collector", which the API does not expose and the public roles cannot
-- enter. The public side holds only the allowed columns.
create schema collector;
revoke all on schema collector from public, anon, authenticated, service_role;
-- Functions are executable by everyone unless told otherwise, now and later.
alter default privileges for role postgres revoke execute on functions from public;

-- The collector's own account. It gets a login and password outside this repo.
do $$
begin
  if not exists (select 1 from pg_roles where rolname = 'collector_writer') then
    create role collector_writer nologin;
  end if;
end $$;

create table collector.arming (
  id smallint primary key default 1 check (id = 1),
  armed_at timestamptz,
  s_run_id text, -- S: the first scheduled run with all 15 list pages (item 1)
  s_at timestamptz
);
insert into collector.arming (id) values (1);

create table collector.run_lock (
  id smallint primary key default 1 check (id = 1),
  holder text,
  lease_until timestamptz not null default '-infinity'
);
insert into collector.run_lock (id) values (1);

create table collector.runs (
  run_id text primary key check (run_id ~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$'),
  slot timestamptz not null,
  kind text not null check (kind in ('scheduled', 'probe')),
  status text not null default 'running' check (status in ('running', 'ok', 'partial', 'killed', 'failed')),
  phase text,
  pages_ok int,
  calls int,
  code_sha text,
  started_at timestamptz not null default now(),
  last_beat_at timestamptz not null default now(),
  finished_at timestamptz
);
create unique index runs_one_per_slot on collector.runs (slot) where kind = 'scheduled';

create table collector.raw_responses (
  id bigint generated always as identity primary key,
  run_id text not null references collector.runs,
  fetched_at timestamptz not null default now(),
  -- Only a key parameter is refused: an address may happen to spell "apikey".
  url text not null check (url !~* '[?&](x_cg_(pro|demo)_)?api[_-]?key='),
  params jsonb not null check (not params ?| array['x_cg_pro_api_key', 'x_cg_demo_api_key', 'api_key', 'apikey']),
  source text not null check (source = 'pro'),
  http_status int not null,
  sha256 text not null check (sha256 ~ '^[0-9a-f]{64}$'),
  body_gz bytea not null
);

create table collector.api_calls (
  id bigint generated always as identity primary key,
  run_id text not null references collector.runs,
  at timestamptz not null default now(),
  endpoint text not null,
  status int not null
);

create table collector.call_budget (
  utc_day date primary key,
  used int not null default 0,
  stopped boolean not null default false, -- the 20,000 brake was reached
  restart_run_id text                     -- the one run held back afterwards
);

create table collector.key_usage (
  utc_day date primary key,
  remaining bigint not null,
  credit bigint not null check (credit > 0),
  read_at timestamptz not null default now()
);

create table collector.alerts (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  run_id text,
  severity text not null check (severity in ('info', 'high')),
  code text not null,
  detail text
);

create table collector.sweep_pages (
  run_id text not null references collector.runs,
  duration text not null check (duration in ('24h', '6h', '1h')),
  page int not null check (page between 1 and 5),
  ok boolean not null,
  primary key (run_id, duration, page)
);

create table collector.list_entries (
  run_id text not null references collector.runs,
  duration text not null check (duration in ('24h', '6h', '1h')),
  rank int not null check (rank between 1 and 100),
  pool text not null,
  base_token text,
  primary key (run_id, duration, rank)
);
create index list_entries_pool on collector.list_entries (pool);

-- Every pool first seen in the 24h top 40, kept for ever: a skipped or dropped
-- pool must be counted and never enrolled later (items 20 and 21). Probe runs
-- have their own rows, so they never block the real study.
create table collector.first_seen (
  kind text not null check (kind in ('scheduled', 'probe')),
  pool text not null,
  seen_run_id text not null references collector.runs,
  rank int not null,
  first_seen_at timestamptz not null,
  state text not null check (state in ('pending', 'enrolled', 'dropped', 'skipped', 'outside_window')),
  reason text,
  decided_run_id text references collector.runs,
  listed jsonb not null default '{}', -- the list entry, for a retried entry reading
  primary key (kind, pool)
);

create table collector.events (
  event_id text primary key,
  kind text not null, -- copied from the run by a trigger
  pool text not null,
  base_token text not null,
  quote_token text,
  pool_name text,
  dex_id text,
  rank int not null,
  run_id text not null references collector.runs,
  t0 timestamptz not null,
  pool_created_at timestamptz not null,
  l0 numeric not null,
  t0_value numeric not null,
  w numeric not null,
  grp text not null check (grp in ('main', 'outside')),
  selection_status text not null default 'pending'
    check (selection_status in ('pending', 'repeat_due', 'done', 'none')),
  selection_run_id text references collector.runs,
  selection_reason text,
  candidates_sha256 text,
  selection_record jsonb, -- L105: what was asked, found, left out and examined
  unique (kind, pool)
);
create index events_run on collector.events (run_id);

-- A pool is a control in at most one event (item 15).
create table collector.control_pools (
  kind text not null,
  pool text not null,
  event_id text not null references collector.events,
  primary key (kind, pool)
);

create table collector.controls (
  event_id text not null references collector.events,
  list text not null check (list in ('primary', 'relaxed')),
  pool text not null,
  base_token text not null,
  quote_token text,
  pool_created_at timestamptz not null,
  selection_run_id text not null references collector.runs,
  censored_run_id text references collector.runs,
  l0 numeric not null,
  t0_value numeric not null,
  w numeric not null,
  primary key (event_id, list, pool),
  unique (event_id, list, base_token)
);

create table collector.checks (
  event_id text not null references collector.events,
  subject_kind text not null check (subject_kind in ('treated', 'control')),
  pool text not null,
  offset_h int not null check (offset_h in (1, 6, 24, 48, 72)),
  due_at timestamptz not null,
  state text not null default 'pending' check (state in ('pending', 'read', 'missed')),
  run_id text references collector.runs,
  taken_at timestamptz,
  l numeric,
  t numeric,
  l_status text,
  t_status text,
  late boolean not null default false,
  attempts int not null default 0,
  primary key (event_id, pool, offset_h)
);
create index checks_due on collector.checks (due_at) where state = 'pending';

create function collector.event_kind() returns trigger
language plpgsql set search_path = '' as $$
begin
  select r.kind into new.kind from collector.runs r where r.run_id = new.run_id;
  return new;
end $$;
create trigger events_kind before insert on collector.events
  for each row execute function collector.event_kind();

create function collector.claim_control() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_kind text;
  v_owner text;
begin
  select e.kind into v_kind from collector.events e where e.event_id = new.event_id;
  insert into collector.control_pools (kind, pool, event_id) values (v_kind, new.pool, new.event_id)
    on conflict (kind, pool) do nothing;
  select c.event_id into v_owner from collector.control_pools c where c.kind = v_kind and c.pool = new.pool;
  if v_owner <> new.event_id then
    raise unique_violation using message = 'pool is already a control of another event';
  end if;
  return new;
end $$;
create trigger controls_claim before insert on collector.controls
  for each row execute function collector.claim_control();

-- "treated" means the event's own pool, and nothing else does.
create function collector.check_subject() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_pool text;
begin
  select e.pool into v_pool from collector.events e where e.event_id = new.event_id;
  if (new.subject_kind = 'treated') <> (new.pool = v_pool) then
    raise check_violation using message = 'check subject does not match its event';
  end if;
  return new;
end $$;
create trigger checks_subject before insert or update on collector.checks
  for each row execute function collector.check_subject();

create function collector.refuse_change() returns trigger
language plpgsql set search_path = '' as $$
begin
  raise exception '% is append-only', tg_table_name;
end $$;

create trigger raw_no_change before update or delete on collector.raw_responses
  for each row execute function collector.refuse_change();
create trigger raw_no_truncate before truncate on collector.raw_responses
  for each statement execute function collector.refuse_change();
create trigger calls_no_change before update or delete on collector.api_calls
  for each row execute function collector.refuse_change();
create trigger calls_no_truncate before truncate on collector.api_calls
  for each statement execute function collector.refuse_change();

create trigger seen_no_delete before delete on collector.first_seen
  for each row execute function collector.refuse_change();
create trigger seen_no_truncate before truncate on collector.first_seen
  for each statement execute function collector.refuse_change();

-- Censoring looks a lookalike's token up in every later sweep.
create index list_entries_base_token on collector.list_entries (base_token);

-- Stops a delete of what a result rests on, even an accidental one by the owner
-- (who could still switch these triggers off).
do $$
declare
  t text;
begin
  foreach t in array array['events', 'controls', 'checks', 'control_pools', 'list_entries', 'sweep_pages', 'arming'] loop
    execute format('create trigger %I before delete on collector.%I for each row
      execute function collector.refuse_change()', t || '_no_delete', t);
    execute format('create trigger %I before truncate on collector.%I for each statement
      execute function collector.refuse_change()', t || '_no_truncate', t);
    execute format('alter table collector.%I enable always trigger %I', t, t || '_no_delete');
    execute format('alter table collector.%I enable always trigger %I', t, t || '_no_truncate');
  end loop;
end $$;

-- Readings, decisions and S are written once.
create function collector.written_once() returns trigger
language plpgsql set search_path = '' as $$
declare
  was jsonb := to_jsonb(old); -- the three tables have different columns
begin
  if (tg_table_name = 'arming' and was ->> 's_run_id' is not null)
     or (tg_table_name <> 'arming' and was ->> 'state' <> 'pending') then
    raise exception '% row is already decided', tg_table_name;
  end if;
  return new;
end $$;
create trigger checks_once before update on collector.checks
  for each row execute function collector.written_once();
create trigger seen_once before update on collector.first_seen
  for each row execute function collector.written_once();
create trigger s_once before update of s_run_id, s_at on collector.arming
  for each row execute function collector.written_once();

-- A finished search keeps its record, takes no later lookalikes, and a
-- censoring mark is never moved.
create function collector.search_closed() returns trigger
language plpgsql set search_path = '' as $$
declare
  v_status text;
begin
  if tg_table_name = 'events' then
    if old.selection_status in ('done', 'none') then
      raise exception 'this search is finished';
    end if;
  elsif tg_op = 'INSERT' then
    select e.selection_status into v_status from collector.events e where e.event_id = new.event_id;
    if v_status in ('done', 'none') then
      raise exception 'this search is finished';
    end if;
  elsif old.censored_run_id is not null then
    raise exception 'already censored';
  end if;
  return new;
end $$;
create trigger events_closed before update on collector.events
  for each row execute function collector.search_closed();
create trigger controls_closed before insert or update on collector.controls
  for each row execute function collector.search_closed();
alter table collector.events enable always trigger events_closed;
alter table collector.controls enable always trigger controls_closed;

-- "always": these fire even when a session switches ordinary triggers off.
alter table collector.raw_responses enable always trigger raw_no_change;
alter table collector.raw_responses enable always trigger raw_no_truncate;
alter table collector.api_calls enable always trigger calls_no_change;
alter table collector.api_calls enable always trigger calls_no_truncate;
alter table collector.first_seen enable always trigger seen_no_delete;
alter table collector.first_seen enable always trigger seen_no_truncate;
alter table collector.checks enable always trigger checks_once;
alter table collector.first_seen enable always trigger seen_once;
alter table collector.arming enable always trigger s_once;

-- Brake level 2 (item 21): counted in the database so no code path can skip it.
-- One call past the cap is allowed: the second half of a pair already started.
create function collector.reserve_call(p_completes_pair boolean) returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  v_day date := (now() at time zone 'utc')::date;
  v_used int;
begin
  insert into collector.call_budget (utc_day) values (v_day) on conflict (utc_day) do nothing;
  update collector.call_budget set used = used + 1
    where utc_day = v_day and (used < 20000 or (p_completes_pair and used = 20000))
    returning used into v_used;
  if v_used is null or v_used >= 20000 then
    update collector.call_budget set stopped = true where utc_day = v_day;
    insert into collector.alerts (severity, code, detail)
      select 'high', 'brake_level_2', v_day::text
      where not exists (select 1 from collector.alerts where code = 'brake_level_2' and detail = v_day::text);
  end if;
  return v_used is not null;
end $$;

-- True for the first scheduled run of a later day after a 20,000 stop.
create function collector.take_restart(p_run_id text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from collector.runs where run_id = p_run_id and kind = 'scheduled') then
    return false;
  end if;
  -- A held-back run that died did none of its work: hold back the next one.
  update collector.call_budget b set restart_run_id = p_run_id
    where b.stopped and b.utc_day < (now() at time zone 'utc')::date
      and (b.restart_run_id is null or exists (
        select 1 from collector.runs r where r.run_id = b.restart_run_id and r.status in ('killed', 'failed')));
  return found;
end $$;

-- One run at a time and one scheduled run per 15-minute slot. A run still
-- "running" after its lease ran out was killed: say so loudly.
create function collector.begin_run(p_run_id text, p_probe boolean default false) returns text
language plpgsql security definer set search_path = '' as $$
declare
  v_slot timestamptz := date_bin('15 minutes', p_run_id::timestamptz, timestamptz '2026-01-01 00:00:00+00');
  v_kind text;
begin
  update collector.run_lock set holder = p_run_id, lease_until = now() + interval '170 seconds'
    where id = 1 and lease_until < now();
  if not found then
    return 'busy';
  end if;

  with dead as (
    update collector.runs set status = 'killed' where status = 'running' returning run_id
  )
  insert into collector.alerts (run_id, severity, code) select run_id, 'high', 'run_killed' from dead;

  select case when p_probe or a.armed_at is null then 'probe' else 'scheduled' end
    into v_kind from collector.arming a where a.id = 1;
  if v_kind = 'scheduled' and exists (select 1 from collector.runs where slot = v_slot and kind = 'scheduled') then
    update collector.run_lock set lease_until = '-infinity' where id = 1;
    return 'slot_taken';
  end if;

  insert into collector.runs (run_id, slot, kind) values (p_run_id, v_slot, v_kind);
  return 'ok';
end $$;

-- Heartbeat. False means the run no longer holds the lock and must stop writing.
create function collector.beat(p_run_id text, p_phase text) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  if not exists (select 1 from collector.run_lock where holder = p_run_id and lease_until > now()) then
    return false;
  end if;
  update collector.runs set last_beat_at = now(), phase = p_phase where run_id = p_run_id;
  return true;
end $$;

create function collector.finish_run(p_run_id text, p_status text, p_pages_ok int, p_calls int) returns boolean
language plpgsql security definer set search_path = '' as $$
begin
  update collector.run_lock set lease_until = '-infinity' where holder = p_run_id and lease_until > now();
  if not found then
    return false;
  end if;
  update collector.runs set status = p_status, pages_ok = p_pages_ok, calls = p_calls, finished_at = now()
    where run_id = p_run_id;
  return true;
end $$;

-- Public side: only these columns exist, so nothing else can leak through them.
create table public.board_rows (
  pool_address text primary key,
  pool_name text,
  dex_id text,
  rank_at_entry int,
  t0 timestamptz,
  age_at_t0_s bigint,
  w numeric,
  group_label text,
  control_count int,
  l0_usd numeric,
  chk_1h_state text, chk_1h_l_usd numeric,
  chk_6h_state text, chk_6h_l_usd numeric,
  chk_24h_state text, chk_24h_l_usd numeric,
  chk_48h_state text, chk_48h_l_usd numeric,
  chk_72h_state text, chk_72h_l_usd numeric,
  collector_last_run_at timestamptz,
  collector_last_status text
);

-- The overall answer. The row is written only by the scoring run, and the public
-- cannot see it before reveal_at, which can never be earlier than 15 Dec 01:15.
create table public.result_rows (
  id smallint primary key default 1 check (id = 1),
  label text not null,
  trending_share numeric,
  control_share numeric,
  difference numeric,
  ci_low numeric,
  ci_high numeric,
  matched_sets int,
  snapshot_sha256 text not null check (snapshot_sha256 ~ '^[0-9a-f]{64}$'),
  scored_at timestamptz not null check (scored_at >= timestamptz '2026-12-15 01:15:00+00'),
  reveal_at timestamptz not null default '2026-12-15 01:15:00+00'
    check (reveal_at >= timestamptz '2026-12-15 01:15:00+00')
);

alter table public.board_rows enable row level security;
alter table public.result_rows enable row level security;
create policy board_read on public.board_rows for select to anon, authenticated using (true);
create policy result_after_reveal on public.result_rows for select to anon, authenticated
  using (now() >= reveal_at);

create view public.board_v with (security_invoker = true) as select * from public.board_rows;
create view public.result_v with (security_invoker = true) as select * from public.result_rows;

-- Written once by the scoring run. A correction needs a new, visible migration.
create trigger result_once before update or delete on public.result_rows
  for each row execute function collector.refuse_change();
create trigger result_no_truncate before truncate on public.result_rows
  for each statement execute function collector.refuse_change();
alter table public.result_rows enable always trigger result_once;
alter table public.result_rows enable always trigger result_no_truncate;

revoke all on public.board_rows, public.result_rows, public.board_v, public.result_v
  from public, anon, authenticated, service_role;
grant select on public.board_rows, public.result_rows, public.board_v, public.result_v
  to anon, authenticated;

create function collector.refresh_board() returns void
language sql security definer set search_path = '' as $$
  with last_run as (
    select finished_at, status from collector.runs
    where finished_at is not null and kind = 'scheduled' order by finished_at desc limit 1
  ),
  chk as (
    select event_id, pool, offset_h,
      case state when 'read' then 'read' when 'missed' then 'missed (request failed)' else 'not yet due' end as shown,
      case when state = 'read' then l end as l_shown
    from collector.checks where subject_kind = 'treated'
  )
  insert into public.board_rows
  select
    e.pool, e.pool_name, e.dex_id, e.rank, e.t0,
    extract(epoch from (e.t0 - e.pool_created_at))::bigint,
    e.w,
    case when e.grp = 'main' and e.w >= 0.8 then 'Main group' else 'Outside main group' end,
    (select count(*)::int from collector.controls c where c.event_id = e.event_id and c.list = 'primary'),
    e.l0,
    coalesce(h1.shown, 'not yet due'), h1.l_shown,
    coalesce(h6.shown, 'not yet due'), h6.l_shown,
    coalesce(h24.shown, 'not yet due'), h24.l_shown,
    coalesce(h48.shown, 'not yet due'), h48.l_shown,
    coalesce(h72.shown, 'not yet due'), h72.l_shown,
    (select finished_at from last_run),
    (select status from last_run)
  from (select * from collector.events where kind = 'scheduled') e
  left join chk h1 on h1.event_id = e.event_id and h1.pool = e.pool and h1.offset_h = 1
  left join chk h6 on h6.event_id = e.event_id and h6.pool = e.pool and h6.offset_h = 6
  left join chk h24 on h24.event_id = e.event_id and h24.pool = e.pool and h24.offset_h = 24
  left join chk h48 on h48.event_id = e.event_id and h48.pool = e.pool and h48.offset_h = 48
  left join chk h72 on h72.event_id = e.event_id and h72.pool = e.pool and h72.offset_h = 72
  on conflict (pool_address) do update set
    control_count = excluded.control_count,
    chk_1h_state = excluded.chk_1h_state, chk_1h_l_usd = excluded.chk_1h_l_usd,
    chk_6h_state = excluded.chk_6h_state, chk_6h_l_usd = excluded.chk_6h_l_usd,
    chk_24h_state = excluded.chk_24h_state, chk_24h_l_usd = excluded.chk_24h_l_usd,
    chk_48h_state = excluded.chk_48h_state, chk_48h_l_usd = excluded.chk_48h_l_usd,
    chk_72h_state = excluded.chk_72h_state, chk_72h_l_usd = excluded.chk_72h_l_usd,
    collector_last_run_at = excluded.collector_last_run_at,
    collector_last_status = excluded.collector_last_status;
$$;

do $$
declare
  t record;
begin
  for t in select tablename from pg_tables where schemaname = 'collector' loop
    execute format('alter table collector.%I enable row level security', t.tablename);
    execute format('create policy writer on collector.%I to collector_writer using (true) with check (true)', t.tablename);
  end loop;
end $$;

revoke all on all tables in schema collector from public, anon, authenticated, service_role;
revoke all on all functions in schema collector from public, anon, authenticated, service_role;

-- The writer: no delete or truncate anywhere, and no hand on arming, the lock,
-- the call counter or the public tables (those go through the functions above).
grant usage on schema collector to collector_writer;
grant select on all tables in schema collector to collector_writer;
grant insert on collector.raw_responses, collector.api_calls, collector.alerts, collector.key_usage,
  collector.sweep_pages, collector.list_entries, collector.first_seen, collector.events,
  collector.control_pools, collector.controls, collector.checks to collector_writer;
grant update (state, reason, decided_run_id) on collector.first_seen to collector_writer;
grant update (state, run_id, taken_at, l, t, l_status, t_status, late, attempts) on collector.checks to collector_writer;
grant update (selection_status, selection_run_id, selection_reason, candidates_sha256, selection_record)
  on collector.events to collector_writer;
grant update (censored_run_id) on collector.controls to collector_writer;
grant update (s_run_id, s_at) on collector.arming to collector_writer;
grant execute on function collector.reserve_call(boolean), collector.take_restart(text),
  collector.begin_run(text, boolean), collector.beat(text, text),
  collector.finish_run(text, text, int, int), collector.refresh_board() to collector_writer;

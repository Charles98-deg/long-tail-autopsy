-- Rolling rules v1 (docs/METHODOLOGY_AMENDMENT_2026-12-12_ROLLING.md, items 7 and 9).
-- Written 12 Dec 2026, before window 2 opens and with no outcome viewed. Both
-- tables start empty and are written only by scripts/rolling_publish.py, which
-- refuses to run before 15 Dec 2026 01:15 UTC. Rows are never changed.

create table public.coin_results (
  event_id text not null,
  pool text not null,
  study_window smallint not null check (study_window in (1, 2)),
  role text not null check (role in ('trending', 'lookalike')),
  t0 timestamptz not null,
  grp text not null,
  l0 numeric,
  l_1h numeric, l_6h numeric, l_24h numeric, l_48h numeric, l_72h numeric,
  status text not null check (status in
    ('collapse', 'migration', 'drop_unclear', 'no_drop', 'censored', 'not_enough_data')),
  status_words text not null,
  status_at_h smallint check (status_at_h in (1, 6, 24, 48, 72)),
  published_at timestamptz not null default now(),
  primary key (event_id, pool)
);

create table public.scoreboard_rows (
  day date primary key check (day >= date '2026-12-15'),
  written_at timestamptz not null default now(),
  finished_sets int not null,
  comparable_sets int not null,
  trending_share numeric,
  control_share numeric,
  difference numeric,
  ci_low numeric,
  ci_high numeric,
  trending_unknown_share numeric,
  control_unknown_share numeric,
  data_quality_limited boolean not null,
  label text not null check (label in ('too_early', 'early_read', 'answer', 'no_difference_shown')),
  next_check_sets int,
  answer text check (answer in ('more_often', 'less_often')),
  answer_check smallint,
  checks jsonb not null
);

alter table public.coin_results enable row level security;
alter table public.scoreboard_rows enable row level security;
-- Window-1 coin results stay hidden until the window-1 result row is public
-- (rolling item 3; 7 Dec item 6), even if a row were written early.
create policy coin_read on public.coin_results for select to anon, authenticated
  using (study_window = 2 or exists (select 1 from public.result_rows r where r.reveal_at <= now()));
create policy scoreboard_read on public.scoreboard_rows for select to anon, authenticated using (true);

create view public.coin_results_v with (security_invoker = true) as select * from public.coin_results;
create view public.scoreboard_v with (security_invoker = true) as select * from public.scoreboard_rows;

create trigger coin_results_once before update or delete on public.coin_results
  for each row execute function collector.refuse_change();
create trigger coin_results_no_truncate before truncate on public.coin_results
  for each statement execute function collector.refuse_change();
create trigger scoreboard_once before update or delete on public.scoreboard_rows
  for each row execute function collector.refuse_change();
create trigger scoreboard_no_truncate before truncate on public.scoreboard_rows
  for each statement execute function collector.refuse_change();
alter table public.coin_results enable always trigger coin_results_once;
alter table public.coin_results enable always trigger coin_results_no_truncate;
alter table public.scoreboard_rows enable always trigger scoreboard_once;
alter table public.scoreboard_rows enable always trigger scoreboard_no_truncate;

revoke all on public.coin_results, public.scoreboard_rows, public.coin_results_v, public.scoreboard_v
  from public, anon, authenticated, service_role;
grant select on public.coin_results, public.scoreboard_rows, public.coin_results_v, public.scoreboard_v
  to anon, authenticated;

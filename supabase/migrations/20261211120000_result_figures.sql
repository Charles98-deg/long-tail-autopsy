-- Result figures the method requires beside the primary answer (amendment items
-- 5, 23, 24 and 28; L116). Written 11 Dec 2026, before the scoring run and with
-- no outcome viewed: result_rows is empty and stays empty until the run.
-- Adds columns only. The once-only triggers and the reveal rule are unchanged.

alter table public.result_rows
  add column claim text check (claim in ('exploratory', 'up', 'down', 'not_distinguishable')),
  add column sets_left_out int,
  add column trending_pools int,
  add column control_pools int,
  add column trending_unknown_share numeric,
  add column control_unknown_share numeric,
  add column data_quality_limited boolean,
  add column pool_drop_trending_share numeric,
  add column pool_drop_control_share numeric,
  add column pool_drop_difference numeric,
  add column pool_drop_ci_low numeric,
  add column pool_drop_ci_high numeric,
  add column migration_share_trending numeric,
  add column migration_share_control numeric,
  add column details jsonb;

-- A view made with "select *" keeps its old column list, so make it again.
drop view public.result_v;
create view public.result_v with (security_invoker = true) as select * from public.result_rows;
revoke all on public.result_v from public, anon, authenticated, service_role;
grant select on public.result_v to anon, authenticated;

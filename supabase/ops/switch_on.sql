-- Switch the watcher on. Run once on the hosted project, after the password is in
-- the vault under the name 'collector_secret' (scripts/collector_admin.py does
-- both). Not a migration, so a local reset can never call the live function.
-- OFF: supabase/ops/switch_off.sql
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

update collector.arming set armed_at = now() where id = 1 and armed_at is null;

select cron.schedule('collector-tick', '*/15 * * * *', $job$
  select net.http_post(
    url := 'https://obxkozvwllerfnvrgngh.supabase.co/functions/v1/collector',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-collector-secret',
      (select decrypted_secret from vault.decrypted_secrets where name = 'collector_secret')),
    body := '{}'::jsonb,
    timeout_milliseconds := 150000)
$job$);

-- Amendment item 2 stopped runs on 15 Dec; window 2 (docs/WINDOW_2.md) moves the stop to
-- 31 Dec 01:10 UTC, before the CoinGecko key ends. Window 1 data is frozen at 15 Dec 01:00 in code.
select cron.schedule('collector-stop', '10 1 31 12 *', $job$ select cron.unschedule('collector-tick') $job$);

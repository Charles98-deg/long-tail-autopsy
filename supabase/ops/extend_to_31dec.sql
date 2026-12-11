-- Keep the watcher running until 31 Dec 2026 for window 2 (docs/WINDOW_2.md).
-- Run once in the Supabase SQL editor, AFTER the new collector function is deployed.
-- Safe to run before or after the old 15 Dec stop fired: it (re)schedules both jobs.
-- Window 2 entries close 27 Dec 23:59:59 UTC; their last 72-hour check falls due by
-- 30 Dec 23:59:59 and may be retried for 60 minutes, so the watcher stops 31 Dec 01:10 UTC,
-- before the CoinGecko hackathon key ends on 31 Dec.
-- OFF at any time: supabase/ops/switch_off.sql
select cron.unschedule(jobid) from cron.job where jobname in ('collector-stop', 'collector-tick');

select cron.schedule('collector-tick', '*/15 * * * *', $job$
  select net.http_post(
    url := 'https://obxkozvwllerfnvrgngh.supabase.co/functions/v1/collector',
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-collector-secret',
      (select decrypted_secret from vault.decrypted_secrets where name = 'collector_secret')),
    body := '{}'::jsonb,
    timeout_milliseconds := 150000)
$job$);

select cron.schedule('collector-stop', '10 1 31 12 *', $job$ select cron.unschedule('collector-tick') $job$);

-- Check: two rows, collector-tick every 15 minutes and collector-stop on 31 Dec 01:10.
select jobname, schedule from cron.job where jobname in ('collector-stop', 'collector-tick') order by jobname;

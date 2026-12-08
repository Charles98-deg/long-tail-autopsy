# Status (full control mode)

Updated: 2026-12-08 19:28 UTC. Decisions: `docs/DECISIONS.md`.

**Switch the watcher OFF (one line, in the Supabase SQL editor):**

```sql
select cron.unschedule('collector-tick');
```

It stops by itself on 15 Dec 01:10 UTC.

| Item | State |
|---|---|
| A. Collector | HTTP 200 reached 19:02. Number bug fixed. Timer ON since 19:27. S: waiting for first scheduled run |
| B. Health check + GitHub Action | next |
| C. Website | not started |
| D. Architecture doc | not started |
| E. Share doc | not started |
| Freeze | `analysis-freeze` (c1b5109) on GitHub |

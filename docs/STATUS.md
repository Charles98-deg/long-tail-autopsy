# Status: STOPPED at the usage limit, 8 Dec 2026 about 19:50 UTC

**The collector keeps running by itself.** Switch it OFF (one line, Supabase SQL editor):

```sql
select cron.unschedule('collector-tick');
```

It stops by itself on 15 Dec 01:10 UTC. S = 2026-12-08T19:30:01Z. Decisions: `docs/DECISIONS.md`.

## Done
- A. Collector live on the 15-min timer; 19:30 and 19:45 runs OK.
- B. `scripts/smoke.sh` and the hourly `smoke` GitHub Action.
- C. Website merged and published with GitHub Pages: https://charles98-deg.github.io/long-tail-autopsy/ (tested on made-up data: 145 tests, axe 0 violations, screenshots in `docs/screens/`).

## Left
1. Site: no code or security review yet; not checked on a real phone.
2. D. `docs/ARCHITECTURE.md`: helper stopped; partial work may be in `.claude/worktrees/agent-a5e1be7db6dd90515/`. Then link it in the README (your staged README/CLAUDE.md edits are still uncommitted).
3. E. `docs/SHARE.md`: not written.
4. Proof still owed: 4 scheduled runs in a row, 3 coins with GeckoTerminal links.
5. **Before 15 Dec:** the result view lacks figures the method requires beside the headline (unknown share per arm and the over-15% label, item 24; pool-drop outcome and migration share; pool count per arm). Needs a second migration with the scoring script, due 12 Dec 23:59.

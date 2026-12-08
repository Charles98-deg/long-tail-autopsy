# Decisions made under full control mode (from 8 Dec 2026 18:59 UTC)

Review these after. Each line: what, then why.

1. **New passwords, set by script** (`scripts/collector_admin.py`), kept in `~/.collector_secret` (0600). Why: three hand-typed attempts failed. The old file there held a password no longer in use, so it was replaced.
2. **The database password is sent as its SCRAM fingerprint, never as text.** Why: SQL text can end up in server logs.
3. **Key check before commits matches the CoinGecko key shape (`CG-...`) instead of comparing with `.env`.** Why: you ruled out reading `.env`.
4. **Supabase and bun are run so they cannot load `.env`** (empty folder, `--no-env-file`). Why: same rule.

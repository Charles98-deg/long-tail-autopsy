# Setup checklist (do in order; ~30 minutes)

Never paste the API key into a chat, a commit or an issue.

## 1. Put the key where it belongs (once)
```bash
cp .env.example .env          # .env is gitignored
# open .env in an editor and paste the key after COINGECKO_API_KEY=
set -a; . ./.env; set +a
python3 scripts/check_key.py  # prints plan/limits, never the key
```
Expected: a plan name and per-minute limit. If it says 401, the key or header is wrong; 429 means wait. Tell us the plan line only.

## 2. GitHub repo and secret
```bash
git init && git add -A && git status   # confirm .env is NOT listed
```
Commit `docs/METHODOLOGY.md` alone first (its own commit), then everything else:
```bash
git add docs/METHODOLOGY.md
git commit -m "Pre-register methodology v0.3 (before any data)"
git add -A && git reset .env 2>/dev/null; git commit -m "Add collector, analysis, tests, Claude Code setup"
git branch -M main
git remote add origin https://github.com/<you>/trending-autopsy.git
git push -u origin main
```
Then GitHub: Settings > Secrets and variables > Actions > New repository secret: `COINGECKO_API_KEY`.
Post the METHODOLOGY commit URL on X, tagging @coingecko_api and @superteam (public timestamp).

## 3. Claude Code tools
```bash
bash scripts/setup_claude_code.sh
```
Then in Claude Code: `/mcp` and sign in to `coingecko`. The project `.mcp.json` already lists all three servers.
Check: `claude mcp list` shows coingecko, coingecko-docs, solana-mcp as connected.

## 4. Kick off the build
Open Claude Code in this folder and paste `docs/KICKOFF_PROMPT.md`.

# Collector: database and function

Local tests only. Nothing here points at the hosted project. Needs Docker.

```bash
export DO_NOT_TRACK=1
bunx supabase@3.5.0 start -x gotrue,realtime,storage-api,imgproxy,mailpit,postgres-meta,studio,edge-runtime,logflare,vector,supavisor
bun test ./tests_ts/                                   # rules, no database
bunx supabase@3.5.0 test db                            # locks (pgTAP)
bunx supabase@3.5.0 db reset && bun test --timeout 30000 ./tests_db/   # one run end to end
bunx supabase@3.5.0 db advisors
# same run test through the function's own driver (after another db reset):
# PG_DRIVER=/path/to/node_modules/postgres/src/index.js bun test --timeout 30000 ./tests_db/
```

If the repository has a `.env` file you do not want the CLI to read, run the CLI
from an empty folder that holds only a link to `supabase/`.

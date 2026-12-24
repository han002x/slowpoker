# Slowpoker

Invite-only, no-limit Texas Hold’em for 2–8 players. Each room has its own starting stack and blinds. Chips are virtual. Verified hands count toward room and all-time standings.

## Run locally with Docker

Start Docker, then run these commands from the repository root with Bun 1.3.

```sh
bun install --frozen-lockfile
bunx supabase@3.8.0 start
bunx supabase@3.8.0 status -o env
```

The Supabase CLI starts PostgreSQL, Auth, Realtime, Studio, and Mailpit in Docker and applies the repository migrations. The checked-in config enables guest sign-ins and email confirmation. [Supabase local development](https://supabase.com/docs/guides/local-development)

Copy `.env.example` to `.env.local` and use the values from the local Supabase status:

| Values from Supabase | Variables in Slowpoker |
| --- | --- |
| `API_URL` | `SUPABASE_URL`, `VITE_SUPABASE_URL` |
| `PUBLISHABLE_KEY` | `SUPABASE_PUBLISHABLE_KEY`, `VITE_SUPABASE_PUBLISHABLE_KEY` |
| `DB_URL` | `DATABASE_URL` |

Run `bun run dev` and open [Slowpoker](http://localhost:5173). Use a second browser profile or private window for another player. Local confirmation and sign-in links appear in [Mailpit](http://127.0.0.1:54324).

Use `bunx supabase@3.8.0 stop` to stop the Docker stack and preserve the database.

## Deploy to Vercel

1. Apply [the initial migration](supabase/migrations/202612240001_initial.sql) to a hosted Supabase project using the SQL Editor or `supabase db push` from a linked CLI.
2. Enable **Anonymous Sign-Ins** and **Email**, keep the Auth rate limits enabled, and disable **Allow public access** in Realtime Settings. Configure SMTP for delivery to players outside the Supabase project team. [Auth rate limits](https://supabase.com/docs/guides/auth/rate-limits) · [Realtime authorization](https://supabase.com/docs/guides/realtime/authorization) · [Supabase SMTP](https://supabase.com/docs/guides/auth/auth-smtp)
3. Import the repository as a Vite project, set the variables from `.env.example`, and deploy in a region near your Supabase database. Use the **Transaction pooler** connection string with `sslmode=require` for `DATABASE_URL`. [Supabase connection modes](https://supabase.com/docs/guides/database/connecting-to-postgres#transaction-pooler)
4. Set the deployment origin as the Supabase Auth Site URL and allow its `/profile` redirect. [vercel.json](vercel.json) configures the frontend build, the Bun API function, and the SPA routes. [Vercel Bun runtime](https://vercel.com/docs/functions/runtimes/bun)

Open the production URL on two devices or browser profiles. Create and join an invitation, play two hands, refresh during play, and check the room leaderboard. You can also run the browser flow against the deployment with `E2E_BASE_URL=https://your-project.vercel.app bun run test:e2e`. That run creates two guest users and a room on the specified deployment.

## Verify

```sh
bun run typecheck
bun test tests/engine.test.ts
bun x playwright install chromium
TEST_DATABASE_URL=postgresql://localhost/slowpoker_test bun run test:integration
TEST_DATABASE_URL=postgresql://localhost/slowpoker_test bun run test:e2e
bun run build
```

To exercise the real Docker services through the browser, start the app and run `E2E_BASE_URL=http://localhost:5173 bun run test:e2e`.

Use a separate, empty PostgreSQL database for integration and fixture-backed browser tests. The fixture installs test Auth and Realtime schemas, then applies the same migration used in production. Browser tests use the Supabase JavaScript client with local test endpoints and real PostgreSQL transactions. Configure the database URL with a role that can create schemas and test roles.

Hands resume from the database after refresh. Expired turns check when available and otherwise fold. While a room is open, clients request a deadline check when the countdown ends. The next authenticated game request advances an expired turn or deals the next hand after showdown.

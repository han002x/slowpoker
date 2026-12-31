# Slowpoker

Invite-only, no-limit Texas Hold’em for 2–9 players. Each room has its own starting stack and blinds. Chips are virtual. Verified hands count toward room and all-time standings, and completed tournament games compute weighted tournament ratings.

Open Slowpoker to get an eight-character public player ID. A browser cookie restores your player across visits. Revisit rooms from **My tables** in the lobby and see your scores on **Profile**.

### Save or replace your player ID

1. In the lobby or Profile, choose **Save ID** and then **Create recovery code**. Copy the full code to a private place. Anyone with this code can play as you. You can reuse it until you generate a replacement or the profile expires.
2. In another browser, choose **Replace ID**, paste the full code and confirm. Your profile, remaining tables, game history and all-time scores follow you. The change applies to all tabs in that browser. Other devices stay signed in.
3. To switch back later, save the current profile’s code before replacing it. Each profile keeps its own history.

**Copy** beside the public ID copies only the eight characters. If that’s all you saved, open the original browser while it still has your session and use **Save ID**. A public ID alone cannot recover a profile or bring back expired room history.

Use the palette button in the header or at the table to switch between **Clubhouse** (green and brass, the default) and **After Hours** (navy and cyan). The browser remembers your theme across tabs and visits. Other players keep their own themes.

## Table modes and history

Choose **Fixed blinds** or **Tournament** when creating the room. In a tournament, both blinds double after the selected number of completed hands or minutes. With a two-hand interval, hands 1 and 2 use the starting blinds and hand 3 uses double. Timed levels take effect at the next deal, even if several intervals passed. Each new game starts at level 1. Completed tournament games are ranked by a weighted rating combining finish rank, ITM tiers (top 1 for 2–3 players, top 2 for 4–5, top 3 for 6–9), √N table-size scaling, and Bayesian shrinkage toward 1000.

The table shows stacks, bets, the pot and payouts in **big blinds (BB)**. With blinds of 5/10, a 25-chip bet is 2.5 BB. Use the **BB** button next to the sound control to switch to exact chips. Your browser remembers the setting. BB amounts use the current hand’s big blind and round to two decimal places. The raise slider also shows the exact chip total. Action history always uses chips so earlier hands stay accurate when blinds change.

**Player time per turn** gives each player a fresh shot clock on every turn, from 1 to 600 seconds. When a player runs out of time, the game checks if possible and folds otherwise; subsequent turns still receive a fresh clock.

Leave **Player time per turn** blank for **unlimited** player time. Players never time out on their turns, even if they leave, disconnect, or switch tabs, and a missing player can hold the game until the room expires. In a tournament with minute-based blind levels, unlimited player time also pauses the blind clock after 10 seconds without contact from the acting player and resumes it when that player returns.

**Timebank** is an optional setting when **Player time per turn** is set. By default, each player gets three 20-second extensions per game. Use the Timebank button before the turn expires to spend one extension. Players can use one extension per turn, and unused extensions carry over between hands.

**Player status** appears at each seat and in the Players list in every room. Green means active. Orange means idle after 10 seconds without a check-in from a visible table. Red means offline after 15 seconds without any check-in. Both active and idle players count as online. Watching a hand without clicking keeps you active.

**Room chat** is available before, during and after a game. Open Chat in the room header or the desktop sidebar during play. On mobile, tap the chat icon to open the swipe-dismissible bottom drawer. Players can send text with emoji (up to 400 characters), custom captioned stickers, and GIPHY GIFs. Your turn clock keeps running while you chat. The unread count is local to this browser tab. All seated players, including new arrivals, can see the latest 100 messages. Sending is limited to 30 messages per minute per player, and messages expire with the room. Set `VITE_GIPHY_API_KEY` at Vite build time to enable PG-rated GIPHY search and trending results; without a key, players can still paste GIPHY links.

**Pre-turn actions** let you queue one private decision while another player acts. **Check / Fold** checks if possible and otherwise folds. **Call Any** checks if possible and otherwise calls up to your entire stack. **Raise** queues an opening raise to the amount shown. A bet or raise ahead clears that selection. Use the inline controls on desktop or confirm the amount in the mobile sheet. Tap the selected button again or choose **Undo** before your turn. The server plays your saved decision even if you close the tab. Each choice expires after one action or at the end of the betting round.

**Action history** groups decisions by hand, with the newest hand and most recent actions first. Each entry shows the betting round, player, action, and any timeout. Calls and all-ins show chips added on that action. Raises show the total raised to. Use **Older** to browse earlier decisions in the game and **Latest** to return to live updates.

## Room chat

Open **Chat** at the table before, during or after a game. On mobile, tap the chat icon in the room header to open the bottom drawer. Swipe down on its header, tap outside or use the close button to return to the table. Unsent text stays in the drawer. Type a message, add emojis, or choose **Custom stickers** to combine a face, color and caption. Anyone at the table can resend a recent sticker. The dot on **Chat** signals new messages while the panel is closed.

The latest 100 messages are visible to all room members, including players who join later. They expire with the room. Each player can send up to 30 messages per minute. Text is limited to 400 characters and sticker captions to 20.

**GIF** accepts a GIF page or media link from GIPHY. To enable trending GIFs and search, set `VITE_GIPHY_API_KEY` to a [GIPHY web API key](https://developers.giphy.com/docs/api/) before running Vite or building for deployment. Use `.env.local` for host development or the environment of Docker Compose for containers. This value is public in the browser bundle. Search terms and media requests go directly to GIPHY. Chat stores only the GIF ID.

## Run locally

Start Vite, the Hono API, and PostgreSQL 17 with Docker Compose. Compose applies the database migrations before starting the API.

```sh
docker compose up -d --build --wait
```

Open [Slowpoker](http://localhost:5173). Use a second browser profile or private window for another player. Run the same command to rebuild after source changes. Use `docker compose stop` to stop the stack and preserve its data.

### Develop with Bun on the host

Use Bun 1.3 and start just PostgreSQL in Compose.

```sh
bun install --frozen-lockfile
docker compose up -d --wait db
cp .env.example .env.local
bun run db:migrate
bun run dev
```

To use an existing PostgreSQL server, point `DATABASE_URL` at a new, empty database on that server before running the migrations. The database role applying migrations owns the application tables.

## Deploy to Vercel

1. Provision an empty PostgreSQL database.
2. Import the repository as a Vite project. Set `DATABASE_URL` (and optionally `DATABASE_URL_UNPOOLED` for direct DDL connections) plus a private, randomly generated `CRON_SECRET` in Production. Deploy in a region near the database and use the provider’s TLS connection string. [Vercel configuration](vercel.json)
3. Production builds run `bun run build:vercel`, which compiles the app and then applies pending SQL migrations automatically when `VERCEL_ENV=production` (preferring `DATABASE_URL_UNPOOLED`, falling back to `DATABASE_URL`). Preview deployments skip migrations. To run migrations manually, use `bun run db:migrate`.

Hono serves the same-origin API. Guest sessions and presence are stored in PostgreSQL. An open room polls once a second for membership, new messages and the game version, then fetches the player-specific game view when it changes. Presence expires after 15 seconds without contact.

### Daily cleanup

[Vercel Cron](https://vercel.com/docs/cron-jobs/manage-cron-jobs) calls `GET /api/cron/cleanup` daily at 04:00 UTC. The endpoint requires `Authorization: Bearer <CRON_SECRET>` and rejects requests when the secret is unset. For a self-hosted deployment, configure the same environment variable and schedule an authenticated GET. Run the migrations before deploying the updated API. Existing records start with a full retention period.

- Rooms expire after 7 days without a member visiting, syncing or playing at the table. Listing rooms in the lobby does not refresh them. Expiration removes seats, games and session history, including paused games. Settled hands still count toward all-time scores.
- Profiles expire after 30 days without an authenticated request or session renewal. A profile needed by a remaining room stays until that room expires. Deleting a profile removes its sessions, rate limits and archived scores.

## Verify

Create a disposable database on the local PostgreSQL instance before running the integration and browser tests.

```sh
docker compose exec -T db createdb -U slowpoker slowpoker_test
export TEST_DATABASE_URL=postgresql://slowpoker:slowpoker@127.0.0.1:5432/slowpoker_test
bun run typecheck
bun test tests/engine.test.ts
bun x playwright install chromium
bun run test:integration
bun run test:e2e
bun run build
```

The tests apply the application migrations to the disposable database. Playwright starts Vite and the Hono API against that database. To exercise an already-running app instead, run `E2E_BASE_URL=http://localhost:5173 bun run test:e2e`. That run creates player IDs and rooms on the specified deployment.

Hands resume from the database after refresh. When a turn clock is set, each decision starts a fresh countdown, expired turns check when available and otherwise fold, and clients request a deadline check when the countdown ends. When player time is left blank (unlimited), turns never expire and timed tournament blind levels pause while the acting player is away. The next authenticated game request deals the next hand after showdown.

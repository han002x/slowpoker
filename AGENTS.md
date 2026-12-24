# Slowpoker

- Use Bun and strict TypeScript. Keep the Vite app and Hono API in one repository.
- Poker rules live in `src/game`. Pass time and randomness into the engine. Use deterministic tests and raise-to amounts. Keep deck and hole cards out of browser contracts.
- PostgreSQL is authoritative. Lock the room for seating and start. Lock `game_states` for action IDs, versions, timeout resolution, and result writes. Keep state, history, and results in the same transaction.
- Keep SQL migrations and the Drizzle mapping in sync. Use unnamed statements and keep database work compatible with transaction pooling.
- Room polling exposes safe room data and game versions. Fetch the player-specific game view over HTTP after version changes and reconnects.
- Add shared validation in `src/shared`. Derive statistics from settled hands. Avoid client-side copies of betting rules.
- Run `bun test tests/engine.test.ts` for engine changes, `bun run test:integration` for database and API changes, and `bun run test:e2e` for cross-browser flows. See the README for the disposable test database.

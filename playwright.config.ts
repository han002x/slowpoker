import { defineConfig } from "@playwright/test"

const deployed = process.env.E2E_BASE_URL
export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 45_000,
  expect: { timeout: 12_000 },
  use: { baseURL: deployed ?? "http://127.0.0.1:4173", trace: "retain-on-failure" },
  webServer: deployed ? undefined : {
    command: "bun --env-file=.env.local tests/support/web.ts",
    url: "http://127.0.0.1:4173",
    gracefulShutdown: { signal: "SIGTERM", timeout: 2000 },
  },
})

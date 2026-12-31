import { describe, expect, test } from "bun:test"
import { resolveMigrationDatabaseUrl, shouldRunVercelMigrations } from "../src/db/migrate"

describe("resolveMigrationDatabaseUrl", () => {
  test("prefers DATABASE_URL_UNPOOLED over DATABASE_URL", () => {
    expect(
      resolveMigrationDatabaseUrl({
        DATABASE_URL_UNPOOLED: "postgres://direct.example/db",
        DATABASE_URL: "postgres://pooled.example/db",
      }),
    ).toBe("postgres://direct.example/db")
  })

  test("falls back to DATABASE_URL when DATABASE_URL_UNPOOLED is empty or unset", () => {
    expect(resolveMigrationDatabaseUrl({ DATABASE_URL: "postgres://pooled.example/db" })).toBe(
      "postgres://pooled.example/db",
    )
    expect(
      resolveMigrationDatabaseUrl({
        DATABASE_URL_UNPOOLED: "   ",
        DATABASE_URL: " postgres://pooled.example/db ",
      }),
    ).toBe("postgres://pooled.example/db")
  })

  test("returns undefined when neither database URL is configured", () => {
    expect(resolveMigrationDatabaseUrl({})).toBeUndefined()
    expect(resolveMigrationDatabaseUrl({ DATABASE_URL_UNPOOLED: "", DATABASE_URL: "  " })).toBeUndefined()
  })
})

describe("shouldRunVercelMigrations", () => {
  test("returns true only for Vercel production builds", () => {
    expect(shouldRunVercelMigrations({ VERCEL_ENV: "production" })).toBe(true)
    expect(shouldRunVercelMigrations({ VERCEL_ENV: "preview" })).toBe(false)
    expect(shouldRunVercelMigrations({ VERCEL_ENV: "development" })).toBe(false)
    expect(shouldRunVercelMigrations({})).toBe(false)
  })
})

describe("migrate CLI --vercel mode", () => {
  test("skips migrations and exits 0 on preview builds", () => {
    const result = Bun.spawnSync(["bun", "src/db/migrate.ts", "--vercel"], {
      env: { ...process.env, VERCEL_ENV: "preview", DATABASE_URL: "", DATABASE_URL_UNPOOLED: "" },
    })
    expect(result.exitCode).toBe(0)
    expect(result.stdout.toString()).toContain("Skipping PostgreSQL migrations (VERCEL_ENV=preview).")
  })

  test("fails loudly on production builds without a database URL", () => {
    const result = Bun.spawnSync(["bun", "src/db/migrate.ts", "--vercel"], {
      env: { ...process.env, VERCEL_ENV: "production", DATABASE_URL: "", DATABASE_URL_UNPOOLED: "" },
    })
    expect(result.exitCode).not.toBe(0)
    expect(result.stderr.toString()).toContain("Set DATABASE_URL_UNPOOLED or DATABASE_URL")
  })
})

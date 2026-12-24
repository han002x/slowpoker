import { fileURLToPath } from "node:url"
import { sql } from "drizzle-orm"
import { connectDatabase } from "./client"
import type { Database } from "./client"

export async function migrate(db: Database, options?: { test?: boolean }) {
  const directory = new URL("./migrations/", import.meta.url)
  const filenames = Array.from(new Bun.Glob("*.sql").scanSync(fileURLToPath(directory))).sort()
  if (!filenames.length) throw new Error("No PostgreSQL migrations found.")

  await db.transaction(async (tx) => {
    await tx.execute(sql`select pg_advisory_xact_lock(823649)`)
    if (options?.test) {
      const { rows: [database] } = await tx.execute<{ fixture: string | null; existing: string | null }>(
        sql`select to_regnamespace('slowpoker_test') as fixture, to_regclass('public.profiles') as existing`,
      )
      if (!database.fixture && database.existing) {
        throw new Error("TEST_DATABASE_URL points to an existing application database.")
      }
      await tx.execute(sql`create schema if not exists slowpoker_test`)
    }

    await tx.execute(sql`create schema if not exists slowpoker`)
    await tx.execute(sql`
      create table if not exists slowpoker.migrations (filename text primary key)
    `)
    const { rows } = await tx.execute<{ filename: string }>(sql`select filename from slowpoker.migrations`)
    const applied = new Set(rows.map(({ filename }) => filename))

    for (const filename of filenames) {
      if (applied.has(filename)) continue
      await tx.execute(sql.raw(await Bun.file(new URL(filename, directory)).text()))
      await tx.execute(sql`insert into slowpoker.migrations (filename) values (${filename})`)
    }
  })
}

if (import.meta.main) {
  const url = process.env.DATABASE_URL
  if (!url) throw new Error("Set DATABASE_URL to the PostgreSQL database to migrate.")
  const { db, pool } = connectDatabase(url)
  try {
    await migrate(db)
    console.log("PostgreSQL migrations are up to date.")
  } finally {
    await pool.end()
  }
}

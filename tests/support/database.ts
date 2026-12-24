import { sql } from "drizzle-orm"
import { connectDatabase } from "../../src/db/client"

export async function testDatabase() {
  const url = process.env.TEST_DATABASE_URL
  if (!url) throw new Error("Set TEST_DATABASE_URL to a disposable PostgreSQL database.")
  const { db, pool } = connectDatabase(url, 3)
  try {
    await db.transaction(async (tx) => {
      await tx.execute(sql`select pg_advisory_xact_lock(823649)`)
      const { rows: [installed] } = await tx.execute<{ fixture: string | null; existing: string | null }>(
        sql`select to_regnamespace('slowpoker_test') as fixture, to_regclass('public.profiles') as existing`,
      )
      if (installed.fixture) return
      if (installed.existing) throw new Error("TEST_DATABASE_URL points to an existing application database.")
      await tx.execute(sql.raw(await Bun.file(new URL("./supabase-fixture.sql", import.meta.url)).text()))
      await tx.execute(sql.raw(await Bun.file(new URL("../../supabase/migrations/202612240001_initial.sql", import.meta.url)).text()))
    })
    return { db, pool }
  } catch (error) {
    await pool.end()
    throw error
  }
}

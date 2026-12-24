import { connectDatabase } from "../../src/db/client"
import { migrate } from "../../src/db/migrate"

export async function testDatabase() {
  const url = process.env.TEST_DATABASE_URL
  if (!url) throw new Error("Set TEST_DATABASE_URL to a disposable PostgreSQL database.")
  const { db, pool } = connectDatabase(url, 3)
  try {
    await migrate(db, { test: true })
    return { db, pool }
  } catch (error) {
    await pool.end()
    throw error
  }
}

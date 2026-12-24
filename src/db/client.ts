import { drizzle } from "drizzle-orm/node-postgres"
import { Pool } from "pg"

export function connectDatabase(url: string, max = 1) {
  // node-postgres queues queries per connection. Drizzle uses unnamed statements here.
  const pool = new Pool({ connectionString: url, max, idleTimeoutMillis: 20_000, connectionTimeoutMillis: 10_000 })
  pool.on("error", (error) => console.error("Idle database connection closed", error.name))
  return { db: drizzle(pool), pool }
}

export type Database = ReturnType<typeof connectDatabase>["db"]
export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0]

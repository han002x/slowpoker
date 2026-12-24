import type { Context } from "hono"
import { HTTPException } from "hono/http-exception"
import type { ZodType } from "zod"
import type { Database } from "../db/client"

export type VerifyToken = (token: string) => Promise<string | null>
export type ApiEnvironment = { Variables: { playerId: string } }

export function fail(status: 400 | 401 | 403 | 404 | 409 | 429 | 503, message: string): never {
  throw new HTTPException(status, { message })
}

export function validate<T>(schema: ZodType<T>, input: unknown): T {
  const result = schema.safeParse(input)
  if (!result.success) fail(400, result.error.issues[0]?.message ?? "Invalid request")
  return result.data
}

export async function body<T>(context: Context, schema: ZodType<T>) {
  return validate(schema, await context.req.json().catch(() => null))
}

export interface Dependencies {
  db: Database
  verifyToken: VerifyToken
  now?: () => number
}

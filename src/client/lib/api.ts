import { requireSupabase } from "./supabase"

export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message)
  }
}

export async function api<T>(
  path: string,
  request?: { method: "POST" | "PATCH"; body?: unknown },
  accessToken?: string,
): Promise<T> {
  const token = accessToken ?? (await requireSupabase().auth.getSession()).data.session?.access_token
  if (!token) throw new ApiError("Sign in to continue.", 401)
  const response = await fetch(`/api${path}`, {
    method: request?.method ?? "GET",
    headers: {
      Authorization: `Bearer ${token}`,
      ...(request?.body === undefined ? {} : { "Content-Type": "application/json" }),
    },
    body: request?.body === undefined ? undefined : JSON.stringify(request.body),
  })
  const payload = await response.json()
  if (!response.ok) throw new ApiError(payload.error ?? "Request failed.", response.status)
  return payload as T
}

export const chips = new Intl.NumberFormat()
export const formatError = (error: unknown) => error instanceof Error ? error.message : "Something went wrong."

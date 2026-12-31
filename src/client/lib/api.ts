export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message)
  }
}

export async function api<T>(
  path: string,
  request?: { method?: "POST" | "PATCH" | "PUT"; body?: unknown; signal?: AbortSignal },
): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method: request?.method ?? "GET",
    headers: request?.body === undefined ? undefined : { "Content-Type": "application/json" },
    body: request?.body === undefined ? undefined : JSON.stringify(request.body),
    signal: request?.signal,
  })
  const payload = await response.json()
  if (!response.ok) throw new ApiError(payload.error ?? "Request failed.", response.status)
  return payload as T
}

export const chips = new Intl.NumberFormat()
export const formatError = (error: unknown) => error instanceof Error ? error.message : "Something went wrong."

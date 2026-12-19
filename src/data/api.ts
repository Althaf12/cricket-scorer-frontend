import { refresh } from '../auth/auth'

const BASE = import.meta.env.VITE_API_BASE

/** The server answered, but not with what we wanted. Failing to reach it throws a TypeError instead. */
export class ApiError extends Error {
  readonly status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export const SESSION_ENDED = 'session-ended'

export async function api<T>(method: string, path: string, body?: unknown, headers?: Record<string, string>): Promise<T> {
  const send = () =>
    fetch(BASE + path, {
      method,
      credentials: 'include',
      headers: { ...(body !== undefined && { 'Content-Type': 'application/json' }), ...headers },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  let res = await send()
  if (res.status === 401 && (await refresh())) res = await send()
  if (res.status === 401) window.dispatchEvent(new Event(SESSION_ENDED))
  const text = await res.text()
  if (!res.ok) throw new ApiError(res.status, messageIn(text) ?? `The server answered ${res.status}`)
  return (text ? JSON.parse(text) : undefined) as T
}

function messageIn(text: string): string | undefined {
  try {
    return JSON.parse(text).message
  } catch {
    return undefined
  }
}

export const liveStreamUrl = (token: string) => `${BASE}/api/public/matches/${encodeURIComponent(token)}/stream`

/** A failure to reach the server at all, as opposed to an answer from it. */
export const isOffline = (e: unknown) =>
  e instanceof TypeError || (e instanceof ApiError && e.status >= 502 && e.status <= 504)

/** Eternivity single sign-on. Sessions are HttpOnly cookies, so the app only ever sees who the user is. */

const AUTH = import.meta.env.VITE_AUTH_BASE_URL
const PORTAL = import.meta.env.VITE_MAIN_SITE_URL

export interface User {
  userId: string
  username: string
  email: string
}

const call = (path: string, method = 'GET') => fetch(`${AUTH}/api/auth/${path}`, { method, credentials: 'include' })

/** The signed-in user, or null when signed out. Throws when the auth service cannot be reached. */
export async function currentUser(): Promise<User | null> {
  let res = await call('me')
  // The auth service answers 403, not 401, when the access cookie is missing or has expired.
  const refused = () => res.status === 401 || res.status === 403
  if (refused() && (await refresh())) res = await call('me')
  if (refused()) return null
  if (!res.ok) throw new Error(`Auth service answered ${res.status}`)
  const data = await res.json()
  const userId = String(data.userId ?? data.id ?? '')
  return userId ? { userId, username: data.username ?? data.email ?? 'Player', email: data.email ?? '' } : null
}

let refreshing: Promise<boolean> | null = null

/**
 * Gets a new access cookie. Simultaneous callers share one request. Also true when another tab
 * has refreshed in the meantime, which makes this tab's own attempt fail.
 */
export function refresh(): Promise<boolean> {
  refreshing ??= call('refresh', 'POST')
    .then(async (res) => res.ok || (await call('me')).ok)
    .finally(() => (refreshing = null))
  return refreshing
}

export const signIn = () => {
  location.href = `${PORTAL}/login?redirect_uri=${encodeURIComponent(location.href)}`
}

export async function signOut(): Promise<void> {
  await call('logout', 'POST')
}

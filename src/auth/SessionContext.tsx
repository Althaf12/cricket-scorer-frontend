import { useQueryClient } from '@tanstack/react-query'
import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { api, SESSION_ENDED } from '../data/api'
import { localRepository } from '../data/localRepository'
import { remoteRepository } from '../data/remoteRepository'
import type { Repository } from '../data/repository'
import { currentUser, signOut, type User } from './auth'

interface Session {
  /** Null for guests. */
  user: User | null
  repository: Repository
  /** The sign-in ran out while using the app. */
  ended: boolean
  leave(): Promise<void>
}

const Context = createContext<Session | null>(null)

/** Remembers who was signed in, so that a scorer who reopens the app without signal is not turned into a guest. */
const REMEMBERED = 'cricket-user'

function remembered(): User | null {
  try {
    return JSON.parse(localStorage.getItem(REMEMBERED) ?? 'null')
  } catch {
    return null
  }
}

export function SessionProvider({ children, loading }: { children: ReactNode; loading: ReactNode }) {
  const [user, setUser] = useState<User | null>()
  const [ended, setEnded] = useState(false)
  const queryClient = useQueryClient()

  useEffect(() => {
    let current = true
    currentUser()
      .then((found) => {
        if (found) {
          localStorage.setItem(REMEMBERED, JSON.stringify(found))
          // Only keeps the visit record up to date, so nothing waits for it.
          if (found.email) api('POST', '/api/user', { email: found.email }).catch(() => {})
        } else localStorage.removeItem(REMEMBERED)
        return found
      })
      .catch(remembered)
      .then((found) => current && setUser(found))
    const onEnded = () => setEnded(true)
    addEventListener(SESSION_ENDED, onEnded)
    return () => {
      current = false
      removeEventListener(SESSION_ENDED, onEnded)
    }
  }, [])

  const leave = useCallback(async () => {
    await signOut()
    localStorage.removeItem(REMEMBERED)
    queryClient.clear()
    setEnded(false)
    setUser(null)
  }, [queryClient])

  const session = useMemo(
    () => ({ user: user ?? null, repository: user ? remoteRepository : localRepository, ended, leave }),
    [user, ended, leave],
  )
  return user === undefined ? loading : <Context value={session}>{children}</Context>
}

export function useSession(): Session {
  const session = use(Context)
  if (!session) throw new Error('useSession needs a SessionProvider')
  return session
}

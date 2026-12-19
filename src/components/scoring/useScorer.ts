import { useQueryClient } from '@tanstack/react-query'
import { useEffect, useState, useSyncExternalStore } from 'react'
import { useSession } from '../../auth/SessionContext'
import { GuestScorer, SignedInScorer, type Scorer } from '../../data/scorer'

/** The scorer for this match, for as long as the page is open. Other pages refresh when it closes. */
export function useScorer(matchId: string): Scorer {
  const { user } = useSession()
  const queryClient = useQueryClient()
  const [scorer, setScorer] = useState<Scorer>(() => new GuestScorer(matchId))

  useEffect(() => {
    const current = user ? new SignedInScorer(matchId, user.userId) : new GuestScorer(matchId)
    // A scorer holds timers and a place in the queue, so it has to be made and closed here, not while rendering.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setScorer(current)
    void current.open()
    return () => {
      current.close()
      void queryClient.invalidateQueries()
    }
  }, [matchId, user, queryClient])

  // Re-renders the page on every change.
  useSyncExternalStore(scorer.subscribe, scorer.snapshot)
  return scorer
}

/** Keeps the screen on while a match is being scored, where the browser allows it. */
export function useWakeLock(active: boolean) {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return
    let lock: WakeLockSentinel | null = null
    let stopped = false
    const request = async () => {
      if (document.visibilityState !== 'visible') return
      try {
        lock = await navigator.wakeLock.request('screen')
        if (stopped) void lock.release()
      } catch {
        // Low battery or not permitted: the screen simply times out as usual.
      }
    }
    void request()
    document.addEventListener('visibilitychange', request)
    return () => {
      stopped = true
      document.removeEventListener('visibilitychange', request)
      void lock?.release()
    }
  }, [active])
}

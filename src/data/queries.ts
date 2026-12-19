import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useSession } from '../auth/SessionContext'
import { api } from './api'
import { unsentMatches } from './scorer'
import type { Repository } from './repository'

/** Keys start with the owner, so one person's data is never shown to the next. */
function useKey() {
  const { user } = useSession()
  return (...parts: string[]) => [user?.userId ?? 'guest', ...parts]
}

function useList<T>(kind: string, list: (repository: Repository) => Promise<T[]>) {
  const { repository } = useSession()
  const key = useKey()
  return useQuery({ queryKey: key(kind), queryFn: () => list(repository) })
}
export const usePlayers = () => useList('players', (r) => r.players.list())
export const useTeams = () => useList('teams', (r) => r.teams.list())
export const useTournaments = () => useList('tournaments', (r) => r.tournaments.list())
export const useMatches = () => useList('matches', (r) => r.matches.list())

export function useMatch(id: string) {
  const { repository } = useSession()
  const key = useKey()
  return useQuery({
    queryKey: key('match', id),
    queryFn: () => repository.matches.get(id),
    // Follows along when another device is scoring.
    refetchInterval: (q) => (q.state.data?.match.status === 'ONGOING' ? 15_000 : false),
  })
}

export function usePlayerStats(id: string) {
  const { repository } = useSession()
  const key = useKey()
  return useQuery({ queryKey: key('stats', id), queryFn: () => repository.players.stats(id) })
}

export function useStandings(id: string) {
  const { repository } = useSession()
  const key = useKey()
  return useQuery({ queryKey: key('standings', id), queryFn: () => repository.tournaments.standings(id) })
}

export function useUnsentMatches() {
  const { user } = useSession()
  return useQuery({ queryKey: ['unsent', user?.userId], queryFn: () => unsentMatches(user!.userId), enabled: !!user })
}

/** Runs a change against the repository, then refreshes everything of this owner's. */
export function useChange<Args, Result>(run: (repository: Repository, args: Args) => Promise<Result>) {
  const { repository } = useSession()
  const queryClient = useQueryClient()
  const key = useKey()
  return useMutation({
    mutationFn: (args: Args) => run(repository, args),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: key() }),
  })
}

export function useRefreshAll() {
  const queryClient = useQueryClient()
  return () => queryClient.invalidateQueries()
}

export function usePublicLink(matchId: string, enabled: boolean) {
  const path = `/api/v1/matches/${matchId}/public-link`
  const queryClient = useQueryClient()
  const key = useKey()('link', matchId)
  const query = useQuery({ queryKey: key, queryFn: () => api<{ token: string | null }>('GET', path), enabled })
  const change = useMutation({
    mutationFn: async (action: 'share' | 'replace' | 'stop') => {
      if (action === 'stop') {
        await api('DELETE', path)
        return { token: null }
      }
      return api<{ token: string }>('POST', `${path}?fresh=${action === 'replace'}`)
    },
    onSuccess: (link) => queryClient.setQueryData(key, link),
  })
  return { token: query.data?.token ?? null, loading: query.isPending, error: query.error ?? change.error, change }
}

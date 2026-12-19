import { api } from './api'
import type { Crud, Repository } from './repository'

const crud = <T, Input>(kind: string): Crud<T, Input> => ({
  list: () => api('GET', `/api/v1/${kind}`),
  get: (id) => api('GET', `/api/v1/${kind}/${id}`),
  create: (input) => api('POST', `/api/v1/${kind}`, input),
  update: (id, input) => api('PUT', `/api/v1/${kind}/${id}`, input),
  remove: (id) => api('DELETE', `/api/v1/${kind}/${id}`),
})

export const remoteRepository: Repository = {
  players: { ...crud('players'), stats: (id) => api('GET', `/api/v1/players/${id}/stats`) },
  teams: { ...crud('teams'), setPlayers: (id, players) => api('PUT', `/api/v1/teams/${id}/players`, players) },
  tournaments: {
    ...crud('tournaments'),
    setTeams: (id, teamIds) => api('PUT', `/api/v1/tournaments/${id}/teams`, teamIds),
    standings: (id) => api('GET', `/api/v1/tournaments/${id}/standings`),
  },
  matches: crud('matches'),
}

import type { MatchRequest, MatchView } from '../types/match'
import type { Member, Player, PlayerInput, PlayerStats, Standing, Team, TeamInput, Tournament, TournamentInput } from '../types/roster'

export interface Crud<T, Input> {
  list(): Promise<T[]>
  get(id: string): Promise<T>
  create(input: Input): Promise<T>
  update(id: string, input: Input): Promise<T>
  remove(id: string): Promise<void>
}

/** Where the app keeps its data: on this device for guests, on the server when signed in. */
export interface Repository {
  players: Crud<Player, PlayerInput> & { stats(id: string): Promise<PlayerStats> }
  teams: Crud<Team, TeamInput> & { setPlayers(id: string, players: Member[]): Promise<Team> }
  tournaments: Crud<Tournament, TournamentInput> & {
    setTeams(id: string, teamIds: string[]): Promise<Tournament>
    standings(id: string): Promise<Standing[]>
  }
  /** Lists leave out squads and deliveries when the data comes from the server. */
  matches: Crud<MatchView, MatchRequest>
}

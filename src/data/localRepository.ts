import { careerStats, standingsOf } from '../engine/analytics'
import { localTimestamp } from '../engine/operations'
import type { MatchRequest, MatchView, SquadEntry, TeamView } from '../types/match'
import type { Player, PlayerInput, Team, TeamInput, Tournament, TournamentInput } from '../types/roster'
import { db } from './db'
import type { Repository } from './repository'

/** Keeps a guest's data in IndexedDB, applying the same checks as the server. */

async function found<T>(value: Promise<T | undefined>): Promise<T> {
  const v = await value
  if (!v) throw new Error('This no longer exists on this device')
  return v
}

interface Entity {
  id: string
  createdAt: string
}

/** T is a stored entity made of Input plus whatever `empty` supplies. */
function crud<T extends Entity & Input, Input extends object>(
  store: 'players' | 'teams' | 'tournaments',
  nameOf: (x: Input) => string,
  empty: object,
) {
  const all = async () => (await (await db()).getAll(store)) as unknown as T[]
  const get = async (id: string) => found((await db()).get(store, id) as unknown as Promise<T | undefined>)
  const save = async (value: T): Promise<T> => {
    const key = (x: T) => nameOf(x).trim().toLowerCase()
    if ((await all()).some((x) => x.id !== value.id && key(x) === key(value))) throw new Error('That name is already used')
    await (await db()).put(store, value as never)
    return value
  }
  return {
    get,
    save,
    list: async () => (await all()).sort((a, b) => nameOf(a).localeCompare(nameOf(b))),
    create: (input: Input) => save({ ...empty, ...input, id: crypto.randomUUID(), createdAt: localTimestamp() } as T),
    update: async (id: string, input: Input) => save({ ...(await get(id)), ...input }),
    remove: async (id: string) => (await db()).delete(store, id),
  }
}

const players = crud<Player, PlayerInput>('players', (p) => p.fullName, {})
const teams = crud<Team, TeamInput>('teams', (t) => t.name, { players: [] })
const tournaments = crud<Tournament, TournamentInput>('tournaments', (t) => t.name, { teamIds: [] })

/** A quick match's players: Player 1 to Player N, made up for this match. */
const standIns = (size: number): TeamView['players'] =>
  Array.from({ length: size }, (_, n) => ({
    playerId: crypto.randomUUID(), name: `Player ${n + 1}`, battingOrder: n + 1, captain: false, keeper: false, substitute: false,
  }))

async function side(teamId: string, squad: SquadEntry[], size: number, quick: boolean): Promise<TeamView> {
  const { id, name, shortName, logoUrl } = await teams.get(teamId)
  if (quick) return { id, name, shortName, logoUrl, players: standIns(size) }
  if (squad.length && squad.filter((p) => !p.substitute).length !== size) {
    throw new Error(`Each side needs exactly ${size} players`)
  }
  const known = new Map((await players.list()).map((p) => [p.id, p]))
  return {
    id, name, shortName, logoUrl,
    players: squad.map((entry, n) => {
      const p = known.get(entry.playerId)
      if (!p) throw new Error('A chosen player no longer exists')
      return { ...entry, name: p.displayName || p.fullName, battingOrder: n + 1 }
    }),
  }
}

async function saveMatch(r: MatchRequest, kept: Pick<MatchView['match'], 'id' | 'createdAt' | 'version'>): Promise<MatchView> {
  const { teamAId, teamBId, teamASquad, teamBSquad, ...conditions } = r
  if (teamAId === teamBId) throw new Error('Choose two different teams')
  const picked = [...teamASquad, ...teamBSquad].map((p) => p.playerId)
  if (new Set(picked).size !== picked.length) throw new Error('A player can only be picked once, for one side')
  if (r.quick) {
    if (r.tournamentId) throw new Error('A quick match cannot be part of a tournament')
    if (picked.length) throw new Error('A quick match has no squads: its players are made up for it')
  }
  const view: MatchView = {
    match: {
      ...conditions, ...kept, ...(r.quick && { maxOversPerBowler: null }),
      status: 'PLANNED', resultType: null, winnerTeamId: null, matchResult: null, updatedAt: localTimestamp(),
    },
    teams: [await side(teamAId, teamASquad, r.playersPerTeam, r.quick), await side(teamBId, teamBSquad, r.playersPerTeam, r.quick)],
    innings: [],
  }
  await (await db()).put('matches', view)
  return view
}

/**
 * Shows each team and player by their name as it is now, as the server does, so a rename reaches
 * every match. Someone deleted since keeps the name stored with the match.
 */
async function withCurrentNames(views: MatchView[]): Promise<MatchView[]> {
  if (!views.length) return views
  const [teamList, playerList] = await Promise.all([teams.list(), players.list()])
  const teamNames = new Map(teamList.map((t) => [t.id, t]))
  const playerNames = new Map(playerList.map((p) => [p.id, p.displayName || p.fullName]))
  return views.map((view) => ({
    ...view,
    teams: view.teams.map((side) => {
      const team = teamNames.get(side.id)
      return {
        ...side,
        ...(team && { name: team.name, shortName: team.shortName, logoUrl: team.logoUrl }),
        players: side.players.map((p) => ({ ...p, name: playerNames.get(p.playerId) ?? p.name })),
      }
    }),
  }))
}

const allMatches = async () => withCurrentNames(await (await db()).getAll('matches'))
const getMatch = async (id: string) => (await withCurrentNames([await found((await db()).get('matches', id))]))[0]

export const localRepository: Repository = {
  players: { ...players, stats: async (id) => careerStats(await allMatches(), id) },
  teams: {
    ...teams,
    setPlayers: async (id, members) => teams.save({ ...(await teams.get(id)), players: members }),
  },
  tournaments: {
    ...tournaments,
    setTeams: async (id, teamIds) => tournaments.save({ ...(await tournaments.get(id)), teamIds }),
    standings: async (id) => standingsOf(await tournaments.get(id), await teams.list(), await allMatches()),
  },
  matches: {
    get: getMatch,
    list: async () => (await allMatches()).sort((a, b) => b.match.createdAt.localeCompare(a.match.createdAt)),
    create: (r) => saveMatch(r, { id: crypto.randomUUID(), createdAt: localTimestamp(), version: 0 }),
    update: async (id, r) => {
      const { match } = await getMatch(id)
      if (match.status !== 'PLANNED') throw new Error('A match cannot be changed once play has started')
      if (match.quick !== r.quick) throw new Error('A quick match cannot become a full match, or the other way round')
      return saveMatch(r, { id, createdAt: match.createdAt, version: match.version + 1 })
    },
    remove: async (id) => (await db()).delete('matches', id),
  },
}

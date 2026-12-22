import { engineFor, lastBatterPlaysOn, toBall } from '../engine/operations'
import type { BallInput, MatchRequest, MatchView, SquadEntry } from '../types/match'
import type { Member, PlayerInput, TeamInput, TournamentInput } from '../types/roster'
import { api } from './api'
import { db } from './db'
import { localRepository } from './localRepository'

/** Moves a guest's data into the account they signed in to. */

export interface ImportResult {
  type: 'PLAYER' | 'TEAM' | 'TOURNAMENT' | 'MATCH'
  id: string
  serverId: string | null
  outcome: 'CREATED' | 'EXISTING' | 'FAILED'
  message: string | null
}

/** Same shape as the backend's ImportDto.Request. */
interface ImportRequest {
  players: { id: string; data: PlayerInput }[]
  teams: { id: string; data: TeamInput; players: Member[] }[]
  tournaments: { id: string; data: TournamentInput; teamIds: string[] }[]
  matches: {
    id: string
    data: MatchRequest
    innings: { strikerId: string; nonStrikerId: string; bowlerId: string; lastManStands: boolean; endedEarly: boolean; balls: (BallInput & { expectedVersion: number })[] }[]
    finalStatus: string | null
    /** A quick match's stand-in ids for each side, in batting order. */
    teamAStandIns?: string[]
    teamBStandIns?: string[]
  }[]
}

export async function guestSummary() {
  const d = await db()
  const [players, teams, tournaments, matches] = await Promise.all([d.count('players'), d.count('teams'), d.count('tournaments'), d.count('matches')])
  return { players, teams, tournaments, matches, total: players + teams + tournaments + matches }
}

export async function importGuestData(matchIds: string[]): Promise<ImportResult[]> {
  const { players, teams, tournaments, matches } = localRepository
  const [allPlayers, allTeams, allTournaments, allMatches] = await Promise.all([players.list(), teams.list(), tournaments.list(), matches.list()])
  const known = new Set(allPlayers.map((p) => p.id))
  const teamIds = new Set(allTeams.map((t) => t.id))
  const cupIds = new Set(allTournaments.map((t) => t.id))
  const request: ImportRequest = {
    players: allPlayers.map(({ id, createdAt: _c, ...data }) => ({ id, data })),
    teams: allTeams.map(({ id, createdAt: _c, players: members, ...data }) => ({ id, data, players: members.filter((m) => known.has(m.playerId)) })),
    tournaments: allTournaments.map(({ id, createdAt: _c, teamIds: entered, ...data }) => ({ id, data, teamIds: entered.filter((t) => teamIds.has(t)) })),
    matches: [],
  }
  for (const view of allMatches.filter((m) => matchIds.includes(m.match.id))) {
    restoreDeleted(view, request, known, teamIds)
    request.matches.push(matchItem(view, cupIds))
  }

  const results = await api<ImportResult[]>('POST', '/api/v1/import', request)
  await removeImported(results)
  return results
}

/** A match keeps players and teams that were deleted since. The server needs them to exist. */
function restoreDeleted(view: MatchView, request: ImportRequest, players: Set<string>, teams: Set<string>) {
  for (const team of view.teams) {
    for (const p of team.players.filter((x) => !players.has(x.playerId))) {
      players.add(p.playerId)
      request.players.push({
        id: p.playerId,
        data: {
          fullName: p.name, displayName: null, profileImageUrl: null, battingStyle: null, bowlingStyle: null, primaryRole: null,
          jerseyNumber: null, dateOfBirth: null, notes: null,
        },
      })
    }
    if (teams.has(team.id)) continue
    teams.add(team.id)
    request.teams.push({
      id: team.id,
      data: { name: team.name, shortName: team.shortName, logoUrl: team.logoUrl, description: null, homeGround: null },
      players: [],
    })
  }
}

export function matchItem(view: MatchView, cupIds: Set<string>): ImportRequest['matches'][number] {
  const { match, teams } = view
  const { id, status, resultType, winnerTeamId: _w, matchResult: _m, version: _v, createdAt: _c, updatedAt: _u, ...conditions } = match
  const standIns = (n: number) => teams[n].players.map((p) => p.playerId)
  const squad = (n: number): SquadEntry[] => match.quick ? [] :
    teams[n].players.map(({ playerId, captain, keeper, substitute }) => ({ playerId, captain, keeper, substitute }))
  return {
    id,
    data: {
      ...conditions,
      tournamentId: conditions.tournamentId && cupIds.has(conditions.tournamentId) ? conditions.tournamentId : null,
      teamAId: teams[0].id, teamBId: teams[1].id, teamASquad: squad(0), teamBSquad: squad(1),
    },
    innings: view.innings.map((i) => {
      const opening = i.deliveries[0] ?? i
      return {
        strikerId: opening.strikerId!, nonStrikerId: opening.nonStrikerId!, bowlerId: opening.bowlerId!,
        lastManStands: lastBatterPlaysOn(match, i),
        endedEarly: i.status === 'COMPLETED' && !engineFor(view, i).isComplete,
        balls: i.deliveries.map((d) => ({ ...toBall(d, i.id), expectedVersion: 0 })),
      }
    }),
    // A plain tie follows from the balls; one settled instead of a super over does not.
    ...(match.quick && { teamAStandIns: standIns(0), teamBStandIns: standIns(1) }),
    finalStatus: status === 'ABANDONED' || status === 'NO_RESULT' ? status : resultType === 'TIE' && match.superOverEnabled ? 'TIE' : null,
  }
}

/** Clears what is now in the account. People and teams stay while a match that was left behind needs them. */
async function removeImported(results: ImportResult[]) {
  const d = await db()
  const done = (type: ImportResult['type']) => results.filter((r) => r.type === type && r.outcome !== 'FAILED').map((r) => r.id)
  for (const id of done('MATCH')) await d.delete('matches', id)
  if ((await d.count('matches')) > 0 || results.some((r) => r.outcome === 'FAILED')) return
  for (const id of done('TOURNAMENT')) await d.delete('tournaments', id)
  for (const id of done('TEAM')) await d.delete('teams', id)
  for (const id of done('PLAYER')) await d.delete('players', id)
}

export async function discardGuestData() {
  const d = await db()
  await Promise.all([d.clear('players'), d.clear('teams'), d.clear('tournaments'), d.clear('matches')])
}

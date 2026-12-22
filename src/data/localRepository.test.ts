import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import type { PlayerInput, TeamInput, TournamentInput } from '../types/roster'
import type { MatchRequest } from '../types/match'
import { localRepository as repo } from './localRepository'

const person = (fullName: string, displayName: string | null = null): PlayerInput => ({
  fullName, displayName, profileImageUrl: null, battingStyle: null, bowlingStyle: null,
  primaryRole: null, jerseyNumber: null, dateOfBirth: null, notes: null,
})
const side = (name: string): TeamInput => ({ name, shortName: null, description: null, logoUrl: null, homeGround: null })
const picked = (playerId: string) => ({ playerId, captain: false, keeper: false, substitute: false })

describe('matches kept on this device', () => {
  it('show each player and team by their current name', async () => {
    const a = await repo.teams.create(side('Lions'))
    const b = await repo.teams.create(side('Tigers'))
    const renamed = await repo.players.create(person('Old Name'))
    const gone = await repo.players.create(person('Leaving Player'))
    const other = await repo.players.create(person('Tiger One'))
    const request: MatchRequest = {
      title: null, tournamentId: null, stage: null, matchNumber: null, matchFormat: 'CUSTOM',
      oversPerInnings: 1, playersPerTeam: 2, maxOversPerBowler: null, ballsPerOver: 6,
      freeHitEnabled: true, superOverEnabled: false, lastManStands: false, wideRuns: 1, noBallRuns: 1,
      ballType: null, venue: null, matchDate: null, tossWinnerId: null, tossDecision: null, quick: false,
      teamAId: a.id, teamBId: b.id, teamASquad: [picked(renamed.id), picked(gone.id)],
      teamBSquad: [picked(other.id), { ...picked(other.id), playerId: (await repo.players.create(person('Tiger Two'))).id }],
    }
    const { match } = await repo.matches.create(request)

    await repo.players.update(renamed.id, person('New Name', 'N. Name'))
    await repo.players.remove(gone.id)
    await repo.teams.update(a.id, side('Lions XI'))

    const shown = await repo.matches.get(match.id)
    expect(shown.teams[0].name).toBe('Lions XI')
    expect(shown.teams[0].players.map((p) => p.name)).toEqual(['N. Name', 'Leaving Player'])
    const listed = (await repo.matches.list()).find((m) => m.match.id === match.id)
    expect(listed?.teams[0].players[0].name).toBe('N. Name')
  })
  it('saves a quick match with stand-in players', async () => {
    const a = await repo.teams.create(side('Quick North'))
    const b = await repo.teams.create(side('Quick South'))
    const request: MatchRequest = {
      title: null, tournamentId: null, stage: null, matchNumber: null, matchFormat: 'CUSTOM',
      oversPerInnings: 1, playersPerTeam: 3, maxOversPerBowler: 2, ballsPerOver: 6,
      freeHitEnabled: true, superOverEnabled: false, lastManStands: false, wideRuns: 1, noBallRuns: 1,
      ballType: null, venue: null, matchDate: null, tossWinnerId: a.id, tossDecision: 'BAT', quick: true,
      teamAId: a.id, teamBId: b.id, teamASquad: [], teamBSquad: [],
    }
    const { match, teams } = await repo.matches.create(request)
    expect(match.quick).toBe(true)
    expect(match.maxOversPerBowler).toBeNull()
    expect(teams.map((t) => t.players.map((p) => p.name))).toEqual([['Player 1', 'Player 2', 'Player 3'], ['Player 1', 'Player 2', 'Player 3']])
    const ids = teams.flatMap((t) => t.players.map((p) => p.playerId))
    expect(new Set(ids).size).toBe(6)
    expect((await repo.matches.get(match.id)).teams.flatMap((t) => t.players.map((p) => p.playerId))).toEqual(ids)

    const cup: TournamentInput = {
      name: 'Quick Cup', description: null, logoUrl: null, startDate: null, endDate: null, venue: null, format: null, status: null,
      pointsWin: 2, pointsTie: 1, pointsNoResult: 1, pointsLoss: 0,
    }
    await expect(repo.matches.create({ ...request, tournamentId: (await repo.tournaments.create(cup)).id })).rejects.toThrow('tournament')
    const someone = await repo.players.create(person('Picked Player'))
    await expect(repo.matches.create({ ...request, teamASquad: [picked(someone.id)] })).rejects.toThrow('squads')
  })
})

import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import type { PlayerInput, TeamInput } from '../types/roster'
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
      ballType: null, venue: null, matchDate: null, tossWinnerId: null, tossDecision: null,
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
})

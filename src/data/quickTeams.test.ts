import { describe, expect, it, vi } from 'vitest'
import type { Team, TeamInput } from '../types/roster'
import { quickProblem, sameName, teamFor } from './quickTeams'

const saved = (name: string): Team => ({
  id: name.toLowerCase(), name, shortName: null, description: null, logoUrl: null, homeGround: null, players: [], createdAt: '',
} as Team)

describe('quick match teams', () => {
  it('uses a saved team whose name matches, ignoring case and spaces', async () => {
    const create = vi.fn()
    expect(await teamFor('  royal   lions ', [saved('Royal Lions')], create)).toMatchObject({ id: 'royal lions' })
    expect(create).not.toHaveBeenCalled()
  })

  it('saves a new team once for a new name, with tidy spacing', async () => {
    const create = vi.fn(async (input: TeamInput) => saved(input.name))
    const team = await teamFor(' Street  XI ', [saved('Royal Lions')], create)
    expect(create).toHaveBeenCalledTimes(1)
    expect(create.mock.calls[0][0]).toMatchObject({ name: 'Street XI', shortName: null })
    expect(team.name).toBe('Street XI')
  })

  it('compares names the same way everywhere', () => {
    expect(sameName('Lions ', ' lions')).toBe(true)
    expect(sameName('Lions', 'Lion')).toBe(false)
  })

  it('needs two different team names and sensible numbers', () => {
    expect(quickProblem({ teamA: '', teamB: 'B', overs: 6, players: 6 })).toBe('Name both teams')
    expect(quickProblem({ teamA: 'Lions', teamB: ' lions ', overs: 6, players: 6 })).toBe('Use two different team names')
    expect(quickProblem({ teamA: 'A', teamB: 'B', overs: 0, players: 6 })).toBe('Overs must be between 1 and 50')
    expect(quickProblem({ teamA: 'A', teamB: 'B', overs: 6, players: 12 })).toBe('Players per side must be between 2 and 11')
    expect(quickProblem({ teamA: 'A', teamB: 'B', overs: 6, players: 6 })).toBeNull()
  })
})

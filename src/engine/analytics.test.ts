import { describe, expect, it } from 'vitest'
import type { Tournament } from '../types/roster'
import { careerStats, chase, extrasOf, oversOf, oversText, partnershipsOf, playerOfTheMatch, standingsOf } from './analytics'
import { applyOperation, switchBatters } from './operations'
import { bowled, dots, play, testMatch } from './testMatch'

const four = { batterRuns: 4, boundary: true }

describe('analytics', () => {
  it('writes overs the cricket way', () => {
    expect([0, 5, 6, 23].map((b) => oversText(b))).toEqual(['0', '0.5', '1', '3.5'])
  })

  it('splits extras by kind', () => {
    const v = play(testMatch(), [
      { extraType: 'WIDE', extraRuns: 2 },
      { extraType: 'NO_BALL', extraRuns: 3, secondaryExtraType: 'BYE' },
      { extraType: 'LEG_BYE', extraRuns: 1 },
      { extraType: 'PENALTY', penaltyRuns: 5 },
    ])
    expect(extrasOf(v, v.innings[0])).toEqual({ wides: 2, noBalls: 1, byes: 2, legByes: 1, penalties: 5, total: 11 })
  })

  it('tracks overs and partnerships', () => {
    const v = play(testMatch(), [four, bowled, ...dots(4), { batterRuns: 2 }])
    expect(oversOf(v.innings[0]).map((o) => [o.runs, o.wickets, o.total])).toEqual([[4, 1, 4], [2, 0, 6]])
    expect(partnershipsOf(v.innings[0])).toMatchObject([
      { wicket: 1, runs: 4, balls: 2, contributions: [4, 0], unbroken: false },
      { wicket: 2, runs: 2, balls: 5, unbroken: true },
    ])
  })

  it('starts a new partnership when both batters are changed, and none in between', () => {
    const before = play(testMatch(), [four])
    const v = play(switchBatters(before, 'a3', 'a4').reduce(applyOperation, before), [{ batterRuns: 2 }])
    expect(partnershipsOf(v.innings[0])).toMatchObject([
      { wicket: 1, batters: ['a1', 'a2'], runs: 4, unbroken: false },
      { wicket: 1, batters: ['a3', 'a4'], runs: 2, unbroken: true },
    ])
  })

  it('says what the chasing side needs', () => {
    const v = play(testMatch(), [four, ...dots(11), { batterRuns: 1 }])
    expect(chase(v, v.innings[1])).toEqual({ runs: 4, balls: 11 })
  })

  it('agrees with the figures the backend test expects', () => {
    // Same match as MatchApiTest.buildsStandingsAndPlayerStats: 10 for none plays 4 for none, one over each.
    const start = testMatch({ oversPerInnings: 1, playersPerTeam: 3, tournamentId: 'cup' })
    const v = play(start, [four, { batterRuns: 6, boundary: true }, ...dots(4), ...dots(5), four])
    const stats = careerStats([v], 'a1')
    expect(stats.batting).toMatchObject({ runs: 10, average: null, strikeRate: 166.67, highScoreNotOut: true })
    expect(stats.bowling.economy).toBe(4)
    expect(stats.recent).toHaveLength(1)
    const cup = { id: 'cup', teamIds: ['a', 'b'], pointsWin: 2, pointsTie: 1, pointsNoResult: 1, pointsLoss: 0 } as Tournament
    expect(standingsOf(cup, v.teams, [v])).toMatchObject([
      { teamId: 'a', points: 2, netRunRate: 6 },
      { teamId: 'b', points: 0, netRunRate: -6 },
    ])
    expect(playerOfTheMatch(v)).toBe('a1')
  })
})

import type { BallInput, MatchInfo, MatchView } from '../types/match'
import { applyOperation, battersReady, engineFor, outcomeOf, type Operation } from './operations'

/** Test helpers. Players are a1.. and b1.., and team a bats first. */

export function testMatch(over: Partial<MatchInfo> = {}): MatchView {
  const players = over.playersPerTeam ?? 4
  const team = (id: string) => ({
    id,
    name: `Team ${id.toUpperCase()}`,
    shortName: null,
    logoUrl: null,
    players: Array.from({ length: players }, (_, i) => ({
      playerId: `${id}${i + 1}`,
      name: `Player ${id}${i + 1}`,
      battingOrder: i + 1,
      captain: i === 0,
      keeper: i === 1,
      substitute: false,
    })),
  })
  return {
    match: {
      id: 'm1', title: null, tournamentId: null, stage: null, matchNumber: null, matchFormat: 'CUSTOM', oversPerInnings: 2,
      playersPerTeam: players, maxOversPerBowler: null, ballsPerOver: 6, freeHitEnabled: true, superOverEnabled: false, lastManStands: false, quick: false,
      wideRuns: 1, noBallRuns: 1, ballType: null, venue: null, matchDate: null, tossWinnerId: 'a', tossDecision: 'BAT',
      status: 'PLANNED', resultType: null, winnerTeamId: null, matchResult: null, version: 0,
      createdAt: '2026-01-01T00:00:00', updatedAt: null,
      ...over,
    },
    teams: [team('a'), team('b')],
    innings: [],
  }
}

let n = 0

/** The operation that moves the match on: start an innings, bring players in, or bowl this ball. */
export function nextOperation(view: MatchView, ball: Partial<BallInput> = {}): Operation {
  const last = view.innings.at(-1)
  if (!last || last.status === 'COMPLETED') {
    const due = outcomeOf(view)
    if (due.kind !== 'next') throw new Error('match is over')
    const [bat, bowl] = due.battingTeamId === 'a' ? ['a', 'b'] : ['b', 'a']
    return { type: 'startInnings', inningsId: `i${++n}`, strikerId: `${bat}1`, nonStrikerId: `${bat}2`, bowlerId: `${bowl}1` }
  }
  if (!last.strikerId || !battersReady(view, last) || !last.bowlerId) {
    const e = engineFor(view, last)
    const fresh = e.available().filter((id) => id !== last.strikerId && id !== last.nonStrikerId)
    const bowlers = view.teams.find((t) => t.id === last.bowlingTeamId)!.players.map((p) => p.playerId)
    return {
      type: 'onField',
      strikerId: last.strikerId ?? fresh.shift()!,
      nonStrikerId: last.nonStrikerId ?? fresh.shift() ?? null,
      bowlerId: last.bowlerId ?? bowlers.find((id) => !e.bowlerProblem(id))!,
    }
  }
  return {
    type: 'ball',
    ball: {
      eventId: `e${++n}`, inningsId: last.id, strikerId: last.strikerId, nonStrikerId: last.nonStrikerId, bowlerId: last.bowlerId,
      batterRuns: 0, boundary: false, extraType: 'NONE', extraRuns: 0, secondaryExtraType: null, penaltyRuns: 0,
      dismissalType: null, dismissedPlayerId: ball.dismissalType ? last.strikerId : null, fielderId: null, commentary: null,
      ...ball,
    },
  }
}

/** Plays balls in order, starting innings and bringing in players whenever needed. */
export function play(view: MatchView, balls: Partial<BallInput>[]): MatchView {
  for (const ball of balls) {
    let op = nextOperation(view, ball)
    while (op.type !== 'ball') {
      view = applyOperation(view, op)
      op = nextOperation(view, ball)
    }
    view = applyOperation(view, op)
  }
  return view
}

export const dots = (count: number): Partial<BallInput>[] => Array.from({ length: count }, () => ({}))
export const bowled: Partial<BallInput> = { dismissalType: 'BOWLED' }

/** Leaves out what two devices may legitimately disagree on. */
export const comparable = (v: MatchView): unknown =>
  JSON.parse(JSON.stringify(v, (k, x) => (['version', 'updatedAt', 'timestamp'].includes(k) ? undefined : x)))

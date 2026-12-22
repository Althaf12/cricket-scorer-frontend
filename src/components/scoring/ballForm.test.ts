import { describe, expect, it } from 'vitest'
import { nextOperation, play, testMatch } from '../../engine/testMatch'
import type { BallInput } from '../../types/match'
import { chooseDismissal, fromForm, toForm, wicketChoices } from './ballForm'

const rules = { wideRuns: 1, noBallRuns: 1 }
const view = play(testMatch(), [{}])

describe('ball form', () => {
  it.each<[string, Partial<BallInput>]>([
    ['a dot', {}],
    ['a six', { batterRuns: 6, boundary: true }],
    ['four that were run', { batterRuns: 4 }],
    ['a wide that ran for two', { extraType: 'WIDE', extraRuns: 3 }],
    ['a plain no-ball', { extraType: 'NO_BALL', extraRuns: 1 }],
    ['a no-ball hit for four', { extraType: 'NO_BALL', extraRuns: 1, batterRuns: 4, boundary: true }],
    ['a no-ball with byes', { extraType: 'NO_BALL', extraRuns: 3, secondaryExtraType: 'BYE' }],
    ['leg byes', { extraType: 'LEG_BYE', extraRuns: 2 }],
    ['a penalty', { extraType: 'PENALTY', penaltyRuns: 5 }],
    ['a catch', { dismissalType: 'CAUGHT', dismissedPlayerId: 'a1', fielderId: 'b3', commentary: 'Skied it' }],
    ['a run out going for the second', { batterRuns: 1, dismissalType: 'RUN_OUT', dismissedPlayerId: 'a2', fielderId: 'b2' }],
    ['a retirement', { dismissalType: 'RETIRED_HURT', dismissedPlayerId: 'a2' }],
  ])('round-trips %s', (_name, change) => {
    const op = nextOperation(view, change)
    if (op.type !== 'ball') throw new Error('expected a ball')
    expect(fromForm(toForm(op.ball, rules), { eventId: op.ball.eventId, inningsId: op.ball.inningsId }, rules)).toEqual(op.ball)
  })
})

describe('wicket choices', () => {
  it('leaves out retirements in a quick match, where nobody can be named', () => {
    const quick = wicketChoices({ freeHit: false, quick: true, mode: 'wicket' })
    expect(quick).toContain('BOWLED')
    expect(quick).toContain('RUN_OUT')
    expect(quick).not.toContain('RETIRED_HURT')
    expect(quick).not.toContain('RETIRED_OUT')
    expect(quick).not.toContain('TIMED_OUT')
    expect(wicketChoices({ freeHit: false, quick: false, mode: 'wicket' })).toContain('RETIRED_HURT')
  })

  it('offers only what counts on a free hit', () => {
    expect(wicketChoices({ freeHit: true, quick: true, mode: 'wicket' })).toEqual(['RUN_OUT', 'OBSTRUCTING_THE_FIELD', 'HIT_THE_BALL_TWICE'])
  })

  it('records a run out against the striker, with no fielder', () => {
    const op = nextOperation(view, { batterRuns: 1 })
    if (op.type !== 'ball') throw new Error('expected a ball')
    const form = chooseDismissal(toForm(op.ball, rules), 'RUN_OUT', false, null)
    expect(form).toMatchObject({ dismissalType: 'RUN_OUT', outId: op.ball.strikerId, fielderId: null, runs: 1 })
  })
})

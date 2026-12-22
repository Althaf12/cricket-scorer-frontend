import { describe, expect, it } from 'vitest'
import { applyOperation, type Operation } from './operations'
import { testMatch } from './testMatch'
import { quickOnField, quickOpening } from './quick'
import type { BallInput, MatchInfo, MatchView } from '../types/match'
import { describeBall, namesIn } from '../utils/text'

let n = 0

/** Bowls one ball with whoever is on the field, after letting the quick match pick them. */
function bowl(view: MatchView, ball: Partial<BallInput> = {}): MatchView {
  const choice = quickOnField(view, view.innings.at(-1)!)
  if (choice) view = applyOperation(view, choice)
  const on = view.innings.at(-1)!
  return applyOperation(view, {
    type: 'ball',
    ball: {
      eventId: `q${++n}`, inningsId: on.id, strikerId: on.strikerId!, nonStrikerId: on.nonStrikerId, bowlerId: on.bowlerId!,
      batterRuns: 0, boundary: false, extraType: 'NONE', extraRuns: 0, secondaryExtraType: null, penaltyRuns: 0,
      dismissalType: null, dismissedPlayerId: ball.dismissalType ? on.strikerId : null, fielderId: null, commentary: null,
      ...ball,
    },
  })
}

function started(over: Partial<MatchInfo> = {}): MatchView {
  const view = testMatch({ quick: true, oversPerInnings: 3, ...over })
  return applyOperation(view, quickOpening(view, 'a'))
}

const overs = (view: MatchView, count: number) => {
  for (let i = 0; i < count * 6; i++) view = bowl(view, { batterRuns: 1 })
  return view
}

describe('quick match field', () => {
  it('opens with players 1 and 2 batting and player 1 bowling', () => {
    const op = quickOpening(testMatch({ quick: true }), 'a')
    expect(op).toMatchObject({ type: 'startInnings', strikerId: 'a1', nonStrikerId: 'a2', bowlerId: 'b1' })
    expect(op.inningsId).toBeTruthy()
  })

  it('opens with the side that is batting', () => {
    expect(quickOpening(testMatch({ quick: true }), 'b')).toMatchObject({ strikerId: 'b1', nonStrikerId: 'b2', bowlerId: 'a1' })
  })

  it('needs nothing while both batters and the bowler are on', () => {
    const view = started()
    expect(quickOnField(view, view.innings[0])).toBeNull()
  })

  it('sends in the next batter after a wicket', () => {
    const view = bowl(started(), { dismissalType: 'BOWLED' })
    expect(quickOnField(view, view.innings[0])).toEqual({ type: 'onField', strikerId: 'a3', nonStrikerId: 'a2', bowlerId: 'b1' })
  })

  it('alternates two bowlers over by over', () => {
    let view = overs(started(), 1)
    expect(quickOnField(view, view.innings[0])?.bowlerId).toBe('b2')
    view = overs(view, 1)
    expect(quickOnField(view, view.innings[0])?.bowlerId).toBe('b1')
  })

  it('lets the last batter carry on alone when the match allows it', () => {
    let view = started({ lastManStands: true })
    for (let i = 0; i < 2; i++) view = bowl(view, { dismissalType: 'BOWLED' })
    view = bowl(view, { dismissalType: 'BOWLED' })
    const on = view.innings[0]
    const choice = quickOnField(view, on)
    expect(choice === null ? on.nonStrikerId : choice.nonStrikerId).toBeNull()
    expect(view.innings[0].status).toBe('ONGOING')
  })

  it('needs nothing once a wicket is undone', () => {
    let view = bowl(started(), { dismissalType: 'BOWLED' })
    const undo: Operation = { type: 'undo', eventId: view.innings[0].deliveries.at(-1)!.eventId }
    view = applyOperation(view, undo)
    expect(quickOnField(view, view.innings[0])).toBeNull()
  })

  it('picks the next batter in a super over, where two wickets end it', () => {
    const superOver = (view: MatchView) => ({ ...view, innings: [{ ...view.innings[0], superOver: true }] })
    const one = bowl(started({ superOverEnabled: true }), { dismissalType: 'BOWLED' })
    expect(quickOnField(superOver(one), superOver(one).innings[0])?.strikerId).toBe('a3')
    const two = bowl(one, { dismissalType: 'BOWLED' })
    expect(two.innings[0].status).toBe('ONGOING')
    expect(quickOnField(superOver(two), superOver(two).innings[0])).toBeNull()
  })
})

describe('quick match commentary', () => {
  it('describes balls without naming the stand-in players', () => {
    const view = bowl(bowl(started(), { batterRuns: 4, boundary: true }), { dismissalType: 'CAUGHT', fielderId: 'b3' })
    const [four, out] = view.innings[0].deliveries
    expect(describeBall(four, namesIn(view))).toBe('FOUR')
    expect(describeBall(out, namesIn(view))).toBe('OUT! caught')
  })

  it('still names players in a full match', () => {
    const full = testMatch({ oversPerInnings: 3 })
    let view = applyOperation(full, quickOpening(full, 'a'))
    view = bowl(view, { dismissalType: 'BOWLED' })
    expect(describeBall(view.innings[0].deliveries[0], namesIn(view))).toBe('Player b1 to Player a1: OUT! Player a1 bowled')
  })
})

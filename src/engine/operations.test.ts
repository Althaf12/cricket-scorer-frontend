import { describe, expect, it } from 'vitest'
import type { BallInput, MatchView } from '../types/match'
import { applyOperation, battersReady, difference, engineFor, lastBatterChoice, suggestedBowlerLimit, switchBatters, toBall, undoSteps } from './operations'
import { bowled, comparable, dots, nextOperation, play, testMatch } from './testMatch'

const correct = (v: MatchView, ball: number, change: Partial<BallInput>) =>
  applyOperation(v, { type: 'editBall', ball: { ...toBall(v.innings[0].deliveries[ball], v.innings[0].id), ...change } })

describe('operations', () => {
  it('plays to a result, and undo reopens the match', () => {
    const won = play(testMatch(), [{ batterRuns: 2 }, ...dots(11), { batterRuns: 1 }, { batterRuns: 2 }])
    expect(won.match).toMatchObject({ status: 'COMPLETED', matchResult: 'Team B won by 3 wickets', winnerTeamId: 'b' })
    const eventId = won.innings[1].deliveries.at(-1)!.eventId
    const reopened = applyOperation(won, { type: 'undo', eventId })
    expect(reopened.match).toMatchObject({ status: 'ONGOING', matchResult: null })
    expect(applyOperation(reopened, { type: 'undo', eventId })).toBe(reopened)
  })

  it('undoes a wicket and restores who was batting', () => {
    const before = play(testMatch(), [{ batterRuns: 1 }])
    const wicket = play(before, [bowled])
    expect(wicket.innings[0].strikerId).toBeNull()
    const after = applyOperation(wicket, { type: 'undo', eventId: wicket.innings[0].deliveries[1].eventId })
    expect(comparable(after)).toEqual(comparable(before))
  })

  it('updates the target when an earlier innings is corrected', () => {
    const v = correct(play(testMatch(), [...dots(12), {}]), 0, { batterRuns: 4, boundary: true })
    expect(v.innings[0].totalRuns).toBe(4)
    expect(v.innings[1].target).toBe(5)
  })

  it('refuses a correction that would undo a later innings', () => {
    const v = play(testMatch({ playersPerTeam: 2 }), [bowled, {}])
    expect(() => correct(v, 0, { dismissalType: null, dismissedPlayerId: null })).toThrow('already been played')
  })

  it('keeps the chosen bowler when the previous over is corrected', () => {
    let v = play(testMatch(), dots(6))
    v = applyOperation(v, nextOperation(v))
    expect(v.innings[0].bowlerId).toBe('b2')
    expect(correct(v, 2, { batterRuns: 2 }).innings[0].bowlerId).toBe('b2')
  })

  it('closes an innings early, and resumes a match that was called off', () => {
    let v = play(testMatch(), [{ batterRuns: 3 }])
    v = applyOperation(v, { type: 'endInnings' })
    v = play(v, [{}])
    expect(v.innings[1].target).toBe(4)
    v = applyOperation(v, { type: 'status', status: 'ABANDONED' })
    expect(v.match.matchResult).toBe('Match abandoned')
    expect(() => play(v, [{}])).toThrow('called off')
    expect(applyOperation(v, { type: 'status', status: 'ONGOING' }).match.status).toBe('ONGOING')
  })

  it('lets the last batter carry on alone when that is chosen', () => {
    const v = play(testMatch({ playersPerTeam: 2, lastManStands: true }), [bowled, { batterRuns: 1 }, { batterRuns: 1 }])
    expect(v.innings[0]).toMatchObject({ status: 'ONGOING', strikerId: 'a2', nonStrikerId: null, totalRuns: 2, wicketsLost: 1 })
    const over = play(v, [bowled])
    expect(over.innings[0].status).toBe('COMPLETED')
    // Chasing 3: no wicket lost, so both remain.
    expect(play(over, [{ batterRuns: 4, boundary: true }]).match.matchResult).toBe('Team B won by 2 wickets')
  })

  it('lets the last batter of the first innings play on after all', () => {
    const over = play(testMatch({ playersPerTeam: 3 }), [{ batterRuns: 1 }, bowled, bowled])
    expect(over.innings[0].status).toBe('COMPLETED')
    expect(lastBatterChoice(over)).toEqual({ playsOn: true, batterId: 'a1' })
    const on = applyOperation(over, { type: 'lastBatter', playsOn: true })
    expect(on.innings[0]).toMatchObject({ status: 'ONGOING', strikerId: 'a1', nonStrikerId: null, bowlerId: 'b1' })
    // The other side then bats to the last as well, with no way out.
    const chase = play(on, [{ batterRuns: 2 }, bowled, bowled, bowled])
    expect(chase.innings[1]).toMatchObject({ status: 'ONGOING', wicketsLost: 2, lastManStands: true })
    expect(lastBatterChoice(chase)).toBeNull()
    expect(() => applyOperation(chase, { type: 'lastBatter', playsOn: false })).toThrow('first innings decides')
  })

  it('does not let the second side bat on when the first did not', () => {
    const over = play(testMatch({ playersPerTeam: 3 }), [{ batterRuns: 4, boundary: true }, bowled, bowled, bowled, bowled])
    expect(over.match.matchResult).toBe('Team A won by 4 runs')
    expect(lastBatterChoice(over)).toBeNull()
    expect(() => applyOperation(over, { type: 'lastBatter', playsOn: true })).toThrow('first innings decides')
  })

  it('ends the innings without the last batter until they face a ball', () => {
    const wicket = play(testMatch({ playersPerTeam: 3, lastManStands: true }), [{}, bowled, bowled])
    expect(lastBatterChoice(wicket)).toEqual({ playsOn: false, batterId: 'a2' })
    const ended = applyOperation(wicket, { type: 'lastBatter', playsOn: false })
    expect(ended.innings[0].status).toBe('COMPLETED')
    expect(comparable(applyOperation(ended, { type: 'lastBatter', playsOn: true }))).toEqual(comparable(wicket))
    expect(play(ended, [{}]).innings[1].lastManStands).toBe(false)

    const faced = play(wicket, [{}])
    expect(lastBatterChoice(faced)).toBeNull()
    expect(() => applyOperation(faced, { type: 'lastBatter', playsOn: false })).toThrow('already faced')
  })

  it('does not offer the last batter when the innings ended another way', () => {
    expect(lastBatterChoice(play(testMatch(), dots(12)))).toBeNull()
    expect(lastBatterChoice(applyOperation(play(testMatch(), [{}]), { type: 'endInnings' }))).toBeNull()
    expect(lastBatterChoice(play(testMatch({ lastManStands: true }), [bowled]))).toBeNull()
  })

  it('reads matches stored before each innings had its own rule', () => {
    const old = play(testMatch({ playersPerTeam: 3 }), [bowled, bowled])
    delete old.innings[0].lastManStands
    const on = applyOperation(old, { type: 'lastBatter', playsOn: true })
    expect(on.innings[0]).toMatchObject({ status: 'ONGOING', lastManStands: true })
  })

  const onField = (v: MatchView) => [v.innings[0].strikerId, v.innings[0].nonStrikerId, v.innings[0].bowlerId]
  const change = (v: MatchView, s: string, ns: string | null) => switchBatters(v, s, ns).reduce(applyOperation, v)
  const undo = (v: MatchView) => undoSteps(v.innings.at(-1)!).reduce(applyOperation, v)

  it('changes one batter, who is not out', () => {
    const before = play(testMatch(), [{ batterRuns: 2 }])
    const v = change(before, 'a1', 'a3')
    expect(onField(v)).toEqual(['a1', 'a3', 'b1'])
    expect(v.innings[0]).toMatchObject({ totalRuns: 2, wicketsLost: 0, legalBalls: 1 })
    expect(comparable(undo(v))).toEqual(comparable(before))
  })

  it('changes both batters at once, and one undo brings both back', () => {
    const before = play(testMatch(), [{ batterRuns: 2 }])
    const v = change(before, 'a3', 'a4')
    expect(onField(v)).toEqual(['a3', 'a4', 'b1'])
    expect(v.innings[0]).toMatchObject({ totalRuns: 2, wicketsLost: 0, legalBalls: 1 })
    expect(comparable(undo(v))).toEqual(comparable(before))
  })

  it('lets those who went off bat again, by another change or after a wicket', () => {
    const v = play(change(play(testMatch(), [{ batterRuns: 2 }]), 'a3', 'a4'), [{ batterRuns: 4, boundary: true }])
    expect(onField(change(v, 'a1', 'a4'))).toEqual(['a1', 'a4', 'b1'])
    const wicket = play(v, [bowled])
    expect(engineFor(wicket, wicket.innings[0]).available()).toEqual(['a1', 'a2'])
    const back = play(applyOperation(wicket, { type: 'onField', strikerId: 'a1', nonStrikerId: 'a4', bowlerId: 'b1' }), [{ batterRuns: 1 }])
    expect(engineFor(back, back.innings[0]).batting.get('a1')).toMatchObject({ runs: 3, balls: 2, out: false, dismissalType: null })
  })

  it('records nothing for a batter who was only just picked', () => {
    let v = play(testMatch(), [bowled])
    v = applyOperation(v, { type: 'onField', strikerId: 'a3', nonStrikerId: 'a2', bowlerId: 'b1' })
    expect(switchBatters(v, 'a3', 'a2')).toEqual([])
    const replaced = change(v, 'a4', 'a2')
    expect(replaced.innings[0].deliveries).toHaveLength(1)
    // With the other end changed too, the one who never batted gets no line on the card.
    const both = change(v, 'a4', 'a3')
    expect(engineFor(both, both.innings[0]).batting.has('a3')).toBe(false)
    expect(onField(both)).toEqual(['a4', 'a3', 'b1'])
  })

  it('changes batters between overs, on a free hit and for the last batter', () => {
    let v = play(testMatch(), dots(6))
    v = applyOperation(v, nextOperation(v))
    expect(onField(change(v, 'a3', 'a4'))).toEqual(['a3', 'a4', 'b2'])
    const free = change(play(testMatch(), [{ extraType: 'NO_BALL', extraRuns: 1 }]), 'a3', 'a4')
    expect(engineFor(free, free.innings[0]).freeHitNext).toBe(true)

    let alone = change(play(testMatch({ playersPerTeam: 3, lastManStands: true }), [{}]), 'a3', 'a2')
    alone = play(alone, [bowled])
    alone = applyOperation(alone, { type: 'onField', strikerId: 'a2', nonStrikerId: null, bowlerId: 'b1' })
    expect(onField(change(alone, 'a1', null))).toEqual(['a1', null, 'b1'])
  })

  const overs = (v: MatchView, n: number, limit: number | null = null) => applyOperation(v, { type: 'overs', overs: n, maxOversPerBowler: limit })

  it('plays more overs, also in the second innings', () => {
    const v = play(overs(play(testMatch(), dots(8)), 3), dots(10))
    expect(v.innings[0]).toMatchObject({ status: 'COMPLETED', legalBalls: 18 })
    const chase = play(v, dots(17))
    expect(chase.match.status).toBe('ONGOING')
    expect(play(chase, [{}]).match.matchResult).toBe('Match tied')
    expect(() => overs(chase, 4)).toThrow('second innings')
  })

  it('plays fewer overs, but not fewer than were bowled', () => {
    const v = play(testMatch({ oversPerInnings: 5 }), dots(8))
    expect(() => overs(v, 1)).toThrow('already been bowled')
    expect(overs(v, 5)).toBe(v)
    expect(play(overs(v, 2), dots(4)).innings[0].status).toBe('COMPLETED')
    // Cut to exactly what was bowled, the innings ends there; made longer again, it goes on.
    const full = play(v, dots(4))
    const cut = overs(full, 2)
    expect(cut.innings[0].status).toBe('COMPLETED')
    expect(overs(cut, 3).innings[0].status).toBe('ONGOING')
    // Also when a batter went off after that last ball, but not once the next over has begun.
    const next = applyOperation(full, { type: 'onField', strikerId: 'a1', nonStrikerId: 'a2', bowlerId: 'b3' })
    expect(overs(change(next, 'a3', 'a4'), 2).innings[0].status).toBe('COMPLETED')
    expect(() => overs(play(next, [{ extraType: 'WIDE', extraRuns: 1 }]), 2)).toThrow('already been bowled')
  })

  it('leaves an innings closed that ended another way', () => {
    const allOut = play(testMatch(), [bowled, bowled, bowled])
    expect(overs(allOut, 6).innings[0].status).toBe('COMPLETED')
    const declared = applyOperation(play(testMatch(), [{}]), { type: 'endInnings' })
    expect(overs(declared, 6).innings[0].status).toBe('COMPLETED')
  })

  it('keeps the limit per bowler in step with the overs', () => {
    let v = play(testMatch({ oversPerInnings: 10, maxOversPerBowler: 3 }), dots(12))
    expect([suggestedBowlerLimit(v, 20), suggestedBowlerLimit(v, 5), suggestedBowlerLimit(v, 3)]).toEqual([6, 2, 1])
    expect(() => overs(v, 20, 3)).toThrow('cannot cover')
    v = play(v, dots(6))
    expect(() => overs(v, 4, 1)).toThrow('already bowled')
    // b1 has bowled two, so may not bowl the over they were picked for.
    v = applyOperation(play(v, dots(6)), { type: 'onField', strikerId: 'a1', nonStrikerId: 'a2', bowlerId: 'b1' })
    expect(overs(v, 8, 2).innings[0].bowlerId).toBeNull()
    expect(overs(v, 8, 3).innings[0].bowlerId).toBe('b1')
  })

  it('settles for a tie instead of a super over', () => {
    let v = play(testMatch({ superOverEnabled: true }), dots(24))
    expect(v.match.status).toBe('ONGOING')
    v = applyOperation(v, { type: 'status', status: 'TIE' })
    expect(v.match.matchResult).toBe('Match tied')
  })
})

describe('difference', () => {
  const base = play(testMatch(), [{ batterRuns: 1 }, {}, bowled])
  const four = { batterRuns: 4, boundary: true }
  const cases: [string, MatchView, MatchView][] = [
    ['nothing', base, base],
    ['balls added here', base, play(base, [{ batterRuns: 2 }, bowled, {}])],
    ['different balls on each', play(base, [four, {}]), play(base, [{ batterRuns: 2 }])],
    ['server an innings ahead', play(base, dots(12)), play(base, [{ batterRuns: 1 }])],
    ['here an innings ahead', play(base, [{}]), play(base, [four, ...dots(12)])],
    ['a correction', base, correct(base, 0, { batterRuns: 3 })],
    ['not started here', base, testMatch()],
    ['called off on the server', applyOperation(base, { type: 'status', status: 'ABANDONED' }), play(base, [{}])],
    ['innings closed here', base, play(applyOperation(base, { type: 'endInnings' }), [{}])],
    ['more overs here', base, play(applyOperation(base, { type: 'overs', overs: 3, maxOversPerBowler: null }), dots(14))],
    ['fewer overs here', play(base, dots(12)), play(applyOperation(base, { type: 'overs', overs: 1, maxOversPerBowler: 1 }), dots(5))],
    ['more overs on the server', play(applyOperation(base, { type: 'overs', overs: 4, maxOversPerBowler: 2 }), dots(14)), play(base, [{}])],
    ['batters changed here', base, switchBatters(play(base, [{}]), 'a4', 'a1').reduce(applyOperation, play(base, [{}]))],
  ]
  it.each(cases)('%s', (_name, from, to) => {
    const result = difference(from, to).reduce(applyOperation, from)
    expect(comparable(result)).toEqual(comparable(to))
  })

  it('holds for randomly played matches', () => {
    let seed = 7
    const random = (max: number) => (seed = (seed * 48271) % 2147483647) % max
    const randomBall = (): Partial<BallInput> => {
      const k = random(10)
      if (k === 0) return bowled
      if (k === 1) return { extraType: 'WIDE', extraRuns: 1 + random(3) }
      return { batterRuns: random(4) }
    }
    const ramble = (v: MatchView) => {
      for (let i = random(16); i > 0; i--) {
        const choice = lastBatterChoice(v)
        if (choice && random(2)) v = applyOperation(v, { type: 'lastBatter', playsOn: choice.playsOn })
        if (v.match.status === 'COMPLETED') break
        const [now] = v.innings
        if (v.innings.length === 1 && random(4) === 0) {
          const least = Math.max(1, engineFor(v, now).oversBegun)
          v = applyOperation(v, { type: 'overs', overs: least + random(3), maxOversPerBowler: null })
        }
        if (v.innings.length === 1 && now.status === 'ONGOING' && v.innings[0].status === 'ONGOING' && v.innings[0].bowlerId && battersReady(v, v.innings[0]) && random(4) === 0) {
          const { strikerId, nonStrikerId } = v.innings[0]
          const bench = engineFor(v, v.innings[0]).available().filter((id) => id !== strikerId && id !== nonStrikerId)
          if (nonStrikerId && bench.length) v = switchBatters(v, bench[0], bench[1] ?? nonStrikerId).reduce(applyOperation, v)
        }
        v = play(v, [randomBall()])
      }
      return v
    }
    for (let i = 0; i < 300; i++) {
      const common = ramble(testMatch({ superOverEnabled: true, freeHitEnabled: false, lastManStands: i % 2 === 1 }))
      const from = ramble(common)
      const to = ramble(common)
      const result = difference(from, to).reduce(applyOperation, from)
      // Where this device has not yet chosen who comes in, a choice already on the server may stand.
      const [got, want] = [result.innings.at(-1), to.innings.at(-1)]
      for (const who of ['strikerId', 'nonStrikerId', 'bowlerId'] as const) {
        if (got && want && !battersReady(to, want)) got[who] = want[who]
      }
      expect(comparable(result)).toEqual(comparable(to))
    }
  })
})

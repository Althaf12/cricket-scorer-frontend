import { describe, expect, it } from 'vitest'
import fixtures from './fixtures/fixtures.json'
import { InningsEngine, superOverRules, type Ball, type Rules } from './innings'
import { evaluate, type InningsSummary } from './match'

/** Gaps in a ball are filled by the same rules as in ScoringFixturesTest.java in the backend. */
type Entry = Record<string, unknown> & { error?: string }
type Fixture = {
  name: string
  players?: number
  rules?: Partial<Rules>
  superOver?: boolean
  innings: { batting?: string; balls: Entry[]; expect: Record<string, unknown> }[]
  result?: { type: string; winner: string | null; margin: number }
}

const side = (team: string, n: number) => Array.from({ length: n }, (_, i) => `${team}${i + 1}`)

function play(e: InningsEngine, b: Entry, bat: string, bowl: string, players: number) {
  const fresh = side(bat, players).filter((id) => !e.batting.has(id))
  const strikerId = e.strikerId ?? fresh.shift()
  const nonStrikerId = e.nonStrikerId ?? fresh.shift() ?? null
  const striker = b.s ?? strikerId
  const ball = {
    strikerId: striker,
    nonStrikerId: b.ns ?? nonStrikerId,
    bowlerId: b.b ?? e.bowlerId ?? `${bowl}${(Math.floor(e.legalBalls / 6) % players) + 1}`,
    batterRuns: b.r ?? 0,
    boundary: b.boundary ?? false,
    extraType: b.x ?? 'NONE',
    extraRuns: b.xr ?? 0,
    secondaryExtraType: b.x2 ?? null,
    penaltyRuns: b.p ?? 0,
    dismissalType: b.w ?? null,
    dismissedPlayerId: b.out ?? (b.w ? striker : null),
    fielderId: b.f ?? null,
  } as Ball
  if (b.error) expect(() => e.apply(ball), JSON.stringify(b)).toThrowError(b.error)
  else e.apply(ball)
}

const PROPERTY: Record<string, string> = {
  complete: 'isComplete',
  striker: 'strikerId',
  nonStriker: 'nonStrikerId',
  bowler: 'bowlerId',
}

describe('shared scoring fixtures', () => {
  it.each(fixtures as unknown as Fixture[])('$name', (f) => {
    const players = f.players ?? 11
    const rules: Rules = {
      overs: 20, ballsPerOver: 6, maxWickets: players - (f.rules?.lastManStands ? 0 : 1), lastManStands: false, maxOversPerBowler: null, freeHit: true, wideRuns: 1, noBallRuns: 1,
      ...f.rules,
    }
    const done: InningsSummary[] = []
    for (const spec of f.innings) {
      const due = evaluate('A', done, f.superOver ?? false)
      if (due.kind !== 'next') throw new Error('another innings should be due')
      if (spec.batting) expect(due.battingTeamId).toBe(spec.batting)
      const bat = due.battingTeamId
      const bowl = bat === 'A' ? 'B' : 'A'
      const conditions = due.superOver ? superOverRules(rules) : rules
      const e = new InningsEngine(conditions, side(bat, players), side(bowl, players), side(bowl, players), due.target)
      spec.balls.forEach((b) => play(e, b, bat, bowl, players))
      for (const [key, want] of Object.entries(spec.expect)) {
        if (key === 'batting' || key === 'bowling') {
          for (const [id, card] of Object.entries(want as object)) expect(e[key].get(id), id).toMatchObject(card)
        } else {
          expect(e[(PROPERTY[key] ?? key) as 'runs'], key).toBe(want)
        }
      }
      done.push({
        battingTeamId: bat, bowlingTeamId: bowl, runs: e.runs, wickets: e.wickets,
        maxWickets: conditions.maxWickets, complete: e.isComplete,
      })
    }
    if (f.result) {
      expect(evaluate('A', done, f.superOver ?? false)).toEqual({
        kind: 'result', type: f.result.type, winnerTeamId: f.result.winner, margin: f.result.margin,
      })
    }
  })
})

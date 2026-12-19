import 'fake-indexeddb/auto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { applyOperation, type Operation } from '../engine/operations'
import { RuleViolation } from '../engine/innings'
import { comparable, nextOperation, testMatch } from '../engine/testMatch'
import type { BallInput, MatchView } from '../types/match'
import { SignedInScorer, unsentMatches } from './scorer'

/** Stands in for the backend: same paths, version checks, scoring turns and repeat handling. */
class FakeServer {
  view: MatchView
  holder: string | null = null
  online = true
  /** Saves the next request but loses its answer. */
  loseNextAnswer = false
  private sessions = 0

  constructor(id: string) {
    this.view = testMatch({ id })
  }

  change(op: Operation) {
    this.view = applyOperation(this.view, op)
  }

  fetch = async (url: string, init: RequestInit): Promise<Response> => {
    if (!this.online) throw new TypeError('Failed to fetch')
    const path = url.split('/matches/')[1].split('/').slice(1).join('/')
    const session = (init.headers as Record<string, string>)['X-Scorer-Session']
    const body = init.body ? JSON.parse(init.body as string) : {}
    const reply = (status: number, data: unknown) => new Response(data === null ? null : JSON.stringify(data), { status })

    if (init.method === 'GET') return reply(200, this.view)
    if (path.startsWith('lease') && init.method === 'POST') {
      if (this.holder && !path.endsWith('true')) return reply(409, { message: 'This match is being scored on another device' })
      this.holder = `s${++this.sessions}`
      return reply(200, { sessionId: this.holder })
    }
    if (session !== this.holder) return reply(409, { message: 'This device is no longer scoring the match' })
    if (path === 'lease') return reply(204, null)

    const { expectedVersion, ...rest } = body
    const op: Operation =
      path === 'innings' ? { type: 'startInnings', ...rest }
      : path === 'on-field' ? { type: 'onField', ...rest }
      : path === 'deliveries' ? { type: 'ball', ball: rest }
      : path.startsWith('deliveries/') ? { type: 'editBall', ball: rest }
      : path === 'undo' ? { type: 'undo', ...rest }
      : path === 'last-batter' ? { type: 'lastBatter', ...rest }
      : path === 'innings/end' ? { type: 'endInnings' }
      : { type: 'status', ...rest }
    try {
      const next = applyOperation(this.view, op)
      if (next !== this.view && expectedVersion !== this.view.match.version) return reply(409, { message: 'This match has changed' })
      this.view = next
    } catch (e) {
      // The real server also checks the version before the rules.
      if (expectedVersion !== this.view.match.version) return reply(409, { message: 'This match has changed' })
      return reply(e instanceof RuleViolation ? 422 : 500, { message: (e as Error).message })
    }
    if (this.loseNextAnswer) {
      this.loseNextAnswer = false
      throw new TypeError('Connection lost')
    }
    return reply(200, this.view)
  }
}

let server: FakeServer
let scorer: SignedInScorer
let matches = 0

const until = (check: () => boolean) => vi.waitFor(() => expect(check()).toBe(true), { timeout: 3000, interval: 5 })
const settled = () => until(() => scorer.state.sync === 'saved' && scorer.state.pending === 0)
const runs = () => scorer.state.view!.innings[0].totalRuns

function bowl(ball: Partial<BallInput>) {
  let op = nextOperation(scorer.state.view!, ball)
  while (op.type !== 'ball') {
    scorer.apply(op)
    op = nextOperation(scorer.state.view!, ball)
  }
  scorer.apply(op)
}

async function open() {
  scorer = new SignedInScorer(server.view.match.id, 'me')
  await scorer.open()
}

beforeEach(async () => {
  const stored = new Map<string, string>()
  vi.stubGlobal('sessionStorage', { getItem: (k: string) => stored.get(k) ?? null, setItem: (k: string, v: string) => stored.set(k, v) })
  vi.stubGlobal('addEventListener', () => {})
  vi.stubGlobal('removeEventListener', () => {})
  server = new FakeServer(`match-${++matches}`)
  vi.stubGlobal('fetch', server.fetch)
  await open()
  await settled()
})

afterEach(() => {
  scorer.close()
  vi.unstubAllGlobals()
})

describe('scoring while signed in', () => {
  it('shows a ball at once and saves it', async () => {
    bowl({ batterRuns: 4, boundary: true })
    expect(runs()).toBe(4)
    await settled()
    expect(server.view.innings[0].totalRuns).toBe(4)
    expect(scorer.state.view).toEqual(server.view)
  })

  it('keeps a rejected step out of the queue', () => {
    expect(() => scorer.apply({ type: 'endInnings' })).toThrow(RuleViolation)
    expect(scorer.state.pending).toBe(0)
  })

  it('carries on without signal, survives a reload, and catches up in order', async () => {
    bowl({ batterRuns: 1 })
    await settled()
    server.online = false
    bowl({ batterRuns: 2 })
    bowl({ dismissalType: 'BOWLED' })
    bowl({ batterRuns: 3 })
    await until(() => scorer.state.sync === 'offline')
    expect(runs()).toBe(6)

    scorer.close()
    await open()
    await until(() => scorer.state.sync === 'offline')
    expect(runs()).toBe(6)
    expect(await unsentMatches('me')).toHaveLength(1)
    expect(await unsentMatches('someone else')).toHaveLength(0)

    server.online = true
    scorer.close()
    await open()
    await settled()
    expect(server.view.innings[0]).toMatchObject({ totalRuns: 6, wicketsLost: 1 })
    expect(await unsentMatches('me')).toHaveLength(0)
  })

  it.each<[string, () => void]>([
    ['a ball', () => bowl({ batterRuns: 2 })],
    ['a player change', () => scorer.apply({ ...nextOperation(scorer.state.view!), type: 'onField', strikerId: 'a2', nonStrikerId: 'a1', bowlerId: 'b3' } as Operation)],
    ['an undo', () => scorer.apply({ type: 'undo', eventId: scorer.state.view!.innings[0].deliveries.at(-1)!.eventId })],
    ['closing the innings', () => scorer.apply({ type: 'endInnings' })],
  ])('does not repeat or lose %s when the answer is lost', async (_name, act) => {
    bowl({ batterRuns: 2 })
    await settled()
    server.loseNextAnswer = true
    act()
    await until(() => scorer.state.sync === 'offline')
    scorer.close()
    await open()
    await settled()
    expect(comparable(scorer.state.view!)).toEqual(comparable(server.view))
  })

  it('stops on a conflict and can keep either version', async () => {
    for (const keep of ['server', 'mine'] as const) {
      bowl({ batterRuns: 1 })
      await settled()
      const before = server.view.innings[0].totalRuns
      server.change(nextOperation(server.view, { batterRuns: 3 }))
      bowl({ batterRuns: 2 })
      await until(() => scorer.state.sync === 'conflict')
      await scorer.resolve(keep)
      await settled()
      expect(server.view.innings[0].totalRuns).toBe(before + (keep === 'server' ? 3 : 2))
      expect(comparable(scorer.state.view!)).toEqual(comparable(server.view))
    }
  })

  it('asks before taking over from another device', async () => {
    server.holder = 'phone'
    bowl({ batterRuns: 1 })
    await until(() => scorer.state.sync === 'locked')
    expect(server.view.innings).toHaveLength(0)
    await scorer.takeOver()
    await settled()
    expect(server.view.innings[0].totalRuns).toBe(1)
  })
})

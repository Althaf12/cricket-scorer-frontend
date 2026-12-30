import { applyOperation, difference, toBall, type Operation } from '../engine/operations'
import type { MatchView } from '../types/match'
import { api, ApiError, isOffline } from './api'
import { db } from './db'
import { localRepository } from './localRepository'

/**
 * device: a guest's match, kept here only.   saved / saving / offline: how far the server has got.
 * locked: another device is scoring.         conflict: the server's history differs from ours, or it refused a step.
 */
export type SyncState = 'device' | 'saved' | 'saving' | 'offline' | 'signed-out' | 'locked' | 'conflict'

export interface ScorerState {
  view: MatchView | null
  sync: SyncState
  /** Steps the server has not confirmed yet. */
  pending: number
  /** Why the match could not be opened, or what the conflict is. */
  problem: string | null
}

const RETRY_MS = 5_000
const RENEW_MS = 30_000

/** Holds one match while it is being scored. Use open() and close() around its lifetime. */
export abstract class Scorer {
  state: ScorerState = { view: null, sync: 'saving', pending: 0, problem: null }
  private listeners = new Set<() => void>()

  constructor(readonly matchId: string) {}

  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => this.listeners.delete(listener)
  }
  snapshot = () => this.state

  protected set(change: Partial<ScorerState>) {
    this.state = { ...this.state, ...change }
    this.listeners.forEach((l) => l())
  }

  abstract open(): Promise<void>
  /** Takes effect on screen at once. Throws RuleViolation if the step is not possible. */
  abstract apply(op: Operation): void
  close(): void {}
  async takeOver(): Promise<void> {}
  async resolve(_keep: 'server' | 'mine'): Promise<void> {}
}

export class GuestScorer extends Scorer {
  private writes: Promise<unknown> = Promise.resolve()

  async open() {
    try {
      this.set({ view: await localRepository.matches.get(this.matchId), sync: 'device' })
    } catch (e) {
      this.set({ problem: (e as Error).message })
    }
  }

  apply(op: Operation) {
    const view = applyOperation(this.state.view!, op)
    this.set({ view })
    this.writes = this.writes.then(async () => (await db()).put('matches', view))
  }
}

/** Applies each step here first, then sends them to the server one at a time, in order. */
export class SignedInScorer extends Scorer {
  private serverVersion = 0
  private session: string | null
  private writes: Promise<unknown> = Promise.resolve()
  private sending = false
  private closed = false
  private retry?: ReturnType<typeof setTimeout>
  private renewal?: ReturnType<typeof setInterval>
  private readonly sessionKey: string

  constructor(matchId: string, private readonly userId: string) {
    super(matchId)
    this.sessionKey = `scorer-session-${matchId}`
    this.session = sessionStorage.getItem(this.sessionKey)
  }

  async open() {
    const d = await db()
    const cached = await d.get('cache', this.matchId)
    const mine = cached?.userId === this.userId ? cached : undefined
    const pending = mine ? await d.countFromIndex('outbox', 'matchId', this.matchId) : 0
    if (this.closed) return
    try {
      if (pending === 0) await this.adopt(await this.fetchView())
    } catch (e) {
      if (!mine || !isOffline(e)) return this.set({ problem: (e as Error).message, sync: isOffline(e) ? 'offline' : 'saving' })
    }
    if (!this.state.view && mine) {
      this.serverVersion = mine.serverVersion
      this.set({ view: mine.view, pending })
    }
    if (this.closed) return
    addEventListener('online', this.wake)
    this.renewal = setInterval(() => void this.renew(), RENEW_MS)
    this.wake()
  }

  close() {
    this.closed = true
    removeEventListener('online', this.wake)
    clearInterval(this.renewal)
    clearTimeout(this.retry)
  }

  apply(op: Operation) {
    const before = this.state.view!
    const view = applyOperation(before, op)
    if (view === before) return
    this.set({ view, pending: this.state.pending + 1 })
    this.write(async () => {
      const tx = (await db()).transaction(['cache', 'outbox'], 'readwrite')
      void tx.objectStore('cache').put({ id: this.matchId, userId: this.userId, view, serverVersion: this.serverVersion })
      void tx.objectStore('outbox').add({ matchId: this.matchId, op })
      await tx.done
    })
    this.wake()
  }

  async takeOver() {
    await this.lease(true)
    this.set({ sync: 'saving' })
    this.wake()
  }

  async resolve(keep: 'server' | 'mine') {
    const server = await this.fetchView()
    if (keep === 'server') {
      await this.replaceQueue([])
      await this.adopt(server)
    } else {
      const ops = difference(server, this.state.view!)
      await this.lease(true)
      this.serverVersion = server.match.version
      await this.replaceQueue(ops)
      await this.store(ops.reduce(applyOperation, server))
      this.set({ pending: ops.length })
    }
    this.set({ sync: 'saving', problem: null })
    this.wake()
  }

  // ---- sending ---------------------------------------------------------------------------------

  private wake = () => {
    clearTimeout(this.retry)
    if (this.sending || this.closed || this.state.sync === 'conflict') return
    this.sending = true
    void this.send().finally(() => {
      this.sending = false
      // Something may have been added just as the last round finished.
      if (this.state.pending > 0 && this.state.sync === 'saved') this.wake()
    })
  }

  private async send() {
    try {
      if (!this.session) {
        await this.lease(false)
        if (this.state.pending === 0) await this.adopt(await this.fetchView())
      }
      for (;;) {
        await this.writes
        const next = await (await db()).getFromIndex('outbox', 'matchId', this.matchId)
        if (!next) break
        this.set({ sync: 'saving' })
        const reply = await this.sendOne(next.op)
        this.serverVersion = reply.match.version
        await (await db()).delete('outbox', next.seq!)
        this.set({ pending: this.state.pending - 1 })
        if (this.state.pending === 0) await this.adopt(reply)
        else await this.store(this.state.view!)
      }
      this.set({ sync: 'saved' })
    } catch (e) {
      this.failed(e)
    }
  }

  private async sendOne(op: Operation): Promise<MatchView> {
    try {
      return await this.request(op)
    } catch (e) {
      if (!(e instanceof ApiError) || e.status !== 409) throw e
      const server = await this.fetchView()
      if (server.match.version === this.serverVersion) {
        // Only our turn to score had lapsed.
        await this.lease(false)
        return this.request(op)
      }
      // The step was saved earlier, but its answer never reached us.
      if (server.match.version === this.serverVersion + 1 && shows(server, op)) return server
      throw new Conflict(e.message)
    }
  }

  private request(op: Operation): Promise<MatchView> {
    const base = `/api/v1/matches/${this.matchId}`
    const expectedVersion = this.serverVersion
    const call = (method: string, path: string, body: object) =>
      api<MatchView>(method, base + path, { expectedVersion, ...body }, { 'X-Scorer-Session': this.session! })
    switch (op.type) {
      case 'startInnings': {
        const { type: _type, ...body } = op
        return call('POST', '/innings', body)
      }
      case 'onField': {
        const { type: _type, ...body } = op
        return call('PUT', '/on-field', body)
      }
      case 'ball':
        return call('POST', '/deliveries', op.ball)
      case 'editBall':
        return call('PUT', `/deliveries/${op.ball.eventId}`, op.ball)
      case 'undo':
        return call('POST', '/undo', { eventId: op.eventId })
      case 'lastBatter':
        return call('PUT', '/last-batter', { playsOn: op.playsOn })
      case 'overs':
        return call('PUT', '/overs', { overs: op.overs, maxOversPerBowler: op.maxOversPerBowler })
      case 'endInnings':
        return call('POST', '/innings/end', {})
      case 'status':
        return call('PUT', '/status', { status: op.status })
    }
  }

  private failed(e: unknown) {
    if (this.closed) return
    const status = e instanceof ApiError ? e.status : 0
    if (e instanceof Locked) this.set({ sync: 'locked' })
    else if (status === 401) this.set({ sync: 'signed-out' })
    else if (e instanceof Conflict || (status >= 400 && status < 500 && status !== 429)) {
      this.set({ sync: 'conflict', problem: (e as Error).message })
    } else {
      this.set({ sync: 'offline' })
      this.retry = setTimeout(this.wake, RETRY_MS)
    }
  }

  // ---- scoring turns ---------------------------------------------------------------------------

  private async lease(takeOver: boolean) {
    try {
      const path = `/api/v1/matches/${this.matchId}/lease?takeOver=${takeOver}`
      this.session = (await api<{ sessionId: string }>('POST', path)).sessionId
      sessionStorage.setItem(this.sessionKey, this.session)
    } catch (e) {
      throw e instanceof ApiError && e.status === 409 ? new Locked(e.message) : e
    }
  }

  private async renew() {
    if (!this.session || this.sending) return
    try {
      await api('PUT', `/api/v1/matches/${this.matchId}/lease`, undefined, { 'X-Scorer-Session': this.session })
    } catch (e) {
      if (!(e instanceof ApiError) || e.status !== 409) return
      this.session = null
      this.wake()
    }
  }

  // ---- storage ---------------------------------------------------------------------------------

  private fetchView = () => api<MatchView>('GET', `/api/v1/matches/${this.matchId}`)

  /** Shows the server's version. Only when nothing of ours is waiting. */
  private async adopt(view: MatchView) {
    this.serverVersion = view.match.version
    this.set({ pending: 0 })
    await this.store(view)
  }

  private store(view: MatchView) {
    this.set({ view })
    const serverVersion = this.serverVersion
    return this.write(async () => (await db()).put('cache', { id: this.matchId, userId: this.userId, view, serverVersion }))
  }

  private replaceQueue(ops: Operation[]) {
    return this.write(async () => {
      const tx = (await db()).transaction('outbox', 'readwrite')
      for (const key of await tx.store.index('matchId').getAllKeys(this.matchId)) void tx.store.delete(key)
      for (const op of ops) void tx.store.add({ matchId: this.matchId, op })
      await tx.done
    })
  }

  /** Runs writes strictly one after another, so the queue keeps the order of play. */
  private write(job: () => Promise<unknown>) {
    this.writes = this.writes.then(job)
    return this.writes
  }
}

class Conflict extends Error {}
class Locked extends Error {}

/** Whether the match already looks the way this step would leave it. */
function shows(view: MatchView, op: Operation): boolean {
  const last = view.innings.at(-1)
  switch (op.type) {
    case 'onField':
      return last?.strikerId === op.strikerId && last.nonStrikerId === op.nonStrikerId && last.bowlerId === op.bowlerId
    case 'endInnings':
      return last?.status === 'COMPLETED'
    case 'status':
      return op.status === 'TIE' ? view.match.resultType === 'TIE' : view.match.status === op.status
    case 'editBall': {
      const saved = view.innings.flatMap((i) => i.deliveries.map((d) => toBall(d, i.id))).find((b) => b.eventId === op.ball.eventId)
      return JSON.stringify(saved) === JSON.stringify(op.ball)
    }
    default:
      // The server recognises repeats of these itself.
      return false
  }
}

/** Matches with steps still waiting to reach the server. */
export async function unsentMatches(userId: string): Promise<MatchView[]> {
  const d = await db()
  const waiting = new Set((await d.getAll('outbox')).map((q) => q.matchId))
  return (await d.getAll('cache')).filter((c) => c.userId === userId && waiting.has(c.id)).map((c) => c.view)
}

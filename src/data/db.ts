import { openDB, type DBSchema, type IDBPDatabase } from 'idb'
import type { Operation } from '../engine/operations'
import type { MatchView } from '../types/match'
import type { Player, Team, Tournament } from '../types/roster'

/** A signed-in match as this device sees it. serverVersion is the last version the server confirmed. */
export interface CachedMatch {
  id: string
  userId: string
  view: MatchView
  serverVersion: number
}

/** A scoring step not yet confirmed by the server. */
export interface QueuedOperation {
  seq?: number
  matchId: string
  op: Operation
}

interface Schema extends DBSchema {
  // What a guest has created.
  players: { key: string; value: Player }
  teams: { key: string; value: Team }
  tournaments: { key: string; value: Tournament }
  matches: { key: string; value: MatchView }
  // A signed-in scorer's safety net for when the signal drops.
  cache: { key: string; value: CachedMatch }
  outbox: { key: number; value: QueuedOperation; indexes: { matchId: string } }
}

let opening: Promise<IDBPDatabase<Schema>> | null = null

export const db = () =>
  (opening ??= openDB<Schema>('cricket-scorer', 1, {
    upgrade(d) {
      d.createObjectStore('players', { keyPath: 'id' })
      d.createObjectStore('teams', { keyPath: 'id' })
      d.createObjectStore('tournaments', { keyPath: 'id' })
      d.createObjectStore('matches', { keyPath: 'match.id' })
      d.createObjectStore('cache', { keyPath: 'id' })
      d.createObjectStore('outbox', { keyPath: 'seq', autoIncrement: true }).createIndex('matchId', 'matchId')
    },
  }))

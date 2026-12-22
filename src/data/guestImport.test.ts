import 'fake-indexeddb/auto'
import { describe, expect, it } from 'vitest'
import { testMatch } from '../engine/testMatch'
import { matchItem } from './guestImport'

describe('importing a guest match', () => {
  it('sends a quick match with its stand-ins', () => {
    const item = matchItem(testMatch({ quick: true, playersPerTeam: 3 }), new Set())
    expect(item.data.quick).toBe(true)
    expect(item.data.teamASquad).toEqual([])
    expect(item.data.teamBSquad).toEqual([])
    expect(item.teamAStandIns).toEqual(['a1', 'a2', 'a3'])
    expect(item.teamBStandIns).toEqual(['b1', 'b2', 'b3'])
  })

  it('sends a full match with its squads and no stand-ins', () => {
    const item = matchItem(testMatch({ playersPerTeam: 3 }), new Set())
    expect(item.data.quick).toBe(false)
    expect(item.data.teamASquad.map((p) => p.playerId)).toEqual(['a1', 'a2', 'a3'])
    expect(item.teamAStandIns).toBeUndefined()
  })
})

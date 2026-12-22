import type { InningsView, MatchView } from '../types/match'
import { engineFor, type Operation } from './operations'

/**
 * A quick match has stand-in players and never asks who bats or bowls. These pick for the scorer:
 * the first players of each side open, the next one in comes in after a wicket, and the first
 * bowler allowed takes each over, which alternates two bowlers.
 */

const playing = (view: MatchView, teamId: string) =>
  (view.teams.find((t) => t.id === teamId)?.players ?? []).filter((p) => !p.substitute).map((p) => p.playerId)

const otherSide = (view: MatchView, teamId: string) => view.teams.find((t) => t.id !== teamId)!.id

/** The start of an innings: players 1 and 2 bat, player 1 of the other side bowls. */
export function quickOpening(view: MatchView, battingTeamId: string): Extract<Operation, { type: 'startInnings' }> {
  const [strikerId, nonStrikerId] = playing(view, battingTeamId)
  const [bowlerId] = playing(view, otherSide(view, battingTeamId))
  return { type: 'startInnings', inningsId: crypto.randomUUID(), strikerId, nonStrikerId, bowlerId }
}

/** Who to bring on now, or null when nobody is missing or the innings is over. */
export function quickOnField(view: MatchView, innings: InningsView): Extract<Operation, { type: 'onField' }> | null {
  if (innings.status !== 'ONGOING') return null
  const engine = engineFor(view, innings)
  if (engine.isComplete) return null
  const fresh = engine.available().filter((id) => id !== innings.strikerId && id !== innings.nonStrikerId)
  let strikerId = innings.strikerId
  let nonStrikerId = innings.nonStrikerId
  if (!strikerId && nonStrikerId && !fresh.length && engine.mayBatAlone(nonStrikerId)) {
    strikerId = nonStrikerId
    nonStrikerId = null
  }
  strikerId ??= fresh.shift() ?? null
  if (!strikerId) return null
  const alone = !fresh.length && engine.mayBatAlone(strikerId)
  if (!nonStrikerId && !alone) nonStrikerId = fresh.shift() ?? null
  const bowlerId = innings.bowlerId ?? playing(view, innings.bowlingTeamId).find((id) => !engine.bowlerProblem(id)) ?? null
  const same = strikerId === innings.strikerId && nonStrikerId === innings.nonStrikerId && bowlerId === innings.bowlerId
  return same ? null : { type: 'onField', strikerId, nonStrikerId, bowlerId }
}

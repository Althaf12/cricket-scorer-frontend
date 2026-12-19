import type { ResultType } from '../types/match'

/** Works out the result, or which side bats next. Mirrors scoring/MatchEngine.java in the backend. */

export interface InningsSummary {
  battingTeamId: string
  bowlingTeamId: string
  runs: number
  wickets: number
  maxWickets: number
  complete: boolean
}

export type Outcome =
  | { kind: 'in-progress' }
  | { kind: 'next'; battingTeamId: string; target: number | null; superOver: boolean }
  | { kind: 'result'; type: ResultType; winnerTeamId: string | null; margin: number }

const result = (type: ResultType, winnerTeamId: string | null, margin: number): Outcome => ({
  kind: 'result',
  type,
  winnerTeamId,
  margin,
})

export function evaluate(firstBattingTeamId: string, innings: InningsSummary[], superOverEnabled: boolean): Outcome {
  const last = innings.at(-1)
  if (!last) return { kind: 'next', battingTeamId: firstBattingTeamId, target: null, superOver: false }
  if (!last.complete) return { kind: 'in-progress' }
  const superOver = innings.length > 2
  if (innings.length % 2 === 1) {
    return { kind: 'next', battingTeamId: last.bowlingTeamId, target: last.runs + 1, superOver }
  }
  const first = innings[innings.length - 2]
  if (last.runs === first.runs) {
    // The side that batted second goes first in the next super over.
    return superOverEnabled
      ? { kind: 'next', battingTeamId: last.battingTeamId, target: null, superOver: true }
      : result('TIE', null, 0)
  }
  const chased = last.runs > first.runs
  const winner = chased ? last.battingTeamId : first.battingTeamId
  if (superOver) return result('SUPER_OVER', winner, 0)
  return chased
    ? result('WICKETS', winner, last.maxWickets - last.wickets)
    : result('RUNS', winner, first.runs - last.runs)
}

export function describeResult(type: ResultType, winner: string | null, margin: number): string {
  switch (type) {
    case 'RUNS':
      return `${winner} won by ${margin} ${margin === 1 ? 'run' : 'runs'}`
    case 'WICKETS':
      return `${winner} won by ${margin} ${margin === 1 ? 'wicket' : 'wickets'}`
    case 'SUPER_OVER':
      return `${winner} won the super over`
    case 'TIE':
      return 'Match tied'
    case 'NO_RESULT':
      return 'No result'
    case 'ABANDONED':
      return 'Match abandoned'
  }
}

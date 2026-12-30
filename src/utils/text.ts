import type { DeliveryView, DismissalType, MatchFormat, MatchInfo, MatchView, Stage } from '../types/match'
import type { BattingStyle, BowlingStyle, PlayerInput, Role } from '../types/roster'

export const FORMATS: Record<MatchFormat, { label: string; overs: number; perBowler: number | null }> = {
  T5: { label: 'T5', overs: 5, perBowler: 1 },
  T10: { label: 'T10', overs: 10, perBowler: 2 },
  T20: { label: 'T20', overs: 20, perBowler: 4 },
  ODI: { label: 'ODI', overs: 50, perBowler: 10 },
  CUSTOM: { label: 'Custom', overs: 6, perBowler: null },
}
export const STAGES: Record<Stage, string> = {
  LEAGUE: 'League', GROUP: 'Group stage', QUARTER_FINAL: 'Quarter-final', SEMI_FINAL: 'Semi-final', FINAL: 'Final', OTHER: 'Other',
}
export const ROLES: Record<Role, string> = {
  BATTER: 'Batter', BOWLER: 'Bowler', ALL_ROUNDER: 'All-rounder', WICKETKEEPER: 'Wicketkeeper',
}
export const BATTING: Record<BattingStyle, string> = { RIGHT_HAND: 'Right-hand bat', LEFT_HAND: 'Left-hand bat' }
export const BOWLING: Record<BowlingStyle, string> = {
  RIGHT_FAST: 'Right-arm fast', RIGHT_MEDIUM: 'Right-arm medium', RIGHT_OFF_SPIN: 'Right-arm off spin', RIGHT_LEG_SPIN: 'Right-arm leg spin',
  LEFT_FAST: 'Left-arm fast', LEFT_MEDIUM: 'Left-arm medium', LEFT_ORTHODOX: 'Left-arm orthodox', LEFT_WRIST_SPIN: 'Left-arm wrist spin',
  NONE: 'Does not bowl',
}
export const DISMISSALS: Record<DismissalType, string> = {
  BOWLED: 'Bowled', CAUGHT: 'Caught', CAUGHT_AND_BOWLED: 'Caught & bowled', LBW: 'LBW', STUMPED: 'Stumped', HIT_WICKET: 'Hit wicket',
  RUN_OUT: 'Run out', OBSTRUCTING_THE_FIELD: 'Obstructing the field', HIT_THE_BALL_TWICE: 'Hit the ball twice',
  RETIRED_HURT: 'Retired hurt', RETIRED_OUT: 'Retired out', TIMED_OUT: 'Timed out',
}

export const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`

export function dateText(iso: string | null): string {
  if (!iso) return ''
  // A date without a time must not shift a day in western time zones.
  const date = new Date(iso.length === 10 ? `${iso}T00:00:00` : iso)
  const year = date.getFullYear() === new Date().getFullYear() ? undefined : 'numeric'
  return date.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year })
}

export const todayIso = () => {
  const now = new Date()
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
}

export const shortTeam = (t: { name: string; shortName: string | null }) =>
  t.shortName || (t.name.length <= 4 ? t.name : t.name.split(/\s+/).map((w) => w[0]).join('').slice(0, 4)).toUpperCase()

/** "T20 · Semi-final · Sat, 4 Jul · Marine Ground" */
export const matchLine = (m: MatchInfo) =>
  [
    // The overs may have been changed during the match, so "T20" alone could be wrong.
    m.matchFormat === 'CUSTOM' ? plural(m.oversPerInnings, 'over')
      : [FORMATS[m.matchFormat].label, m.oversPerInnings !== FORMATS[m.matchFormat].overs && plural(m.oversPerInnings, 'over')].filter(Boolean).join(', '),
    m.stage && m.stage !== 'OTHER' && STAGES[m.stage],
    m.matchNumber && `Match ${m.matchNumber}`,
    dateText(m.matchDate),
    m.venue,
  ].filter(Boolean).join(' · ')

/** Where the match stands, in one line. */
export function situation(view: MatchView): string {
  const { match, teams, innings } = view
  if (match.matchResult) return match.matchResult
  const name = (id: string | null) => teams.find((t) => t.id === id)?.name ?? ''
  const last = innings.at(-1)
  if (!last) return match.tossWinnerId ? tossText(view) : 'Not started'
  if (last.status === 'COMPLETED') return innings.length % 2 === 0 ? 'Scores level: super over next' : 'Innings break'
  const overs = last.superOver ? 1 : match.oversPerInnings
  if (last.target !== null) {
    const balls = overs * match.ballsPerOver - last.legalBalls
    return `${name(last.battingTeamId)} need ${plural(last.target - last.totalRuns, 'run')} from ${plural(balls, 'ball')}`
  }
  return last.superOver ? 'Super over' : tossText(view)
}

export function tossText({ match, teams }: MatchView): string {
  const winner = teams.find((t) => t.id === match.tossWinnerId)
  return winner ? `${winner.name} won the toss and chose to ${match.tossDecision === 'BAT' ? 'bat' : 'bowl'}` : ''
}

/** The few characters shown for a ball: 4, W, 2wd, 1nb, 1lb. */
export function ballLabel(d: DeliveryView): string {
  if (d.dismissalType === 'RETIRED_HURT') return 'Ret'
  const wicket = d.dismissalType ? 'W' : ''
  const run = (n: number, tail: string) => `${wicket}${n}${tail}`
  switch (d.extraType) {
    case 'WIDE': return run(d.extraRuns, 'wd')
    case 'NO_BALL': return run(d.batterRuns + d.extraRuns, 'nb')
    case 'BYE': return run(d.extraRuns, 'b')
    case 'LEG_BYE': return run(d.extraRuns, 'lb')
    case 'PENALTY': return `${d.penaltyRuns}p`
    default: return wicket ? `W${d.batterRuns || ''}` : d.batterRuns ? `${d.batterRuns}` : '•'
  }
}

export function howOut(
  card: { dismissalType: DismissalType | null; bowlerId: string | null; fielderId: string | null },
  name: (id: string | null) => string,
): string {
  const bowler = name(card.bowlerId)
  const fielder = name(card.fielderId)
  switch (card.dismissalType) {
    case null: return 'not out'
    case 'BOWLED': return `b ${bowler}`
    case 'CAUGHT': return fielder ? `c ${fielder} b ${bowler}` : `caught, b ${bowler}`
    case 'CAUGHT_AND_BOWLED': return `c & b ${bowler}`
    case 'LBW': return `lbw b ${bowler}`
    case 'STUMPED': return fielder ? `st ${fielder} b ${bowler}` : `stumped, b ${bowler}`
    case 'HIT_WICKET': return `hit wicket b ${bowler}`
    case 'RUN_OUT': return fielder ? `run out (${fielder})` : 'run out'
    // Hurt or making way for someone else: either way they may bat again.
    case 'RETIRED_HURT': return 'retired not out'
    default: return DISMISSALS[card.dismissalType].toLowerCase()
  }
}

/** One sentence of commentary for a ball. */
export function describeBall(d: DeliveryView, name: (id: string | null) => string, noBallRuns = 1): string {
  const striker = name(d.strikerId)
  if (d.dismissalType === 'RETIRED_HURT') return `${name(d.dismissedPlayerId)} goes off, retired not out`
  if (d.dismissalType === 'RETIRED_OUT' || d.dismissalType === 'TIMED_OUT') {
    return `${name(d.dismissedPlayerId)} is out, ${DISMISSALS[d.dismissalType].toLowerCase()}`
  }
  if (d.extraType === 'PENALTY') return `${plural(d.penaltyRuns, 'penalty run')} to the batting side`
  const parts: string[] = []
  const ran = (n: number) => (d.boundary ? (n === 6 ? 'SIX' : 'FOUR') : n === 0 ? 'no run' : plural(n, 'run'))
  switch (d.extraType) {
    case 'WIDE': parts.push(d.extraRuns > 1 ? `${d.extraRuns} wides` : 'wide'); break
    case 'BYE': parts.push(plural(d.extraRuns, 'bye')); break
    case 'LEG_BYE': parts.push(plural(d.extraRuns, 'leg bye')); break
    case 'NO_BALL': {
      parts.push('no-ball')
      if (d.secondaryExtraType) parts.push(plural(d.extraRuns - noBallRuns, d.secondaryExtraType === 'BYE' ? 'bye' : 'leg bye'))
      else if (d.batterRuns) parts.push(ran(d.batterRuns))
      break
    }
    default: if (!d.dismissalType || d.batterRuns) parts.push(ran(d.batterRuns))
  }
  if (d.dismissalType) {
    const fielder = name(d.fielderId)
    const how = DISMISSALS[d.dismissalType].toLowerCase().replace('lbw', 'LBW')
    const out = [name(d.dismissedPlayerId), how].filter(Boolean).join(' ')
    parts.push(`OUT! ${out}${fielder && d.dismissalType !== 'CAUGHT_AND_BOWLED' ? ` (${fielder})` : ''}`)
  }
  // Quick matches name nobody, so there is no "bowler to batter".
  const who = name(d.bowlerId) && striker ? `${name(d.bowlerId)} to ${striker}: ` : ''
  return who + parts.join(', ')
}

/** Player names by id. A quick match's stand-ins have none: its scoring is team-level only. */
export const namesIn = (view: MatchView) => {
  const names = new Map(view.match.quick ? [] : view.teams.flatMap((t) => t.players.map((p) => [p.playerId, p.name])))
  return (id: string | null) => (id && names.get(id)) || ''
}

export const CUP_FORMATS = { LEAGUE: 'League', KNOCKOUT: 'Knockout', GROUP_KNOCKOUT: 'League, then knockout', CUSTOM: 'Other' }
export const CUP_STATUSES = { PLANNED: 'Upcoming', ONGOING: 'In progress', COMPLETED: 'Finished', CANCELLED: 'Cancelled' }

export const NEW_PLAYER: PlayerInput = {
  fullName: '', displayName: null, profileImageUrl: null, battingStyle: null, bowlingStyle: null, primaryRole: null, jerseyNumber: null,
  dateOfBirth: null, notes: null,
}

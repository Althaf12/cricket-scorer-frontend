/** Shapes shared with the backend. Keep in step with dto/MatchView, MatchRequest and ScoringRequests. */

export type MatchFormat = 'T5' | 'T10' | 'T20' | 'ODI' | 'CUSTOM'
export type MatchStatus = 'PLANNED' | 'ONGOING' | 'PAUSED' | 'COMPLETED' | 'ABANDONED' | 'NO_RESULT'
export type ResultType = 'RUNS' | 'WICKETS' | 'SUPER_OVER' | 'TIE' | 'ABANDONED' | 'NO_RESULT'
export type ExtraType = 'NONE' | 'WIDE' | 'NO_BALL' | 'BYE' | 'LEG_BYE' | 'PENALTY'
export type DismissalType =
  | 'BOWLED' | 'CAUGHT' | 'CAUGHT_AND_BOWLED' | 'LBW' | 'STUMPED' | 'HIT_WICKET' | 'RUN_OUT'
  | 'OBSTRUCTING_THE_FIELD' | 'HIT_THE_BALL_TWICE' | 'RETIRED_HURT' | 'RETIRED_OUT' | 'TIMED_OUT'
export type Stage = 'LEAGUE' | 'GROUP' | 'QUARTER_FINAL' | 'SEMI_FINAL' | 'FINAL' | 'OTHER'
export type BallType = 'LEATHER' | 'TENNIS' | 'SOFT' | 'OTHER'

/** What the match creator chooses. */
interface Conditions {
  title: string | null
  tournamentId: string | null
  stage: Stage | null
  matchNumber: number | null
  matchFormat: MatchFormat
  oversPerInnings: number
  playersPerTeam: number
  maxOversPerBowler: number | null
  ballsPerOver: number
  freeHitEnabled: boolean
  superOverEnabled: boolean
  /** The last batter carries on alone instead of the innings ending. */
  lastManStands: boolean
  /** Scored with team names only: the players are stand-ins (Player 1, Player 2, ...). Fixed at creation. */
  quick: boolean
  wideRuns: number
  noBallRuns: number
  ballType: BallType | null
  venue: string | null
  matchDate: string | null
  tossWinnerId: string | null
  tossDecision: 'BAT' | 'BOWL' | null
}

export interface MatchInfo extends Conditions {
  id: string
  status: MatchStatus
  resultType: ResultType | null
  winnerTeamId: string | null
  matchResult: string | null
  version: number
  createdAt: string
  updatedAt: string | null
}

export interface SquadEntry {
  playerId: string
  captain: boolean
  keeper: boolean
  substitute: boolean
}

export interface MatchRequest extends Conditions {
  teamAId: string
  teamBId: string
  teamASquad: SquadEntry[]
  teamBSquad: SquadEntry[]
}

export interface SquadPlayer extends SquadEntry {
  name: string
  battingOrder: number
}

export interface TeamView {
  id: string
  name: string
  shortName: string | null
  logoUrl: string | null
  players: SquadPlayer[]
}

/** What the scorer enters for one ball. */
export interface BallInput {
  eventId: string
  inningsId: string
  strikerId: string
  /** Null when the last batter is on their own. */
  nonStrikerId: string | null
  bowlerId: string
  batterRuns: number
  boundary: boolean
  extraType: ExtraType
  extraRuns: number
  secondaryExtraType: 'BYE' | 'LEG_BYE' | null
  penaltyRuns: number
  dismissalType: DismissalType | null
  dismissedPlayerId: string | null
  fielderId: string | null
  commentary: string | null
}

export interface DeliveryView extends Omit<BallInput, 'inningsId'> {
  sequenceNumber: number
  overNumber: number
  freeHit: boolean
  countsAsBall: boolean
  wicket: boolean
  timestamp: string | null
}

export interface InningsView {
  id: string
  inningsNumber: number
  battingTeamId: string
  bowlingTeamId: string
  status: 'ONGOING' | 'COMPLETED'
  superOver: boolean
  /** Whether the last batter carries on alone in this innings. Missing in matches stored before it was kept here. */
  lastManStands?: boolean
  target: number | null
  totalRuns: number
  wicketsLost: number
  legalBalls: number
  strikerId: string | null
  nonStrikerId: string | null
  bowlerId: string | null
  deliveries: DeliveryView[]
}

/** In lists, teams have no players and innings have no deliveries. Team A is always first. */
export interface MatchView {
  match: MatchInfo
  teams: TeamView[]
  innings: InningsView[]
}

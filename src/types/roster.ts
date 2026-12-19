/** Shapes shared with the backend. Keep in step with PlayerDto, TeamDto, TournamentDto and PlayerStats. */

export type BattingStyle = 'RIGHT_HAND' | 'LEFT_HAND'
export type BowlingStyle =
  | 'RIGHT_FAST' | 'RIGHT_MEDIUM' | 'RIGHT_OFF_SPIN' | 'RIGHT_LEG_SPIN'
  | 'LEFT_FAST' | 'LEFT_MEDIUM' | 'LEFT_ORTHODOX' | 'LEFT_WRIST_SPIN' | 'NONE'
export type Role = 'BATTER' | 'BOWLER' | 'ALL_ROUNDER' | 'WICKETKEEPER'

export interface PlayerInput {
  fullName: string
  displayName: string | null
  profileImageUrl: string | null
  battingStyle: BattingStyle | null
  bowlingStyle: BowlingStyle | null
  primaryRole: Role | null
  jerseyNumber: string | null
  dateOfBirth: string | null
  notes: string | null
}

export interface Player extends PlayerInput {
  id: string
  createdAt: string
}

export interface TeamInput {
  name: string
  shortName: string | null
  description: string | null
  logoUrl: string | null
  homeGround: string | null
}

export interface Member {
  playerId: string
  captain: boolean
  viceCaptain: boolean
  keeper: boolean
}

export interface Team extends TeamInput {
  id: string
  players: Member[]
  createdAt: string
}

export interface TournamentInput {
  name: string
  description: string | null
  logoUrl: string | null
  startDate: string | null
  endDate: string | null
  venue: string | null
  format: string | null
  status: string | null
  pointsWin: number
  pointsTie: number
  pointsNoResult: number
  pointsLoss: number
}

export interface Tournament extends TournamentInput {
  id: string
  teamIds: string[]
  createdAt: string
}

/** Overs are given in balls so no precision is lost. */
export interface Standing {
  teamId: string
  teamName: string
  played: number
  won: number
  lost: number
  tied: number
  noResult: number
  points: number
  runsFor: number
  ballsFor: number
  runsAgainst: number
  ballsAgainst: number
  netRunRate: number
}

/** Averages and rates are null when undefined. Super overs are excluded. */
export interface PlayerStats {
  matches: number
  batting: {
    innings: number
    notOuts: number
    runs: number
    balls: number
    fours: number
    sixes: number
    fifties: number
    hundreds: number
    highScore: number
    highScoreNotOut: boolean
    average: number | null
    strikeRate: number | null
  }
  bowling: {
    innings: number
    legalBalls: number
    runs: number
    wickets: number
    maidens: number
    bestWickets: number
    bestRuns: number
    average: number | null
    economy: number | null
    strikeRate: number | null
  }
  fielding: { catches: number; stumpings: number; runOuts: number }
  recent: Appearance[]
}

export interface Appearance {
  matchId: string
  matchDate: string | null
  opponent: string
  runs: number | null
  balls: number | null
  out: boolean
  wickets: number | null
  runsConceded: number | null
}

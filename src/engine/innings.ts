import type { BallInput, DismissalType } from '../types/match'

/**
 * Replays an innings ball by ball, enforcing the laws.
 * Mirrors scoring/InningsEngine.java in the backend; both must pass the shared scoring fixtures.
 */

export class RuleViolation extends Error {}

/**
 * Playing conditions for one innings. maxOversPerBowler is null when there is no limit. With
 * lastManStands the last batter carries on alone, so maxWickets is the whole side.
 */
export interface Rules {
  overs: number
  ballsPerOver: number
  maxWickets: number
  maxOversPerBowler: number | null
  freeHit: boolean
  wideRuns: number
  noBallRuns: number
  lastManStands: boolean
}

/** One over, two wickets, any bowler. */
export const superOverRules = (r: Rules): Rules => ({
  ...r,
  overs: 1,
  maxWickets: Math.min(2, r.maxWickets),
  maxOversPerBowler: null,
})

export type Ball = Omit<BallInput, 'eventId' | 'inningsId' | 'commentary'>

export interface BattingCard {
  playerId: string
  runs: number
  balls: number
  fours: number
  sixes: number
  out: boolean
  /** Set for dismissals and for RETIRED_HURT; cleared if a retired batter returns. */
  dismissalType: DismissalType | null
  bowlerId: string | null
  fielderId: string | null
}

export interface BowlingCard {
  playerId: string
  legalBalls: number
  runs: number
  wickets: number
  maidens: number
  wides: number
  noBalls: number
  dots: number
  oversTouched: Set<number>
}

/** Facts about an event that the engine works out. */
export interface Applied {
  overNumber: number
  countsAsBall: boolean
  freeHit: boolean
  wicket: boolean
}

export interface FallOfWicket {
  wicket: number
  runs: number
  legalBalls: number
  playerId: string
}

const NOT_A_BALL: readonly string[] = ['RETIRED_HURT', 'RETIRED_OUT', 'TIMED_OUT']
const ANYTIME: readonly string[] = ['RUN_OUT', 'OBSTRUCTING_THE_FIELD', 'HIT_THE_BALL_TWICE']
const ON_WIDE: readonly string[] = ['RUN_OUT', 'OBSTRUCTING_THE_FIELD', 'STUMPED', 'HIT_WICKET']
const ON_FREE_HIT_WIDE: readonly string[] = ['RUN_OUT', 'OBSTRUCTING_THE_FIELD']
const EXTRA_TYPES: readonly string[] = ['NONE', 'WIDE', 'NO_BALL', 'BYE', 'LEG_BYE', 'PENALTY']
export const BOWLER_WICKETS: readonly string[] = ['BOWLED', 'CAUGHT', 'CAUGHT_AND_BOWLED', 'LBW', 'STUMPED', 'HIT_WICKET']
export const EITHER_BATTER: readonly string[] = ['RUN_OUT', 'OBSTRUCTING_THE_FIELD', ...NOT_A_BALL]
/** Most common first. */
export const ALL_DISMISSALS: readonly DismissalType[] = [
  'BOWLED', 'CAUGHT', 'CAUGHT_AND_BOWLED', 'LBW', 'RUN_OUT', 'STUMPED', 'HIT_WICKET',
  'OBSTRUCTING_THE_FIELD', 'HIT_THE_BALL_TWICE', 'RETIRED_HURT', 'RETIRED_OUT', 'TIMED_OUT',
]
const MAX_BATTER_RUNS = 8
const MAX_EXTRA_RUNS = 20

/** A retirement or time-out: recorded like a ball, but nothing was bowled. */
export const isEvent = (how: DismissalType | null) => how !== null && NOT_A_BALL.includes(how)

/** Whether a dismissal is possible on this kind of delivery. */
export function dismissalAllowed(how: DismissalType, extraType: Ball['extraType'], freeHit: boolean): boolean {
  if (isEvent(how)) return extraType === 'NONE'
  switch (extraType) {
    case 'NONE':
      return !freeHit || ANYTIME.includes(how)
    case 'WIDE':
      return (freeHit ? ON_FREE_HIT_WIDE : ON_WIDE).includes(how)
    case 'PENALTY':
      return false
    default:
      return ANYTIME.includes(how)
  }
}

function check(ok: boolean, message: string): asserts ok {
  if (!ok) throw new RuleViolation(message)
}

const within = (n: number, max: number) => Number.isInteger(n) && n >= 0 && n <= max

export class InningsEngine {
  runs = 0
  wickets = 0
  legalBalls = 0
  /** Including one with only a wide so far. The innings cannot be cut to fewer. */
  oversBegun = 0
  /** Null when a new batter must come to this end, or nobody is left to. */
  strikerId: string | null = null
  nonStrikerId: string | null = null
  /** Null at the start of an over. */
  bowlerId: string | null = null
  freeHitNext = false
  readonly dismissed = new Set<string>()
  readonly batting = new Map<string, BattingCard>()
  readonly bowling = new Map<string, BowlingCard>()
  readonly fallOfWickets: FallOfWicket[] = []
  readonly applied: Applied[] = []
  private lastOverBowlerId: string | null = null
  private overBowlerRuns = 0
  private readonly overBowlers = new Set<string>()

  /** fieldingIds also contains substitutes, who may field but not bowl. */
  constructor(
    readonly rules: Rules,
    private readonly battingIds: string[],
    private readonly bowlingIds: string[],
    private readonly fieldingIds: string[],
    readonly target: number | null,
  ) {}

  replay(balls: Ball[]): this {
    balls.forEach((b) => this.apply(b))
    return this
  }

  /** Validates before changing anything, so a rejected ball leaves the innings untouched. */
  apply(ball: Ball): Applied {
    const { rules } = this
    const event = isEvent(ball.dismissalType)
    // A batter may have gone off after the over that a shortened innings now ends with.
    check(!this.isComplete || (event && !this.isWonOrAllOut), 'This innings is already complete')
    const delivered = !event && ball.extraType !== 'PENALTY'
    const legal = delivered && ball.extraType !== 'WIDE' && ball.extraType !== 'NO_BALL'
    const freeHit = delivered && this.freeHitNext

    this.checkPair(ball.strikerId, ball.nonStrikerId)
    if (delivered) this.checkBowler(ball.bowlerId)
    this.checkRuns(ball, event)
    this.checkDismissal(ball, event, freeHit)

    const over = Math.floor(this.legalBalls / rules.ballsPerOver)
    this.strikerId = ball.strikerId
    this.nonStrikerId = ball.nonStrikerId
    const striker = this.enter(ball.strikerId)
    const alone = ball.nonStrikerId === null
    if (ball.nonStrikerId !== null) this.enter(ball.nonStrikerId)

    if (!event) this.oversBegun = over + 1
    this.runs += ball.batterRuns + ball.extraRuns + ball.penaltyRuns
    striker.runs += ball.batterRuns
    if (ball.boundary) {
      if (ball.batterRuns === 4) striker.fours++
      else striker.sixes++
    }
    if (delivered) {
      if (ball.extraType !== 'WIDE') striker.balls++
      this.applyToBowler(ball, legal, over)
      if (legal) this.legalBalls++
      if (rules.freeHit) {
        if (ball.extraType === 'NO_BALL') this.freeHitNext = true
        else if (legal) this.freeHitNext = false
      }
      if (!alone && runsRan(ball, rules) % 2 !== 0) this.swapEnds()
    }

    const wicket = this.applyDismissal(ball)

    if (legal && this.legalBalls % rules.ballsPerOver === 0) {
      if (this.overBowlers.size === 1 && this.overBowlerRuns === 0) this.bowling.get(this.bowlerId!)!.maidens++
      this.lastOverBowlerId = this.bowlerId
      this.bowlerId = null
      this.overBowlers.clear()
      this.overBowlerRuns = 0
      if (!alone) this.swapEnds()
    }
    // The last batter always takes strike.
    if (this.strikerId === null && this.nonStrikerId !== null && this.mayBatAlone(this.nonStrikerId)) this.swapEnds()
    const result = { overNumber: over, countsAsBall: legal, freeHit, wicket }
    this.applied.push(result)
    return result
  }

  /** Whether everyone else is out or has retired hurt, and the match lets the last batter carry on. */
  mayBatAlone(batter: string): boolean {
    return this.rules.lastManStands && this.battingIds.every(
      (id) => id === batter || this.dismissed.has(id) || this.batting.get(id)?.dismissalType === 'RETIRED_HURT',
    )
  }

  /**
   * Both must be available to bat, and anyone already in and not out must still be there.
   * nonStriker is null when the last batter is on their own.
   */
  checkPair(striker: string | null, nonStriker: string | null): void {
    check(!!striker && (!!nonStriker || this.rules.lastManStands), 'Choose both batters')
    check(!!nonStriker || this.mayBatAlone(striker), 'Only the last batter can bat alone')
    check(striker !== nonStriker, 'The two batters must be different players')
    for (const id of nonStriker ? [striker, nonStriker] : [striker]) {
      check(this.battingIds.includes(id), 'That batter is not in the batting side')
      check(!this.dismissed.has(id), 'That batter is already out')
    }
    for (const survivor of [this.strikerId, this.nonStrikerId]) {
      check(survivor === null || survivor === striker || survivor === nonStriker, 'A batter who is not out cannot be replaced')
    }
  }

  checkBowler(bowler: string | null): void {
    check(!!bowler, 'Choose a bowler')
    check(this.bowlingIds.includes(bowler), 'That bowler is not in the bowling side')
    check(bowler !== this.lastOverBowlerId, 'A bowler cannot bowl two overs in a row')
    const card = this.bowling.get(bowler)
    const limit = this.rules.maxOversPerBowler
    if (!card || limit === null) return
    const over = Math.floor(this.legalBalls / this.rules.ballsPerOver)
    check(card.oversTouched.has(over) || card.oversTouched.size < limit, 'That bowler has no overs left')
  }

  /** Why this player cannot bowl now, or null if they can. */
  bowlerProblem(id: string): string | null {
    try {
      this.checkBowler(id)
      return null
    } catch (e) {
      return (e as Error).message
    }
  }

  /** Batters who could come in now. */
  available(): string[] {
    return this.battingIds.filter((id) => !this.dismissed.has(id) && id !== this.strikerId && id !== this.nonStrikerId)
  }

  private checkRuns(ball: Ball, event: boolean): void {
    const { rules } = this
    const type = ball.extraType
    check(EXTRA_TYPES.includes(type), 'Unknown type of extra')
    check(within(ball.batterRuns, MAX_BATTER_RUNS), 'Bat runs are out of range')
    check(within(ball.extraRuns, MAX_EXTRA_RUNS), 'Extra runs are out of range')
    check(within(ball.penaltyRuns, MAX_EXTRA_RUNS), 'Penalty runs are out of range')
    check(!ball.boundary || ball.batterRuns === 4 || ball.batterRuns === 6, 'A boundary must be worth 4 or 6')
    check(ball.secondaryExtraType === null || type === 'NO_BALL', 'Only a no-ball can also have byes or leg byes')
    if (event) {
      check(type === 'NONE' && ball.batterRuns + ball.extraRuns + ball.penaltyRuns === 0, 'No runs can be scored on this event')
      return
    }
    switch (type) {
      case 'NONE':
        check(ball.extraRuns === 0, 'Extra runs need a type of extra')
        break
      case 'WIDE':
        check(ball.batterRuns === 0 && ball.extraRuns >= rules.wideRuns, 'A wide scores extras only')
        break
      case 'NO_BALL':
        if (ball.secondaryExtraType === null) {
          check(ball.extraRuns === rules.noBallRuns, 'Runs beyond the no-ball must be bat runs or byes')
        } else {
          check(ball.batterRuns === 0 && ball.extraRuns > rules.noBallRuns, 'Byes on a no-ball cannot be combined with bat runs')
        }
        break
      case 'PENALTY':
        check(ball.batterRuns === 0 && ball.extraRuns === 0 && ball.penaltyRuns > 0, 'A penalty needs penalty runs only')
        break
      default:
        check(ball.batterRuns === 0 && ball.extraRuns >= 1, 'Byes need at least one run')
    }
  }

  private checkDismissal(ball: Ball, event: boolean, freeHit: boolean): void {
    const how = ball.dismissalType
    const who = ball.dismissedPlayerId
    if (how === null) {
      check(who === null, 'Choose how the batter was out')
      return
    }
    check(ALL_DISMISSALS.includes(how), 'Unknown type of dismissal')
    check(who !== null && (who === ball.strikerId || who === ball.nonStrikerId), 'The player out must be one of the two batters')
    check(EITHER_BATTER.includes(how) || who === ball.strikerId, 'Only the striker can be out that way')
    check(ball.fielderId === null || this.fieldingIds.includes(ball.fielderId), 'That fielder is not in the bowling side')
    if (event) return
    check(
      dismissalAllowed(how, ball.extraType, freeHit),
      freeHit ? 'That dismissal is not possible on a free hit' : 'That dismissal is not possible on this delivery',
    )
    check(!BOWLER_WICKETS.includes(how) || ball.batterRuns === 0, 'No bat runs can be scored on that dismissal')
  }

  private applyToBowler(ball: Ball, legal: boolean, over: number): void {
    const id = ball.bowlerId
    this.bowlerId = id
    let card = this.bowling.get(id)
    if (!card) {
      card = { playerId: id, legalBalls: 0, runs: 0, wickets: 0, maidens: 0, wides: 0, noBalls: 0, dots: 0, oversTouched: new Set() }
      this.bowling.set(id, card)
    }
    card.oversTouched.add(over)
    this.overBowlers.add(id)
    let charged = ball.batterRuns
    if (ball.extraType === 'WIDE') {
      charged += ball.extraRuns
      card.wides++
    } else if (ball.extraType === 'NO_BALL') {
      charged += this.rules.noBallRuns
      card.noBalls++
    }
    card.runs += charged
    this.overBowlerRuns += charged
    if (legal) {
      card.legalBalls++
      if (charged === 0) card.dots++
    }
    if (ball.dismissalType !== null && BOWLER_WICKETS.includes(ball.dismissalType)) card.wickets++
  }

  /** Vacates the dismissed batter's end. Returns whether a wicket fell. */
  private applyDismissal(ball: Ball): boolean {
    const how = ball.dismissalType
    if (how === null) return false
    const who = ball.dismissedPlayerId!
    const card = this.batting.get(who)!
    card.dismissalType = how
    card.bowlerId = BOWLER_WICKETS.includes(how) ? ball.bowlerId : null
    card.fielderId = ball.fielderId
    if (who === this.strikerId) this.strikerId = null
    else this.nonStrikerId = null
    if (how === 'RETIRED_HURT') return false
    card.out = true
    this.dismissed.add(who)
    this.wickets++
    this.fallOfWickets.push({ wicket: this.wickets, runs: this.runs, legalBalls: this.legalBalls, playerId: who })
    return true
  }

  private enter(id: string): BattingCard {
    let card = this.batting.get(id)
    if (!card) {
      card = { playerId: id, runs: 0, balls: 0, fours: 0, sixes: 0, out: false, dismissalType: null, bowlerId: null, fielderId: null }
      this.batting.set(id, card)
    }
    if (card.dismissalType === 'RETIRED_HURT') {
      card.dismissalType = null
      card.fielderId = null
    }
    return card
  }

  private swapEnds(): void {
    const held = this.strikerId
    this.strikerId = this.nonStrikerId
    this.nonStrikerId = held
  }

  get isComplete(): boolean {
    const { rules } = this
    return this.applied.length > 0 && (this.isWonOrAllOut || this.legalBalls >= rules.overs * rules.ballsPerOver)
  }

  private get isWonOrAllOut(): boolean {
    return (this.target !== null && this.runs >= this.target) || this.wickets >= this.rules.maxWickets
  }
}

/** Runs the batters physically ran, which decide who is on strike. */
function runsRan(ball: Ball, rules: Rules): number {
  const bat = ball.boundary ? 0 : ball.batterRuns
  switch (ball.extraType) {
    case 'WIDE':
      return ball.extraRuns - rules.wideRuns
    case 'NO_BALL':
      return bat + ball.extraRuns - rules.noBallRuns
    case 'BYE':
    case 'LEG_BYE':
      return ball.extraRuns
    default:
      return bat
  }
}

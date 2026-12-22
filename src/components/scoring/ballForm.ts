import { ALL_DISMISSALS, dismissalAllowed, EITHER_BATTER, isEvent } from '../../engine/innings'
import type { BallInput, DismissalType, ExtraType } from '../../types/match'

/** How a ball is entered on screen: one number of runs, whose meaning depends on the kind of delivery. */
export interface BallForm {
  extraType: ExtraType
  runs: number
  boundary: boolean
  /** On a no-ball: whether the runs came off the bat or were byes. */
  noBallRuns: 'BAT' | 'BYE' | 'LEG_BYE'
  dismissalType: DismissalType | null
  outId: string | null
  fielderId: string | null
  strikerId: string
  nonStrikerId: string | null
  bowlerId: string
  commentary: string
}

interface Conditions {
  wideRuns: number
  noBallRuns: number
}

export function toForm(b: Omit<BallInput, 'inningsId'>, c: Conditions): BallForm {
  return {
    extraType: b.extraType,
    runs: {
      NONE: b.batterRuns,
      WIDE: b.extraRuns - c.wideRuns,
      NO_BALL: b.batterRuns + b.extraRuns - c.noBallRuns,
      BYE: b.extraRuns,
      LEG_BYE: b.extraRuns,
      PENALTY: b.penaltyRuns,
    }[b.extraType],
    boundary: b.boundary,
    noBallRuns: b.secondaryExtraType ?? 'BAT',
    dismissalType: b.dismissalType,
    outId: b.dismissedPlayerId,
    fielderId: b.fielderId,
    strikerId: b.strikerId,
    nonStrikerId: b.nonStrikerId,
    bowlerId: b.bowlerId,
    commentary: b.commentary ?? '',
  }
}

export function fromForm(f: BallForm, ids: { eventId: string; inningsId: string }, c: Conditions): BallInput {
  const event = isEvent(f.dismissalType)
  const extraType = event ? 'NONE' : f.extraType
  const runs = event ? 0 : f.runs
  const offBat = extraType === 'NONE' || (extraType === 'NO_BALL' && (f.noBallRuns === 'BAT' || runs === 0))
  const batterRuns = offBat ? runs : 0
  return {
    ...ids,
    strikerId: f.strikerId,
    nonStrikerId: f.nonStrikerId,
    bowlerId: f.bowlerId,
    batterRuns,
    boundary: f.boundary && (batterRuns === 4 || batterRuns === 6),
    extraType,
    extraRuns: { NONE: 0, WIDE: c.wideRuns + runs, NO_BALL: c.noBallRuns + (offBat ? 0 : runs), BYE: runs, LEG_BYE: runs, PENALTY: 0 }[extraType],
    secondaryExtraType: extraType === 'NO_BALL' && !offBat && f.noBallRuns !== 'BAT' ? f.noBallRuns : null,
    penaltyRuns: extraType === 'PENALTY' ? runs : 0,
    dismissalType: f.dismissalType,
    dismissedPlayerId: f.dismissalType && (EITHER_BATTER.includes(f.dismissalType) ? f.outId : f.strikerId),
    fielderId: f.dismissalType && needsFielder(f.dismissalType) ? f.fielderId : null,
    commentary: f.commentary.trim() || null,
  }
}

export const DELIVERY_TYPES: readonly ExtraType[] = ['NONE', 'WIDE', 'NO_BALL', 'BYE', 'LEG_BYE', 'PENALTY']

/** Dismissals that need a named batter, so a quick match (stand-in players) never offers them. */
const NAMED_ONLY: readonly DismissalType[] = ['RETIRED_HURT', 'RETIRED_OUT', 'TIMED_OUT']

/** The dismissals possible on this ball. Recording a wicket never offers a penalty delivery. */
export function wicketChoices({ freeHit, quick, mode }: { freeHit: boolean; quick: boolean; mode: 'wicket' | 'edit' }): DismissalType[] {
  return ALL_DISMISSALS.filter((d) =>
    !(quick && NAMED_ONLY.includes(d))
    && DELIVERY_TYPES.some((type) => dismissalAllowed(d, type, freeHit) && (mode === 'edit' || type !== 'PENALTY')),
  )
}

const KEEPS_RUNS: readonly string[] = ['RUN_OUT', 'OBSTRUCTING_THE_FIELD', 'HIT_THE_BALL_TWICE']

/** The form after choosing how the batter was out (or not out). Either batter defaults to the striker. */
export function chooseDismissal(form: BallForm, next: DismissalType | null, freeHit: boolean, keeperId: string | null): BallForm {
  const keepsRuns = next === null || KEEPS_RUNS.includes(next)
  return {
    ...form,
    dismissalType: next,
    extraType: next && !dismissalAllowed(next, form.extraType, freeHit) ? 'NONE' : form.extraType,
    runs: keepsRuns ? form.runs : 0,
    boundary: keepsRuns && form.boundary,
    outId: next && (EITHER_BATTER.includes(next) ? form.outId ?? form.strikerId : form.strikerId),
    fielderId: next === 'STUMPED' ? keeperId : null,
  }
}

export const needsFielder = (how: DismissalType) => how === 'CAUGHT' || how === 'STUMPED' || how === 'RUN_OUT'

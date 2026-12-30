import type { BallInput, DeliveryView, InningsView, MatchInfo, MatchView, ResultType } from '../types/match'
import { InningsEngine, RuleViolation, superOverRules, type Rules } from './innings'
import { describeResult, evaluate, type InningsSummary, type Outcome } from './match'

/**
 * Everything a scorer can do to a match, as pure functions on MatchView. Mirrors ScoringService.java
 * in the backend, so a signed-in scorer sees the result before the server answers.
 */

export type Operation =
  | { type: 'startInnings'; inningsId: string; strikerId: string; nonStrikerId: string; bowlerId: string }
  /** nonStrikerId is null when the last batter is on their own. */
  | { type: 'onField'; strikerId: string; nonStrikerId: string | null; bowlerId: string | null }
  | { type: 'ball'; ball: BallInput }
  | { type: 'editBall'; ball: BallInput }
  /** eventId is the ball to remove; null removes an innings that has no balls yet. */
  | { type: 'undo'; eventId: string | null }
  | { type: 'endInnings' }
  /** Whether the last batter carries on alone, in every innings. Settled by the first. */
  | { type: 'lastBatter'; playsOn: boolean }
  /** A new length for both innings, and the most one bowler may bowl. Only until the second innings starts. */
  | { type: 'overs'; overs: number; maxOversPerBowler: number | null }
  | { type: 'status'; status: 'PAUSED' | 'ONGOING' | 'ABANDONED' | 'NO_RESULT' | 'TIE' }

export const lastBatterPlaysOn = (match: MatchInfo, i?: InningsView): boolean => !!(i?.lastManStands ?? match.lastManStands)

/** The rules of an innings, or of one still to start. */
export function rulesFor(view: MatchView, superOver: boolean, innings?: InningsView): Rules {
  const m = view.match
  const lastManStands = lastBatterPlaysOn(m, innings)
  const rules: Rules = {
    overs: m.oversPerInnings,
    ballsPerOver: m.ballsPerOver,
    maxWickets: m.playersPerTeam - (lastManStands ? 0 : 1),
    maxOversPerBowler: m.maxOversPerBowler,
    freeHit: m.freeHitEnabled,
    wideRuns: m.wideRuns,
    noBallRuns: m.noBallRuns,
    lastManStands,
  }
  return superOver ? superOverRules(rules) : rules
}

/** Whether nobody has to come in before the next ball. The last batter may be on their own. */
export const battersReady = (view: MatchView, i: InningsView): boolean =>
  !!i.strikerId && (!!i.nonStrikerId || engineFor(view, i).mayBatAlone(i.strikerId))

/** An engine that has replayed the innings, or only its first `count` balls. */
export function engineFor(view: MatchView, innings: InningsView, count = innings.deliveries.length): InningsEngine {
  const side = (id: string) => view.teams.find((t) => t.id === id)?.players ?? []
  const playing = (id: string) => side(id).filter((p) => !p.substitute).map((p) => p.playerId)
  return new InningsEngine(
    rulesFor(view, innings.superOver, innings),
    playing(innings.battingTeamId),
    playing(innings.bowlingTeamId),
    side(innings.bowlingTeamId).map((p) => p.playerId),
    innings.target,
  ).replay(innings.deliveries.slice(0, count))
}

export function outcomeOf(view: MatchView): Outcome {
  return evaluate(firstBattingTeam(view), view.innings.map((i) => summary(view, i)), view.match.superOverEnabled)
}

/** Throws RuleViolation if the operation is not possible. Never changes its input. */
export function applyOperation(current: MatchView, op: Operation): MatchView {
  const view = structuredClone(current)
  const last = view.innings.at(-1)

  switch (op.type) {
    case 'startInnings': {
      if (view.innings.some((i) => i.id === op.inningsId)) return current
      requireOpen(view)
      if (view.teams.some((t) => t.players.length === 0)) throw new RuleViolation('Pick both sides before starting')
      if (!view.match.tossWinnerId) throw new RuleViolation('Record the toss before starting')
      const due = outcomeOf(view)
      if (due.kind !== 'next') throw new RuleViolation('No innings is due to start')
      const innings: InningsView = {
        id: op.inningsId,
        inningsNumber: view.innings.length + 1,
        battingTeamId: due.battingTeamId,
        bowlingTeamId: otherTeam(view, due.battingTeamId),
        status: 'ONGOING',
        superOver: due.superOver,
        lastManStands: lastBatterPlaysOn(view.match),
        target: due.target,
        totalRuns: 0,
        wicketsLost: 0,
        legalBalls: 0,
        strikerId: null,
        nonStrikerId: null,
        bowlerId: null,
        deliveries: [],
      }
      setOnField(view, innings, op.strikerId, op.nonStrikerId, op.bowlerId)
      view.innings.push(innings)
      return commit(view)
    }
    case 'onField':
      requireOpen(view)
      setOnField(view, openInnings(view), op.strikerId, op.nonStrikerId, op.bowlerId)
      return commit(view)
    case 'ball': {
      if (hasBall(view, op.ball.eventId)) return current
      requireOpen(view)
      const innings = openInnings(view)
      if (innings.id !== op.ball.inningsId) throw new RuleViolation('That innings is not in progress')
      const engine = engineFor(view, innings)
      engine.apply(op.ball)
      innings.deliveries.push(toDelivery(op.ball, innings.deliveries.length + 1))
      takeOnField(innings, engine)
      return commit(view)
    }
    case 'editBall': {
      const innings = view.innings.find((i) => i.deliveries.some((d) => d.eventId === op.ball.eventId))
      if (!innings) throw new RuleViolation('That ball no longer exists')
      const at = innings.deliveries.findIndex((d) => d.eventId === op.ball.eventId)
      const old = innings.deliveries[at]
      innings.deliveries[at] = { ...toDelivery(op.ball, old.sequenceNumber), timestamp: old.timestamp }
      recomputeKeepingPlayers(view, innings)
      return commit(view)
    }
    case 'undo': {
      if (op.eventId && !hasBall(view, op.eventId)) return current
      if (!last) throw new RuleViolation('There is nothing to undo')
      const ball = last.deliveries.at(-1)
      if ((ball?.eventId ?? null) !== op.eventId) throw new RuleViolation('That is no longer the last ball')
      if (!ball) {
        view.innings.pop()
        return commit(view)
      }
      last.deliveries.pop()
      last.status = 'ONGOING'
      last.strikerId = ball.strikerId
      last.nonStrikerId = ball.nonStrikerId
      last.bowlerId = ball.bowlerId
      return commit(view)
    }
    case 'endInnings':
      requireOpen(view)
      openInnings(view).status = 'COMPLETED'
      return commit(view)
    case 'lastBatter': {
      if (lastBatterPlaysOn(view.match, last) === op.playsOn) return current
      requireNotCalledOff(view)
      if (view.innings.length > 1) throw new RuleViolation('The first innings decides whether the last batter plays on')
      if (!last) {
        view.match.lastManStands = op.playsOn
        return touch(view)
      }
      if (!op.playsOn && last.deliveries.some((d) => !d.nonStrikerId)) {
        throw new RuleViolation('The last batter has already faced a ball')
      }
      // An innings the scorer closed stays closed; one that reached its end is judged again.
      if (reachedItsEnd(view, last)) last.status = 'ONGOING'
      view.match.lastManStands = last.lastManStands = op.playsOn
      recomputeKeepingPlayers(view, last)
      return commit(view)
    }
    case 'overs': {
      const { match } = view
      if (match.oversPerInnings === op.overs && match.maxOversPerBowler === op.maxOversPerBowler) return current
      requireNotCalledOff(view)
      checkOvers(view, op.overs, op.maxOversPerBowler)
      // An innings that had used up its overs may go on. One the scorer closed stays closed.
      if (last?.status === 'COMPLETED' && reachedItsEnd(view, last)) last.status = 'ONGOING'
      match.oversPerInnings = op.overs
      match.maxOversPerBowler = op.maxOversPerBowler
      if (!last) return touch(view)
      // Whoever was chosen for the next ball is not needed when there is none, and a bowler may have no
      // overs left under the new limit.
      const engine = engineFor(view, last)
      if (engine.isComplete) takeOnField(last, engine)
      else if (last.bowlerId && engine.bowlerProblem(last.bowlerId)) last.bowlerId = null
      return commit(view)
    }
    case 'status':
      return changeStatus(view, op.status)
  }
}

export const MAX_OVERS = 50

/** The shortest the innings can become, and the most overs any bowler has bowled so far. */
export function oversSoFar(view: MatchView): { fewest: number; byOneBowler: number } {
  const first = view.innings[0]
  if (!first) return { fewest: 1, byOneBowler: 0 }
  const engine = engineFor(view, first)
  return {
    fewest: Math.max(1, engine.oversBegun),
    byOneBowler: Math.max(0, ...[...engine.bowling.values()].map((c) => c.oversTouched.size)),
  }
}

/** The lowest limit per bowler that still covers this many overs and fits what was already bowled. */
export const lowestBowlerLimit = (view: MatchView, overs: number): number =>
  Math.max(oversSoFar(view).byOneBowler, Math.ceil(overs / view.match.playersPerTeam))

/** The same share of the innings per bowler as before, or null when there is no limit. */
export function suggestedBowlerLimit(view: MatchView, overs: number): number | null {
  const { maxOversPerBowler, oversPerInnings } = view.match
  return maxOversPerBowler && Math.max(lowestBowlerLimit(view, overs), Math.ceil((maxOversPerBowler * overs) / oversPerInnings))
}

function checkOvers(view: MatchView, overs: number, limit: number | null): void {
  if (view.innings.length > 1) throw new RuleViolation('The overs can only be changed before the second innings starts')
  const whole = (n: number) => Number.isInteger(n) && n >= 1 && n <= MAX_OVERS
  if (!whole(overs)) throw new RuleViolation('Overs must be between 1 and 50')
  if (overs < oversSoFar(view).fewest) throw new RuleViolation('More overs than that have already been bowled')
  if (limit === null) return
  if (!whole(limit)) throw new RuleViolation('Overs per bowler must be between 1 and 50')
  if (limit * view.match.playersPerTeam < overs) throw new RuleViolation('The bowlers cannot cover all the overs with that limit')
  if (limit < oversSoFar(view).byOneBowler) throw new RuleViolation('A bowler has already bowled more overs than that')
}

/**
 * The steps that put this pair in, in place of whoever is batting now. Those who go off retire not out,
 * so they may come back. Somebody who was only just picked and has not batted simply makes way.
 */
export function switchBatters(view: MatchView, strikerId: string, nonStrikerId: string | null): Operation[] {
  const innings = openInnings(view)
  if (innings.strikerId === strikerId && innings.nonStrikerId === nonStrikerId) return []
  const { bowlerId } = innings
  if (!bowlerId) throw new RuleViolation('Choose a bowler')
  const engine = engineFor(view, innings)
  const settled = (id: string | null) => (id !== null && (id === engine.strikerId || id === engine.nonStrikerId) ? id : null)
  const now = { strikerId: settled(innings.strikerId), nonStrikerId: settled(innings.nonStrikerId) }
  const steps: Operation[] = []
  for (const end of ['strikerId', 'nonStrikerId'] as const) {
    const leaving = now[end]
    if (!leaving || leaving === strikerId || leaving === nonStrikerId) continue
    steps.push({
      type: 'ball',
      ball: {
        eventId: crypto.randomUUID(), inningsId: innings.id, bowlerId,
        strikerId: now.strikerId ?? strikerId, nonStrikerId: now.nonStrikerId ?? nonStrikerId,
        batterRuns: 0, boundary: false, extraType: 'NONE', extraRuns: 0, secondaryExtraType: null, penaltyRuns: 0,
        dismissalType: 'RETIRED_HURT', dismissedPlayerId: leaving, fielderId: null, commentary: null,
      },
    })
    now[end] = null
  }
  return [...steps, { type: 'onField', strikerId, nonStrikerId, bowlerId }]
}

/** Takes back the last ball, or both batters going off when they went together. */
export function undoSteps(innings: InningsView): Operation[] {
  const [before, last] = [innings.deliveries.at(-2), innings.deliveries.at(-1)]
  const together = last?.dismissalType === 'RETIRED_HURT' && before?.dismissalType === 'RETIRED_HURT'
  return (together ? [last, before] : [last]).map((d) => ({ type: 'undo', eventId: d?.eventId ?? null }))
}

/**
 * What changing the last batter rule would do to the first innings just now: reopen one that ended all out,
 * or end one whose last batter has not faced a ball. Null when it would do neither, and
 * once the next innings has started, because every innings follows the first.
 */
export function lastBatterChoice(view: MatchView): { playsOn: boolean; batterId: string } | null {
  const last = view.innings.at(-1)
  if (!last) return null
  const playsOn = !lastBatterPlaysOn(view.match, last)
  if (playsOn !== (last.status === 'COMPLETED')) return null
  try {
    const after = applyOperation(view, { type: 'lastBatter', playsOn }).innings.at(-1)!
    const batterId = (playsOn ? after : last).strikerId
    return after.status !== last.status && batterId ? { playsOn, batterId } : null
  } catch {
    return null
  }
}

function changeStatus(view: MatchView, status: Extract<Operation, { type: 'status' }>['status']): MatchView {
  const { match } = view
  const finished = match.status === 'COMPLETED'
  switch (status) {
    case 'PAUSED':
      if (match.status !== 'ONGOING') throw new RuleViolation('Only a match in play can be paused')
      match.status = 'PAUSED'
      break
    case 'ONGOING':
      if (finished) throw new RuleViolation('This match is finished. Undo the last ball to reopen it')
      match.status = view.innings.length ? 'ONGOING' : 'PLANNED'
      setResult(view, null)
      break
    case 'ABANDONED':
    case 'NO_RESULT':
      if (finished) throw new RuleViolation('This match already has a result')
      match.status = status
      setResult(view, status)
      break
    case 'TIE': {
      const due = outcomeOf(view)
      if (due.kind !== 'next' || !due.superOver || view.innings.length % 2 !== 0) {
        throw new RuleViolation('The scores are not level')
      }
      match.status = 'COMPLETED'
      setResult(view, 'TIE')
    }
  }
  return touch(view)
}

/** Replays every innings from its balls, updating everything derived from them. */
function recompute(view: MatchView): void {
  const done: InningsSummary[] = []
  for (const innings of view.innings) {
    const due = evaluate(firstBattingTeam(view), done, view.match.superOverEnabled)
    if (due.kind !== 'next' || due.battingTeamId !== innings.battingTeamId || due.superOver !== innings.superOver) {
      throw new RuleViolation('That change would undo an innings that has already been played')
    }
    const closedByScorer = innings.status === 'COMPLETED' && !reachedItsEnd(view, innings)
    innings.target = due.target
    const engine = engineFor(view, innings)
    innings.deliveries.forEach((d, n) => Object.assign(d, engine.applied[n]))
    innings.totalRuns = engine.runs
    innings.wicketsLost = engine.wickets
    innings.legalBalls = engine.legalBalls
    innings.status = closedByScorer || engine.isComplete ? 'COMPLETED' : 'ONGOING'
    done.push(summary(view, innings))
  }
}

/** Keeps the new batter or bowler already chosen for the next ball, where that is still possible. */
function recomputeKeepingPlayers(view: MatchView, innings: InningsView): void {
  const before = { striker: innings.strikerId, nonStriker: innings.nonStrikerId, bowler: innings.bowlerId }
  recompute(view)
  const engine = engineFor(view, innings)
  takeOnField(innings, engine)
  refill(innings, engine, before)
}

/** Judged on the stored totals, because a correction may just have changed the balls or the target. */
function reachedItsEnd(view: MatchView, i: InningsView): boolean {
  const r = rulesFor(view, i.superOver, i)
  return (
    (i.target !== null && i.totalRuns >= i.target) ||
    i.wicketsLost >= r.maxWickets ||
    i.legalBalls >= r.overs * r.ballsPerOver
  )
}

function commit(view: MatchView): MatchView {
  recompute(view)
  const outcome = outcomeOf(view)
  if (outcome.kind === 'result') {
    view.match.status = 'COMPLETED'
    setResult(view, outcome.type, outcome.winnerTeamId, outcome.margin)
  } else {
    view.match.status = view.innings.length ? 'ONGOING' : 'PLANNED'
    setResult(view, null)
  }
  return touch(view)
}

function touch(view: MatchView): MatchView {
  view.match.version++
  view.match.updatedAt = localTimestamp()
  return view
}

function setResult(view: MatchView, type: ResultType | null, winner: string | null = null, margin = 0): void {
  const { match } = view
  match.resultType = type
  match.winnerTeamId = winner
  match.matchResult = type && describeResult(type, view.teams.find((t) => t.id === winner)?.name ?? null, margin)
}

function requireOpen(view: MatchView): void {
  if (view.match.status === 'COMPLETED') throw new RuleViolation('This match is finished')
  requireNotCalledOff(view)
}

function requireNotCalledOff(view: MatchView): void {
  const { status } = view.match
  if (status === 'ABANDONED' || status === 'NO_RESULT') {
    throw new RuleViolation('This match was called off. Resume it first')
  }
}

function openInnings(view: MatchView): InningsView {
  const last = view.innings.at(-1)
  if (!last || last.status === 'COMPLETED') throw new RuleViolation('No innings is in progress')
  return last
}

function setOnField(view: MatchView, innings: InningsView, striker: string, nonStriker: string | null, bowler: string | null): void {
  const engine = engineFor(view, innings)
  engine.checkPair(striker, nonStriker)
  if (bowler) engine.checkBowler(bowler)
  innings.strikerId = striker
  innings.nonStrikerId = nonStriker
  innings.bowlerId = bowler
}

function takeOnField(innings: InningsView, engine: InningsEngine): void {
  innings.strikerId = engine.strikerId
  innings.nonStrikerId = engine.nonStrikerId
  innings.bowlerId = engine.bowlerId
}

function refill(
  innings: InningsView,
  engine: InningsEngine,
  before: { striker: string | null; nonStriker: string | null; bowler: string | null },
): void {
  if (innings.status === 'COMPLETED') return
  for (const id of [before.striker, before.nonStriker]) {
    if (!id || id === innings.strikerId || id === innings.nonStrikerId || engine.dismissed.has(id)) continue
    if (!innings.strikerId) innings.strikerId = id
    else if (!innings.nonStrikerId) innings.nonStrikerId = id
  }
  if (!innings.bowlerId && before.bowler && !engine.bowlerProblem(before.bowler)) innings.bowlerId = before.bowler
}

function summary(view: MatchView, i: InningsView): InningsSummary {
  return {
    battingTeamId: i.battingTeamId,
    bowlingTeamId: i.bowlingTeamId,
    runs: i.totalRuns,
    wickets: i.wicketsLost,
    maxWickets: rulesFor(view, i.superOver, i).maxWickets,
    complete: i.status === 'COMPLETED',
  }
}

function firstBattingTeam(view: MatchView): string {
  const { tossWinnerId, tossDecision } = view.match
  return tossDecision === 'BAT' ? tossWinnerId! : otherTeam(view, tossWinnerId!)
}

const hasBall = (view: MatchView, eventId: string) =>
  view.innings.some((i) => i.deliveries.some((d) => d.eventId === eventId))

export const otherTeam = (view: MatchView, id: string): string => view.teams.find((t) => t.id !== id)!.id

export const toBall = (d: DeliveryView, inningsId: string): BallInput => ({
  eventId: d.eventId,
  inningsId,
  strikerId: d.strikerId,
  nonStrikerId: d.nonStrikerId,
  bowlerId: d.bowlerId,
  batterRuns: d.batterRuns,
  boundary: d.boundary,
  extraType: d.extraType,
  extraRuns: d.extraRuns,
  secondaryExtraType: d.secondaryExtraType,
  penaltyRuns: d.penaltyRuns,
  dismissalType: d.dismissalType,
  dismissedPlayerId: d.dismissedPlayerId,
  fielderId: d.fielderId,
  commentary: d.commentary,
})

function toDelivery(ball: BallInput, sequenceNumber: number): DeliveryView {
  const { inningsId: _inningsId, ...entered } = ball
  return {
    ...entered,
    sequenceNumber,
    overNumber: 0,
    freeHit: false,
    countsAsBall: true,
    wicket: false,
    timestamp: localTimestamp(),
  }
}

/** The server's format: local time, no zone. */
export function localTimestamp(now = new Date()): string {
  return new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 19)
}

/** The operations that turn one state of a match into another. Used when the scorer keeps their own version. */
export function difference(from: MatchView, to: MatchView): Operation[] {
  const ops: Operation[] = []
  let view = from
  const run = (op: Operation) => {
    view = applyOperation(view, op)
    ops.push(op)
  }
  if (['ABANDONED', 'NO_RESULT'].includes(view.match.status) && view.match.status !== to.match.status) {
    run({ type: 'status', status: 'ONGOING' })
  }

  // Take back everything after the point where the two histories part.
  const keep = commonHistory(view, to)
  while (view.innings.length > keep.innings) {
    run({ type: 'undo', eventId: view.innings.at(-1)!.deliveries.at(-1)?.eventId ?? null })
  }
  while (keep.innings > 0 && view.innings.at(-1)!.deliveries.length > keep.balls) {
    run({ type: 'undo', eventId: view.innings.at(-1)!.deliveries.at(-1)!.eventId })
  }

  const setOvers = (overs: number, maxOversPerBowler: number | null) => {
    const { match } = view
    if (match.oversPerInnings !== overs || match.maxOversPerBowler !== maxOversPerBowler) run({ type: 'overs', overs, maxOversPerBowler })
  }

  to.innings.forEach((target, n) => {
    if (!view.innings[n]) {
      const opening = target.deliveries[0] ?? target
      run({
        type: 'startInnings',
        inningsId: target.id,
        strikerId: opening.strikerId!,
        nonStrikerId: opening.nonStrikerId!,
        bowlerId: opening.bowlerId!,
      })
    }
    // On before the balls it allows, off after the ones it would forbid.
    const playsOn = lastBatterPlaysOn(to.match, target)
    const settle = () => lastBatterPlaysOn(view.match, view.innings[n]) !== playsOn && run({ type: 'lastBatter', playsOn })
    if (playsOn) settle()
    // Likewise the longer of the two lengths first, and the right one after the balls.
    if (n === 0) {
      const [a, b] = [view.match, to.match]
      const limits = [a.maxOversPerBowler, b.maxOversPerBowler]
      setOvers(Math.max(a.oversPerInnings, b.oversPerInnings), limits.includes(null) ? null : Math.max(...limits.map(Number)))
    }
    target.deliveries.forEach((d, k) => {
      const ball = toBall(d, target.id)
      const saved = view.innings[n].deliveries[k]
      if (!saved) run({ type: 'ball', ball })
      else if (JSON.stringify(toBall(saved, target.id)) !== JSON.stringify(ball)) run({ type: 'editBall', ball })
    })
    if (!playsOn) settle()
    if (n === 0) setOvers(to.match.oversPerInnings, to.match.maxOversPerBowler)
    if (target.status === 'COMPLETED' && view.innings[n].status !== 'COMPLETED') run({ type: 'endInnings' })
  })

  if (!to.innings.length && lastBatterPlaysOn(view.match) !== lastBatterPlaysOn(to.match)) {
    run({ type: 'lastBatter', playsOn: lastBatterPlaysOn(to.match) })
  }
  if (!to.innings.length) setOvers(to.match.oversPerInnings, to.match.maxOversPerBowler)

  const now = view.innings.at(-1)
  const want = to.innings.at(-1)
  if (
    now && want?.status === 'ONGOING' && want.strikerId && battersReady(to, want) &&
    (now.strikerId !== want.strikerId || now.nonStrikerId !== want.nonStrikerId || now.bowlerId !== want.bowlerId)
  ) {
    run({ type: 'onField', strikerId: want.strikerId, nonStrikerId: want.nonStrikerId, bowlerId: want.bowlerId })
  }
  if (view.match.status !== to.match.status) {
    const { status } = to.match
    if (status === 'COMPLETED') run({ type: 'status', status: 'TIE' })
    else if (status !== 'PLANNED') run({ type: 'status', status })
  }
  return ops
}

/** How many innings both share, and how many balls of the last of those. */
function commonHistory(a: MatchView, b: MatchView): { innings: number; balls: number } {
  let innings = 0
  let balls = 0
  while (a.innings[innings] && a.innings[innings].id === b.innings[innings]?.id) {
    const mine = a.innings[innings].deliveries
    const theirs = b.innings[innings].deliveries
    balls = 0
    while (balls < mine.length && mine[balls].eventId === theirs[balls]?.eventId) balls++
    const sameRule = lastBatterPlaysOn(a.match, a.innings[innings]) === lastBatterPlaysOn(b.match, b.innings[innings])
      && a.match.oversPerInnings === b.match.oversPerInnings && a.match.maxOversPerBowler === b.match.maxOversPerBowler
    innings++
    if (balls < mine.length || balls < theirs.length || !sameRule) break
  }
  return { innings, balls }
}

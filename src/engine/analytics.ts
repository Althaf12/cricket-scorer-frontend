import type { DeliveryView, InningsView, MatchView } from '../types/match'
import type { Appearance, PlayerStats, Standing, Tournament } from '../types/roster'
import type { BattingCard, BowlingCard } from './innings'
import { engineFor, lastBatterPlaysOn } from './operations'

/** Figures worked out from the balls. Career stats and standings mirror the backend's services. */

export const ballTotal = (d: Pick<DeliveryView, 'batterRuns' | 'extraRuns' | 'penaltyRuns'>) =>
  d.batterRuns + d.extraRuns + d.penaltyRuns

/** 23 balls -> "3.5" */
export const oversText = (balls: number, ballsPerOver = 6) =>
  balls % ballsPerOver ? `${Math.floor(balls / ballsPerOver)}.${balls % ballsPerOver}` : `${balls / ballsPerOver}`

export function runRate(runs: number, balls: number, ballsPerOver = 6): string {
  return balls === 0 ? '0.00' : ((runs * ballsPerOver) / balls).toFixed(2)
}

const ratio = (top: number, bottom: number, scale: number) =>
  bottom === 0 ? null : Math.round(((top * scale) / bottom) * 100) / 100

export interface Extras {
  wides: number
  noBalls: number
  byes: number
  legByes: number
  penalties: number
  total: number
}

export function extrasOf(view: MatchView, innings: InningsView): Extras {
  const e: Extras = { wides: 0, noBalls: 0, byes: 0, legByes: 0, penalties: 0, total: 0 }
  for (const d of innings.deliveries) {
    e.penalties += d.penaltyRuns
    e.total += d.extraRuns + d.penaltyRuns
    if (d.extraType === 'WIDE') e.wides += d.extraRuns
    else if (d.extraType === 'BYE') e.byes += d.extraRuns
    else if (d.extraType === 'LEG_BYE') e.legByes += d.extraRuns
    else if (d.extraType === 'NO_BALL') {
      e.noBalls += view.match.noBallRuns
      const run = d.extraRuns - view.match.noBallRuns
      if (d.secondaryExtraType === 'BYE') e.byes += run
      else e.legByes += run
    }
  }
  return e
}

export interface Over {
  number: number
  balls: DeliveryView[]
  runs: number
  wickets: number
  /** Innings total at the end of this over. */
  total: number
  totalWickets: number
  bowlerId: string
}

export function oversOf(innings: InningsView): Over[] {
  const overs: Over[] = []
  let total = 0
  let totalWickets = 0
  for (const d of innings.deliveries) {
    let over = overs.at(-1)
    if (!over || over.number !== d.overNumber) {
      over = { number: d.overNumber, balls: [], runs: 0, wickets: 0, total: 0, totalWickets: 0, bowlerId: d.bowlerId }
      overs.push(over)
    }
    over.balls.push(d)
    over.bowlerId = d.bowlerId
    over.runs += ballTotal(d)
    total += ballTotal(d)
    if (d.wicket) {
      over.wickets++
      totalWickets++
    }
    over.total = total
    over.totalWickets = totalWickets
  }
  return overs
}

export interface Partnership {
  wicket: number
  /** The second is null for the last batter on their own. */
  batters: [string, string | null]
  runs: number
  balls: number
  /** Bat runs by each of the two, in the same order. */
  contributions: [number, number]
  unbroken: boolean
}

/** A new partnership starts whenever the pair changes, including after a retirement. */
export function partnershipsOf(innings: InningsView): Partnership[] {
  const all: Partnership[] = []
  let wickets = 0
  for (const d of innings.deliveries) {
    let p = all.at(-1)
    // When both batters go off together, the second leaves beside a newcomer. They never batted as a pair.
    if (d.dismissalType === 'RETIRED_HURT') {
      if (p) p.unbroken = false
      continue
    }
    if (!p || !p.batters.includes(d.strikerId) || !p.batters.includes(d.nonStrikerId)) {
      p = { wicket: wickets + 1, batters: [d.strikerId, d.nonStrikerId], runs: 0, balls: 0, contributions: [0, 0], unbroken: true }
      all.push(p)
    }
    p.runs += ballTotal(d)
    if (d.countsAsBall) p.balls++
    p.contributions[p.batters.indexOf(d.strikerId)] += d.batterRuns
    if (d.dismissalType) p.unbroken = false
    if (d.wicket) wickets++
  }
  return all
}

/** Runs and balls still needed by the side chasing, or null when nobody is. */
export function chase(view: MatchView, innings: InningsView): { runs: number; balls: number } | null {
  if (innings.target === null || innings.status === 'COMPLETED') return null
  const overs = innings.superOver ? 1 : view.match.oversPerInnings
  return {
    runs: Math.max(0, innings.target - innings.totalRuns),
    balls: overs * view.match.ballsPerOver - innings.legalBalls,
  }
}

/** Projected total at the current rate, once there is something to go on. */
export function projected(view: MatchView, innings: InningsView): number | null {
  if (innings.target !== null || innings.status === 'COMPLETED' || innings.legalBalls < view.match.ballsPerOver) return null
  const balls = (innings.superOver ? 1 : view.match.oversPerInnings) * view.match.ballsPerOver
  return Math.round((innings.totalRuns * balls) / innings.legalBalls)
}

/** The outstanding performance: a simple points system over runs, wickets and catches. */
export function playerOfTheMatch(view: MatchView): string | null {
  if (view.match.status !== 'COMPLETED' || !view.match.winnerTeamId) return null
  const points = new Map<string, number>()
  const add = (id: string | null, n: number) => id && points.set(id, (points.get(id) ?? 0) + n)
  for (const i of view.innings) {
    const e = engineFor(view, i)
    e.batting.forEach((c, id) => {
      add(id, c.runs + c.fours + 2 * c.sixes)
      if (c.dismissalType === 'CAUGHT' || c.dismissalType === 'STUMPED' || c.dismissalType === 'RUN_OUT') add(c.fielderId, 8)
    })
    e.bowling.forEach((c, id) => add(id, c.wickets * 20 + c.maidens * 8 + c.dots - c.runs / 2))
  }
  const winners = new Set(view.teams.find((t) => t.id === view.match.winnerTeamId)?.players.map((p) => p.playerId))
  // The award nearly always goes to the winning side, so their players get a small lead.
  const score = ([id, n]: [string, number]) => n + (winners.has(id) ? 15 : 0)
  return [...points].sort((a, b) => score(b) - score(a))[0]?.[0] ?? null
}

// ---- Guest versions of what the server works out for signed-in users ----

export function careerStats(views: MatchView[], playerId: string): PlayerStats {
  const batting: BattingCard[] = []
  const bowling: BowlingCard[] = []
  const fielding = { catches: 0, stumpings: 0, runOuts: 0 }
  const recent: Appearance[] = []
  const played = views
    .filter((v) => v.innings.length > 0 && v.teams.some((t) => t.players.some((p) => p.playerId === playerId && !p.substitute)))
    .sort((a, b) => b.match.createdAt.localeCompare(a.match.createdAt))

  for (const view of played) {
    let bat: BattingCard | undefined
    let bowl: BowlingCard | undefined
    for (const i of view.innings.filter((x) => !x.superOver)) {
      const e = engineFor(view, i)
      const b = e.batting.get(playerId)
      const w = e.bowling.get(playerId)
      if (b) batting.push((bat = b))
      if (w) bowling.push((bowl = w))
      for (const c of e.batting.values()) {
        if (c.dismissalType === 'CAUGHT' && c.fielderId === playerId) fielding.catches++
        if (c.dismissalType === 'CAUGHT_AND_BOWLED' && c.bowlerId === playerId) fielding.catches++
        if (c.dismissalType === 'STUMPED' && c.fielderId === playerId) fielding.stumpings++
        if (c.dismissalType === 'RUN_OUT' && c.fielderId === playerId) fielding.runOuts++
      }
    }
    if (recent.length < 10) {
      recent.push({
        matchId: view.match.id,
        matchDate: view.match.matchDate,
        opponent: view.teams.find((t) => !t.players.some((p) => p.playerId === playerId))?.name ?? '',
        runs: bat?.runs ?? null,
        balls: bat?.balls ?? null,
        out: bat?.out ?? false,
        wickets: bowl?.wickets ?? null,
        runsConceded: bowl?.runs ?? null,
      })
    }
  }

  const sum = <T>(list: T[], of: (x: T) => number) => list.reduce((n, x) => n + of(x), 0)
  const runs = sum(batting, (c) => c.runs)
  const balls = sum(batting, (c) => c.balls)
  const notOuts = batting.filter((c) => !c.out).length
  const best = [...batting].sort((a, b) => b.runs - a.runs || Number(a.out) - Number(b.out))[0]
  const spell = [...bowling].sort((a, b) => b.wickets - a.wickets || a.runs - b.runs)[0]
  const conceded = sum(bowling, (c) => c.runs)
  const wickets = sum(bowling, (c) => c.wickets)
  const legalBalls = sum(bowling, (c) => c.legalBalls)
  return {
    matches: played.length,
    batting: {
      innings: batting.length, notOuts, runs, balls,
      fours: sum(batting, (c) => c.fours),
      sixes: sum(batting, (c) => c.sixes),
      fifties: batting.filter((c) => c.runs >= 50 && c.runs < 100).length,
      hundreds: batting.filter((c) => c.runs >= 100).length,
      highScore: best?.runs ?? 0,
      highScoreNotOut: best ? !best.out : false,
      average: ratio(runs, batting.length - notOuts, 1),
      strikeRate: ratio(runs, balls, 100),
    },
    bowling: {
      innings: bowling.length, legalBalls, runs: conceded, wickets,
      maidens: sum(bowling, (c) => c.maidens),
      bestWickets: spell?.wickets ?? 0,
      bestRuns: spell?.runs ?? 0,
      average: ratio(conceded, wickets, 1),
      economy: ratio(conceded, legalBalls, 6),
      strikeRate: ratio(legalBalls, wickets, 1),
    },
    fielding,
    recent,
  }
}

export function standingsOf(tournament: Tournament, teams: { id: string; name: string }[], views: MatchView[]): Standing[] {
  const overs = new Map<string, { faced: number; bowled: number }>()
  const table = new Map<string, Standing>()
  for (const teamId of tournament.teamIds) {
    const teamName = teams.find((t) => t.id === teamId)?.name
    if (!teamName) continue
    overs.set(teamId, { faced: 0, bowled: 0 })
    table.set(teamId, {
      teamId, teamName, played: 0, won: 0, lost: 0, tied: 0, noResult: 0, points: 0,
      runsFor: 0, ballsFor: 0, runsAgainst: 0, ballsAgainst: 0, netRunRate: 0,
    })
  }
  for (const { match, teams: sides, innings } of views) {
    if (match.tournamentId !== tournament.id || !match.resultType) continue
    if (match.stage && match.stage !== 'LEAGUE' && match.stage !== 'GROUP') continue
    const noResult = match.resultType === 'NO_RESULT' || match.resultType === 'ABANDONED'
    for (const { id } of sides) {
      const row = table.get(id)
      if (!row) continue
      row.played++
      if (noResult) row.noResult++
      else if (!match.winnerTeamId) row.tied++
      else if (match.winnerTeamId === id) row.won++
      else row.lost++
    }
    if (noResult) continue
    for (const i of innings.filter((x) => !x.superOver)) {
      // A side bowled out is treated as having used its full overs.
      const balls = i.wicketsLost >= match.playersPerTeam - (lastBatterPlaysOn(match, i) ? 0 : 1) ? match.oversPerInnings * match.ballsPerOver : i.legalBalls
      const bat = table.get(i.battingTeamId)
      const bowl = table.get(i.bowlingTeamId)
      if (bat) {
        bat.runsFor += i.totalRuns
        bat.ballsFor += balls
        overs.get(bat.teamId)!.faced += balls / match.ballsPerOver
      }
      if (bowl) {
        bowl.runsAgainst += i.totalRuns
        bowl.ballsAgainst += balls
        overs.get(bowl.teamId)!.bowled += balls / match.ballsPerOver
      }
    }
  }
  for (const row of table.values()) {
    const { faced, bowled } = overs.get(row.teamId)!
    row.points = row.won * tournament.pointsWin + row.tied * tournament.pointsTie
      + row.noResult * tournament.pointsNoResult + row.lost * tournament.pointsLoss
    const rate = (faced ? row.runsFor / faced : 0) - (bowled ? row.runsAgainst / bowled : 0)
    row.netRunRate = Math.round(rate * 1000) / 1000
  }
  return [...table.values()].sort(
    (a, b) => b.points - a.points || b.netRunRate - a.netRunRate || a.teamName.localeCompare(b.teamName),
  )
}

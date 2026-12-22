import { Box, ButtonBase, Stack, Typography } from '@mui/material'
import { AnimatePresence, motion } from 'motion/react'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { ballTotal, chase, oversText, projected, runRate } from '../engine/analytics'
import { engineFor } from '../engine/operations'
import type { DeliveryView, InningsView, MatchView } from '../types/match'
import { describeBall, matchLine, namesIn, plural, shortTeam, situation } from '../utils/text'
import { BallChip, Board, Crest, LiveBadge, SideScore, StatusChip } from './match'

/** The headline of a match: current innings while in play, both scores otherwise. */
export function LiveBoard({ view, onBall, flat, corner }: {
  view: MatchView
  /** Makes the balls of this over tappable. */
  onBall?: (ball: DeliveryView, innings: InningsView) => void
  flat?: boolean
  corner?: ReactNode
}) {
  const innings = view.innings.at(-1)
  const playing = innings?.status === 'ONGOING' && view.match.status !== 'ABANDONED' && view.match.status !== 'NO_RESULT'
  return (
    <Board flat={flat}>
      <Celebration view={view} />
      {playing ? <InPlay view={view} innings={innings} onBall={onBall} corner={corner} /> : <Summary view={view} corner={corner} />}
    </Board>
  )
}

function InPlay({ view, innings, onBall, corner }: { view: MatchView; innings: InningsView; onBall?: (b: DeliveryView, i: InningsView) => void; corner?: ReactNode }) {
  const { match, teams } = view
  const engine = engineFor(view, innings)
  const alone = !innings.nonStrikerId && !!innings.strikerId && engine.mayBatAlone(innings.strikerId)
  const name = namesIn(view)
  const batting = teams.find((t) => t.id === innings.battingTeamId)!
  const opponent = teams.find((t) => t.id === innings.bowlingTeamId)!
  const need = chase(view, innings)
  const estimate = projected(view, innings)
  const perOver = match.ballsPerOver
  const overs = innings.superOver ? 1 : match.oversPerInnings

  const overNumber = innings.deliveries.at(-1)?.overNumber ?? 0
  // At the start of an over, the one just finished stays up until the next ball.
  const thisOver = innings.deliveries.filter((d) => d.overNumber === overNumber)
  const first = view.innings[innings.inningsNumber % 2 === 0 ? innings.inningsNumber - 2 : -1]

  return (
    <Box sx={{ p: { xs: 2, sm: 3 } }}>
      <Stack direction="row" sx={{ alignItems: 'center', gap: 1.25 }}>
        <Crest team={batting} size={34} />
        <Typography variant="score" component="h2" sx={{ fontSize: 24, flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}>
          {batting.name}
          {innings.superOver && <Box component="span" sx={{ color: 'board.amber' }}> · Super over</Box>}
        </Typography>
        {corner ?? (match.status === 'PAUSED' ? <StatusChip view={view} /> : <LiveBadge />)}
      </Stack>

      <Stack direction="row" sx={{ alignItems: 'flex-end', justifyContent: 'space-between', gap: 2, mt: 1 }}>
        <Typography component="p" variant="score" aria-label={`${innings.totalRuns} for ${innings.wicketsLost}`} sx={{ fontSize: { xs: 84, sm: 108 }, lineHeight: 0.86, display: 'flex' }}>
          <RollingNumber value={innings.totalRuns} />
          <Box component="span" sx={{ color: 'board.dim', fontWeight: 600 }}>/{innings.wicketsLost}</Box>
        </Typography>
        <Box sx={{ textAlign: 'right', pb: 0.5 }}>
          <Typography variant="score" component="p" sx={{ fontSize: 30 }}>
            {oversText(innings.legalBalls, perOver)}
            <Box component="span" sx={{ color: 'board.dim', fontSize: 20 }}> / {overs} ov</Box>
          </Typography>
          <Typography variant="body2" sx={{ color: 'board.dim' }}>Run rate {runRate(innings.totalRuns, innings.legalBalls, perOver)}</Typography>
        </Box>
      </Stack>

      {need ? (
        <Box sx={{ mt: 1.5 }}>
          <Typography sx={{ fontWeight: 800, color: 'board.amber' }}>Need {plural(need.runs, 'run')} from {plural(need.balls, 'ball')}</Typography>
          <Typography variant="body2" sx={{ color: 'board.dim' }}>
            {first && `${shortTeam(opponent)} ${first.totalRuns}/${first.wicketsLost} · `}Required rate {need.balls ? runRate(need.runs, need.balls, perOver) : '–'}
          </Typography>
        </Box>
      ) : (
        <Typography variant="body2" sx={{ mt: 1.5, color: 'board.dim' }}>
          {estimate !== null ? `On course for ${estimate}` : `v ${opponent.name}`}
        </Typography>
      )}

      {/* A quick match has stand-in players: no batter or bowler figures. */}
      {!match.quick && <Box sx={{ mt: 2, pt: 1.5, borderTop: 1, borderColor: 'board.line', display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '1.4fr 1fr' }, columnGap: 4 }}>
        <Box>
          {[innings.strikerId, innings.nonStrikerId].map((id, n) => {
            const card = id ? engine.batting.get(id) : undefined
            const facing = n === 0 && !!id
            if (n === 1 && alone) return <Typography key={n} variant="body2" sx={{ py: 0.4, pl: 2, color: 'board.amber', fontWeight: 700 }}>Last batter, on their own</Typography>
            return (
              <Stack key={n} direction="row" sx={{ alignItems: 'baseline', gap: 1, py: 0.4, color: facing ? 'board.text' : 'board.dim' }}>
                <Box component="span" aria-label={facing ? 'On strike' : undefined} sx={{ width: 8, height: 8, borderRadius: 9, bgcolor: facing ? 'board.green' : 'transparent', alignSelf: 'center' }} />
                <Typography sx={{ flex: 1, fontWeight: facing ? 800 : 600, minWidth: 0, overflowWrap: 'anywhere' }}>{id ? name(id) : 'New batter'}</Typography>
                <Typography variant="score" sx={{ fontSize: 24 }}>{card?.runs ?? 0}</Typography>
                <Typography variant="body2" sx={{ width: 36, color: 'board.dim' }}>({card?.balls ?? 0})</Typography>
              </Stack>
            )
          })}
        </Box>
        <BowlerLine name={innings.bowlerId ? name(innings.bowlerId) : 'Next bowler'} card={innings.bowlerId ? engine.bowling.get(innings.bowlerId) : undefined} perOver={perOver} />
      </Box>}

      {engine.freeHitNext && (
        <Typography sx={{ mt: 1.5, py: 0.75, borderRadius: 2, textAlign: 'center', fontWeight: 800, bgcolor: 'board.amber', color: '#2a1c00' }}>Free hit</Typography>
      )}

      <Stack direction="row" sx={{ alignItems: 'center', gap: 1, mt: 1.5, minHeight: 38 }}>
        <Stack direction="row" role="list" aria-label={`Over ${overNumber + 1}`} sx={{ gap: 0.75, flexWrap: 'wrap', flex: 1 }}>
          {thisOver.map((d) => (
            <Box key={d.eventId} role="listitem">
              {onBall ? (
                <ButtonBase onClick={() => onBall(d, innings)} aria-label={`Correct: ${describeBall(d, name, match.noBallRuns)}`} sx={{ borderRadius: 99 }}>
                  <BallChip ball={d} onBoard />
                </ButtonBase>
              ) : <BallChip ball={d} onBoard />}
            </Box>
          ))}
          {!thisOver.length && <Typography variant="body2" sx={{ color: 'board.dim' }}>First ball to come</Typography>}
        </Stack>
        {thisOver.length > 0 && (
          <Typography variant="body2" sx={{ color: 'board.dim', whiteSpace: 'nowrap' }}>
            Over {overNumber + 1}: <b>{thisOver.reduce((n, d) => n + ballTotal(d), 0)}</b>
          </Typography>
        )}
      </Stack>
    </Box>
  )
}

function BowlerLine({ name, card, perOver }: { name: string; card?: { legalBalls: number; maidens: number; runs: number; wickets: number }; perOver: number }) {
  return (
    <Stack
      direction="row"
      sx={{ alignItems: 'baseline', gap: 1, py: 0.4, pl: { xs: 2, sm: 0 }, mt: { xs: 0.75, sm: 0 }, pt: { xs: 1, sm: 0.4 }, borderTop: { xs: 1, sm: 0 }, borderColor: { xs: 'board.line', sm: 'board.line' } }}
    >
      <Typography sx={{ flex: 1, fontWeight: 600, minWidth: 0, overflowWrap: 'anywhere' }}>{name}</Typography>
      <Typography variant="score" sx={{ fontSize: 24 }}>{card ? `${card.wickets}/${card.runs}` : '0/0'}</Typography>
      <Typography variant="body2" sx={{ width: 36, color: 'board.dim' }}>({oversText(card?.legalBalls ?? 0, perOver)})</Typography>
    </Stack>
  )
}

function Summary({ view, corner }: { view: MatchView; corner?: ReactNode }) {
  const { match, teams } = view
  return (
    <Box sx={{ p: { xs: 2, sm: 3 } }}>
      <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'flex-start', gap: 1, mb: 2 }}>
        <Typography variant="body2" sx={{ color: 'board.dim' }}>{match.title || matchLine(match)}</Typography>
        {corner}
      </Stack>
      <Stack sx={{ gap: 1.5 }}>
        {teams.map((t) => {
          const lost = !!match.winnerTeamId && match.winnerTeamId !== t.id
          return (
            <Stack key={t.id} direction="row" sx={{ alignItems: 'center', gap: 1.5, opacity: lost ? 0.66 : 1 }}>
              <Crest team={t} size={44} />
              <Typography variant="score" component="h2" sx={{ flex: 1, fontSize: { xs: 24, sm: 30 }, minWidth: 0, overflowWrap: 'anywhere' }}>{t.name}</Typography>
              <SideScore view={view} teamId={t.id} size={38} />
            </Stack>
          )
        })}
      </Stack>
      <Typography sx={{ mt: 2, fontWeight: 800, fontSize: '1.1rem', color: match.winnerTeamId ? 'board.green' : 'board.amber' }}>{situation(view)}</Typography>
    </Box>
  )
}

/** Digits slide in when the total changes. */
function RollingNumber({ value }: { value: number }) {
  return (
    <Box component="span" sx={{ display: 'inline-grid', overflow: 'hidden', py: '0.04em' }}>
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span key={value} initial={{ y: '60%', opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: '-60%', opacity: 0 }} transition={{ duration: 0.22 }}>
          {value}
        </motion.span>
      </AnimatePresence>
    </Box>
  )
}

const MOMENT_COLOURS = { WICKET: 'board.red', SIX: 'board.green', FOUR: 'board.amber' }

function momentOf(ball: DeliveryView | undefined): keyof typeof MOMENT_COLOURS | null {
  if (ball?.wicket) return 'WICKET'
  if (!ball?.boundary) return null
  return ball.batterRuns === 6 ? 'SIX' : 'FOUR'
}

/** FOUR, SIX or WICKET across the board when a ball arrives. Nothing for balls that were already there. */
function Celebration({ view }: { view: MatchView }) {
  const last = view.innings.at(-1)?.deliveries.at(-1)
  const count = view.innings.reduce((n, i) => n + i.deliveries.length, 0)
  // Plain values: the server's answer brings the same ball as a new object, and that is no new moment.
  const ballId = last?.eventId
  const text = momentOf(last)
  const seen = useRef(count)
  const [moment, setMoment] = useState<{ key: string; text: keyof typeof MOMENT_COLOURS } | null>(null)

  useEffect(() => {
    const isNew = count > seen.current
    seen.current = count
    setMoment(isNew && text && ballId ? { key: ballId, text } : null)
  }, [count, ballId, text])

  // On its own, so that nothing but the next moment can cancel it.
  useEffect(() => {
    if (!moment) return
    const timer = setTimeout(() => setMoment(null), 1100)
    return () => clearTimeout(timer)
  }, [moment])

  return (
    <AnimatePresence>
      {moment && (
        <Box
          component={motion.div} key={moment.key} aria-hidden
          initial={{ clipPath: 'polygon(0 0, 0 0, -12% 100%, -12% 100%)' }} animate={{ clipPath: 'polygon(0 0, 112% 0, 100% 100%, -12% 100%)' }}
          exit={{ clipPath: 'polygon(112% 0, 112% 0, 100% 100%, 100% 100%)' }} transition={{ duration: 0.28, ease: 'easeOut' }}
          sx={{ position: 'absolute', inset: 0, zIndex: 5, display: 'grid', placeItems: 'center', bgcolor: MOMENT_COLOURS[moment.text], color: '#081326', pointerEvents: 'none' }}
        >
          <motion.div initial={{ x: -60, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: 0.1, duration: 0.25 }}>
            <Typography variant="score" sx={{ fontSize: { xs: 96, sm: 140 }, letterSpacing: '0.02em' }}>{moment.text}</Typography>
          </motion.div>
        </Box>
      )}
    </AnimatePresence>
  )
}

/** Reads each new ball out to screen readers. */
export function Announcer({ view }: { view: MatchView }) {
  const innings = view.innings.at(-1)
  const ball = innings?.deliveries.at(-1)
  return (
    <Box role="status" sx={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clipPath: 'inset(50%)' }}>
      {ball && `${describeBall(ball, namesIn(view), view.match.noBallRuns)}. ${innings!.totalRuns} for ${innings!.wicketsLost}. ${situation(view)}`}
    </Box>
  )
}

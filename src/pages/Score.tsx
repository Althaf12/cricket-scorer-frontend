import { Alert, Box, Button, ButtonBase, Dialog, DialogActions, DialogContent, DialogTitle, Divider, IconButton, ListItemButton, ListItemText, Stack, Typography } from '@mui/material'
import { ArrowLeft, CircleAlert, CloudCheck, CloudOff, CloudUpload, Lock, Share2, Smartphone, Trophy, type LucideIcon } from 'lucide-react'
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { signIn } from '../auth/auth'
import { Announcer, LiveBoard } from '../components/LiveBoard'
import { BallChip } from '../components/match'
import { BallSheet } from '../components/scoring/BallSheet'
import { BatterChooser, BowlerChooser, canSwitchBatters, ChangeOvers, InningsStart, SwitchBatters } from '../components/scoring/choosers'
import { RunPad, type Entry } from '../components/scoring/RunPad'
import { useScorer, useWakeLock } from '../components/scoring/useScorer'
import { ShareSheet } from '../components/ShareSheet'
import { Loaded, Page, Sheet, useFeedback, useTitle } from '../components/ui'
import type { Scorer, ScorerState } from '../data/scorer'
import { oversOf, oversText } from '../engine/analytics'
import { applyOperation, battersReady, engineFor, lastBatterChoice, outcomeOf, switchBatters, toBall, undoSteps, type Operation } from '../engine/operations'
import { quickOnField, quickOpening } from '../engine/quick'
import { pane } from '../theme'
import type { BallInput, DeliveryView, InningsView, MatchView } from '../types/match'
import { describeBall, namesIn, plural, shortTeam } from '../utils/text'

export default function Score() {
  const { id = '' } = useParams()
  const scorer = useScorer(id)
  const { view, problem } = scorer.state
  if (!view) {
    return (
      <Page title="Scoring" back={`/matches/${id}`}>
        <Loaded<unknown> query={{ data: undefined, error: problem ? new Error(problem) : null, refetch: () => void scorer.open() }} height={180}>{() => null}</Loaded>
      </Page>
    )
  }
  return <Console view={view} scorer={scorer} />
}

type Open = null | 'wicket' | 'more' | 'batters' | 'overs' | 'share' | 'balls' | { edit: DeliveryView; innings: InningsView }
type Rechoose = null | 'nonStriker' | 'bowler'

function Console({ view, scorer }: { view: MatchView; scorer: Scorer }) {
  const { notify, confirm } = useFeedback()
  const [open, setOpen] = useState<Open>(null)
  const [rechoose, setRechoose] = useState<Rechoose>(null)
  const { match, teams } = view
  const title = `${teams[0].name} v ${teams[1].name}`
  useTitle(`Scoring ${title}`)
  const innings = view.innings.at(-1)
  const active = innings?.status === 'ONGOING' ? innings : undefined
  const calledOff = match.status === 'ABANDONED' || match.status === 'NO_RESULT'
  const due = match.tossWinnerId ? outcomeOf(view) : null
  useWakeLock(match.status === 'ONGOING')

  /** The innings in which the scorer chose to let the last batter carry on without a retired partner. */
  const [alone, setAlone] = useState<string | null>(null)
  const run = useCallback((op: Operation): boolean => {
    try {
      scorer.apply(op)
      setRechoose(null)
      return true
    } catch (e) {
      notify((e as Error).message, 'error')
      return false
    }
  }, [scorer, notify])

  /** A fair dot ball between the players now on the field. */
  const nextBall = (on: InningsView): BallInput => ({
    eventId: crypto.randomUUID(), inningsId: on.id, strikerId: on.strikerId!, nonStrikerId: on.nonStrikerId, bowlerId: on.bowlerId!,
    batterRuns: 0, boundary: false, extraType: 'NONE', extraRuns: 0, secondaryExtraType: null, penaltyRuns: 0,
    dismissalType: null, dismissedPlayerId: null, fielderId: null, commentary: null,
  })
  const bowl = (on: InningsView, entry: Entry & { penaltyRuns?: number }) => {
    navigator.vibrate?.(12)
    run({ type: 'ball', ball: { ...nextBall(on), ...entry } })
  }
  // A quick match never asks who bats or bowls: the next stand-ins come on by themselves.
  const quick = match.quick
  const quickChoice = quick && active && scorer.state.sync !== 'locked' ? quickOnField(view, active) : null
  const pending = quickChoice ? JSON.stringify(quickChoice) : ''
  const tried = useRef('')
  useEffect(() => {
    // Each choice is tried once, so a refusal shows its message instead of repeating.
    if (!pending || tried.current === pending) return
    tried.current = pending
    run(JSON.parse(pending) as Operation)
  }, [pending, run])
  const undo = () => {
    // An undo can bring back the very choice made before, which must then be made again.
    tried.current = ''
    if (innings) undoSteps(innings).every(run)
  }
  const changeBatters = (strikerId: string, nonStrikerId: string | null) => {
    try {
      const steps = switchBatters(view, strikerId, nonStrikerId)
      // All or nothing: none is taken unless every one is possible.
      steps.reduce(applyOperation, view)
      if (steps.every(run)) setOpen(null)
    } catch (e) {
      notify((e as Error).message, 'error')
    }
  }
  /** At the end of the first innings, whether the last batter plays on can still be changed. Both sides then follow it. */
  const choice = lastBatterChoice(view)
  const lastBatter = () => {
    setOpen(null)
    if (choice && run({ type: 'lastBatter', playsOn: choice.playsOn })) {
      notify(choice.playsOn ? 'The last batter plays on alone, for both sides' : 'No last batter alone, for both sides')
    }
  }
  const playOnButton = choice?.playsOn && <Button variant="outlined" onClick={lastBatter}>Let {namesIn(view)(choice.batterId) || 'the last batter'} bat on alone</Button>
  const endHere = choice && !choice.playsOn
  const ask = async (title: string, text: string, action: string, op: Operation) => {
    setOpen(null)
    if (await confirm({ title, text, action, danger: true })) run(op)
  }

  const panel = (): ReactNode => {
    if (teams.some((t) => !t.players.length) || !due) {
      return (
        <Message title="Not ready to start" text="Pick both sides and record the toss first.">
          <Button component={Link} to={`/matches/${match.id}/edit`} variant="contained" size="large">Finish match setup</Button>
        </Message>
      )
    }
    if (calledOff) {
      return (
        <Message title={match.matchResult!} text="You can pick up where play stopped if it goes ahead after all.">
          <Button variant="contained" size="large" onClick={() => run({ type: 'status', status: 'ONGOING' })}>Resume match</Button>
        </Message>
      )
    }
    if (match.status === 'COMPLETED') {
      return (
        <Message title={match.matchResult!} icon={Trophy} text="The scorecard is ready.">
          <Button component={Link} to={`/matches/${match.id}`} variant="contained" size="large">See the scorecard</Button>
          <Button color="inherit" onClick={undo}>Undo the last ball</Button>
        </Message>
      )
    }
    if (active) {
      const engine = engineFor(view, active)
      const { strikerId, nonStrikerId, bowlerId } = active
      const place = (part: Partial<Pick<InningsView, 'strikerId' | 'nonStrikerId' | 'bowlerId'>>) => {
        const on = { strikerId, nonStrikerId, bowlerId, ...part }
        if (on.strikerId && (on.nonStrikerId || engine.mayBatAlone(on.strikerId))) run({ type: 'onField', strikerId: on.strikerId, nonStrikerId: on.nonStrikerId, bowlerId: on.bowlerId })
      }
      if (pending) return null
      const undoButton = <Box sx={{ px: 2, pb: 2 }}><Button color="inherit" onClick={rechoose ? () => setRechoose(null) : undo}>{rechoose ? 'Cancel' : 'Undo the last ball'}</Button></Box>
      // A retired batter may still come back to join the last one, so that is asked once.
      const mayBeAlone = !!strikerId && !nonStrikerId && engine.mayBatAlone(strikerId)
      const partnerDue = !nonStrikerId && !(mayBeAlone && (alone === active.id || !engine.available().length))
      if (!strikerId || partnerDue || rechoose === 'nonStriker') {
        const end = !strikerId ? 'striker' : 'nonStriker'
        return (
          <>
            <BatterChooser
              view={view} teamId={active.battingTeamId} engine={engine} partnerId={end === 'striker' ? nonStrikerId : strikerId}
              onChoose={(id) => place(end === 'striker' ? { strikerId: id } : { nonStrikerId: id })}
              onAlone={mayBeAlone ? () => { setAlone(active.id); setRechoose(null) } : undefined} onEnd={() => run({ type: 'endInnings' })}
            />
            {undoButton}
          </>
        )
      }
      if (!bowlerId || rechoose === 'bowler') {
        return (
          <>
            <BowlerChooser view={view} teamId={active.bowlingTeamId} engine={engine} onChoose={(id) => place({ bowlerId: id })} />
            {endHere && !rechoose && <Box sx={{ px: 2, pb: 1 }}><Button color="inherit" onClick={lastBatter}>End here, without the last batter</Button></Box>}
            {undoButton}
          </>
        )
      }
      return (
        <RunPad
          wideRuns={match.wideRuns} noBallRuns={match.noBallRuns} canUndo onBall={(entry) => bowl(active, entry)}
          onWicket={() => setOpen('wicket')} onUndo={undo} onMore={() => setOpen('more')}
        />
      )
    }
    if (due.kind === 'next') {
      return (
        <>
          {quick ? (
            <Message
              title={`${due.superOver ? 'Super over: ' : ''}${teams.find((t) => t.id === due.battingTeamId)!.name} to bat`}
              text={due.superOver ? 'One over, two wickets.' : view.innings.length ? 'The other side bats next.' : 'Openers and bowlers are picked for you.'}
            >
              <Button variant="contained" size="large" onClick={() => run(quickOpening(view, due.battingTeamId))}>Start innings</Button>
            </Message>
          ) : (
            <InningsStart key={view.innings.length} view={view} battingTeamId={due.battingTeamId} superOver={due.superOver} onStart={run} />
          )}
          {innings && (
            <Stack direction="row" sx={{ px: 2, pb: 2, gap: 1, flexWrap: 'wrap' }}>
              {playOnButton}
              <Button color="inherit" onClick={undo}>Undo the last ball</Button>
              {due.superOver && view.innings.length % 2 === 0 && (
                <Button color="inherit" onClick={() => ask('Settle for a tie?', 'The match ends level, without a super over.', 'Match tied', { type: 'status', status: 'TIE' })}>Settle for a tie</Button>
              )}
              <Button color="inherit" onClick={() => setOpen('more')}>More</Button>
            </Stack>
          )}
        </>
      )
    }
    return null
  }

  const locked = scorer.state.sync === 'locked'
  return (
    <Box sx={{ minHeight: '100dvh', display: 'flex', flexDirection: 'column' }}>
      <Stack direction="row" component="header" sx={{ alignItems: 'center', gap: 1, px: 1, height: 56, m: { xs: 1.25, md: 1.5 }, mb: { xs: 0 }, borderRadius: '999px', ...pane }}>
        <IconButton component={Link} to={`/matches/${match.id}`} aria-label="Back to match"><ArrowLeft /></IconButton>
        <Typography component="h1" sx={{ flex: 1, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} aria-label={title}>{shortTeam(teams[0])} v {shortTeam(teams[1])}</Typography>
        <SyncBadge state={scorer.state} />
        <IconButton onClick={() => setOpen('share')} aria-label="Share live score"><Share2 size={21} /></IconButton>
      </Stack>
      {scorer.state.sync === 'signed-out' && (
        <Alert severity="warning" square action={<Button color="inherit" size="small" onClick={signIn}>Sign in</Button>}>
          Your sign-in has ended. Keep scoring; everything is safe on this device and is sent after you sign in again.
        </Alert>
      )}
      <Box
        component="main"
        sx={{
          flex: 1, width: '100%', maxWidth: 1180, mx: 'auto', display: 'grid', alignContent: { xs: 'space-between', md: 'start' }, gap: { md: 3 }, p: { md: 3 },
          gridTemplateColumns: { xs: 'minmax(0, 1fr)', md: 'minmax(0, 1.2fr) minmax(0, 1fr)' },
        }}
      >
        <Box sx={{ p: { xs: 1.25, md: 0 } }}>
          <LiveBoard view={view} onBall={(edit, on) => setOpen({ edit, innings: on })} />
          <LastBall view={view} />
        </Box>
        <Box sx={(t) => ({ pb: 'env(safe-area-inset-bottom)', [t.breakpoints.up('md')]: { ...pane, borderRadius: '26px' } })}>
          {locked ? (
            <Message icon={Lock} title="Scoring on another device" text="Only one device can score at a time. Take over to carry on here; the other one will stop.">
              <Button variant="contained" size="large" onClick={() => scorer.takeOver().catch((e) => notify((e as Error).message, 'error'))}>Score on this device</Button>
              <Button component={Link} to={`/matches/${match.id}`} color="inherit">Just watch</Button>
            </Message>
          ) : panel()}
        </Box>
      </Box>
      <Announcer view={view} />

      {open === 'wicket' && active && (
        <BallSheet mode="wicket" view={view} innings={active} ball={nextBall(active)} onClose={() => setOpen(null)} onSave={(ball) => run({ type: 'ball', ball }) && setOpen(null)} />
      )}
      {open && typeof open === 'object' && (
        <BallSheet
          mode="edit" view={view} innings={open.innings} ball={toBall(open.edit, open.innings.id)} onClose={() => setOpen(null)}
          onSave={(ball) => run({ type: 'editBall', ball }) && setOpen(null)}
        />
      )}
      <AllBalls view={view} open={open === 'balls'} onClose={() => setOpen(null)} onPick={(edit, on) => setOpen({ edit, innings: on })} />
      <ShareSheet matchId={match.id} title={title} open={open === 'share'} onClose={() => setOpen(null)} />
      {open === 'batters' && active && <SwitchBatters view={view} innings={active} onClose={() => setOpen(null)} onSwitch={changeBatters} />}
      {open === 'overs' && (
        <ChangeOvers
          view={view} onClose={() => setOpen(null)}
          onChange={(op) => {
            if (!run(op)) return
            setOpen(null)
            notify(`Now ${plural(op.overs, 'over')} each`)
          }}
        />
      )}
      <Sheet open={open === 'more'} title="More" onClose={() => setOpen(null)} width="xs">
        <Box sx={{ mx: -1.5, pb: 1 }}>
          {endHere && <Item title="End here, without the last batter" text="The same then goes for the other side. Only until the next ball is bowled" onClick={lastBatter} />}
          {active && battersReady(view, active) && (
            <>
              {!quick && canSwitchBatters(view, active, engineFor(view, active)) && (
                <Item title="Change batters" text="One or both go off, and can bat again later" onClick={() => setOpen('batters')} />
              )}
              {!quick && active.nonStrikerId && <Item title="Swap ends" text="Change who is on strike" onClick={() => {
                setOpen(null)
                run({ type: 'onField', strikerId: active.nonStrikerId!, nonStrikerId: active.strikerId, bowlerId: active.bowlerId })
              }} />}
              {!quick && !active.nonStrikerId && engineFor(view, active).available().length > 0 && (
                <Item title="Bring back a retired batter" onClick={() => { setOpen(null); setRechoose('nonStriker') }} />
              )}

              {!quick && <Item title="Change bowler" text="Also during an over, after an injury" onClick={() => { setOpen(null); setRechoose('bowler') }} />}
              <Item title="5 penalty runs" text="To the batting side" onClick={() => { setOpen(null); bowl(active, { extraType: 'PENALTY', penaltyRuns: 5 }) }} />
            </>
          )}
          {view.innings.length === 1 && <Item title="Change overs" text={`Now ${plural(match.oversPerInnings, 'over')} each. Play more or fewer`} onClick={() => setOpen('overs')} />}
          {innings && <Item title="Correct an earlier ball" text={quick ? 'Change runs or extras, or add a comment' : 'Change runs, extras, players or add a comment'} onClick={() => setOpen('balls')} />}
          <Divider sx={{ my: 1 }} />
          {match.status === 'ONGOING' && <Item title="Pause match" text="Shows viewers that play has stopped. The next ball resumes it" onClick={() => { setOpen(null); run({ type: 'status', status: 'PAUSED' }) }} />}
          {match.status === 'PAUSED' && <Item title="Resume match" onClick={() => { setOpen(null); run({ type: 'status', status: 'ONGOING' }) }} />}
          {active && active.deliveries.length > 0 && !endHere && <Item title="End this innings" text="Declare it closed at the current score" onClick={() => ask('End this innings?', `It closes at ${active.totalRuns}/${active.wicketsLost}. Undoing the last ball reopens it.`, 'End innings', { type: 'endInnings' })} />}
          <Item title="No result" text="Rain, or not enough overs" onClick={() => ask('End with no result?', 'The match closes without a winner. You can resume it later.', 'No result', { type: 'status', status: 'NO_RESULT' })} />
          <Item title="Abandon match" onClick={() => ask('Abandon this match?', 'The match closes without a winner. You can resume it later.', 'Abandon match', { type: 'status', status: 'ABANDONED' })} />
        </Box>
      </Sheet>
      <Conflict scorer={scorer} view={view} />
    </Box>
  )
}

const Item = ({ title, text, onClick }: { title: string; text?: string; onClick: () => void }) => (
  <ListItemButton onClick={onClick}><ListItemText primary={title} secondary={text} slotProps={{ primary: { sx: { fontWeight: 500 } } }} /></ListItemButton>
)


function Message({ title, text, icon: Icon, children }: { title: string; text: string; icon?: LucideIcon; children: ReactNode }) {
  return (
    <Stack sx={{ p: 3, gap: 1.5, textAlign: 'center', alignItems: 'stretch' }}>
      {Icon && <Box sx={{ color: 'secondary.main' }}><Icon size={44} strokeWidth={1.6} /></Box>}
      <Typography variant="h2">{title}</Typography>
      <Typography color="text.secondary" sx={{ mb: 1 }}>{text}</Typography>
      {children}
    </Stack>
  )
}

function LastBall({ view }: { view: MatchView }) {
  const ball = view.innings.at(-1)?.deliveries.at(-1)
  if (!ball) return null
  return <Typography variant="body2" color="text.secondary" sx={{ mt: 1.25, px: 1 }}>{describeBall(ball, namesIn(view), view.match.noBallRuns)}</Typography>
}

const SYNC: Record<ScorerState['sync'], { icon: LucideIcon; label: string; colour: string }> = {
  'device': { icon: Smartphone, label: 'On this device', colour: 'text.secondary' },
  'saved': { icon: CloudCheck, label: 'Saved', colour: 'success.main' },
  'saving': { icon: CloudUpload, label: 'Saving', colour: 'text.secondary' },
  'offline': { icon: CloudOff, label: 'Offline', colour: 'warning.main' },
  'signed-out': { icon: CloudOff, label: 'Signed out', colour: 'warning.main' },
  'locked': { icon: Lock, label: 'Viewing', colour: 'warning.main' },
  'conflict': { icon: CircleAlert, label: 'Needs you', colour: 'error.main' },
}

function SyncBadge({ state }: { state: ScorerState }) {
  const { icon: Icon, label, colour } = SYNC[state.sync]
  const waiting = state.pending > 0 && state.sync !== 'saving'
  return (
    <Stack direction="row" role="status" sx={{ alignItems: 'center', gap: 0.75, color: colour, whiteSpace: 'nowrap' }}>
      <Icon size={18} aria-hidden />
      <Typography variant="body2" sx={{ fontWeight: 500 }}>{label}{waiting && ` · ${state.pending} to send`}</Typography>
    </Stack>
  )
}

/** Every ball so far, newest first, to pick one to correct. */
function AllBalls({ view, open, onClose, onPick }: { view: MatchView; open: boolean; onClose: () => void; onPick: (d: DeliveryView, i: InningsView) => void }) {
  const name = namesIn(view)
  return (
    <Sheet open={open} title="Which ball?" onClose={onClose}>
      {view.innings.toReversed().map((i) => (
        <Box key={i.id} sx={{ mb: 2 }}>
          <Typography variant="h3" sx={{ mb: 1 }}>{view.teams.find((t) => t.id === i.battingTeamId)!.name}{i.superOver && ', super over'}</Typography>
          {oversOf(i).toReversed().map((o) => (
            <Stack key={o.number} direction="row" sx={{ alignItems: 'center', gap: 1.5, py: 1, borderTop: 1, borderColor: 'divider' }}>
              <Box sx={{ width: 64 }}>
                <Typography sx={{ fontWeight: 600 }}>Over {o.number + 1}</Typography>
                <Typography variant="body2" color="text.secondary">{o.total}/{o.totalWickets}</Typography>
              </Box>
              <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 0.75, flex: 1 }}>
                {o.balls.map((d) => (
                  <ButtonBase key={d.eventId} onClick={() => onPick(d, i)} aria-label={describeBall(d, name, view.match.noBallRuns)} sx={{ borderRadius: 99 }}>
                    <BallChip ball={d} size={40} />
                  </ButtonBase>
                ))}
              </Stack>
            </Stack>
          ))}
        </Box>
      ))}
    </Sheet>
  )
}

function Conflict({ scorer, view }: { scorer: Scorer; view: MatchView }) {
  const [busy, setBusy] = useState<'server' | 'mine' | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const innings = view.innings.at(-1)
  const keep = async (which: 'server' | 'mine') => {
    setBusy(which)
    setProblem(null)
    try {
      await scorer.resolve(which)
    } catch (e) {
      setProblem(e instanceof TypeError ? 'Could not reach the server. Try again when you have signal.' : (e as Error).message)
    } finally {
      setBusy(null)
    }
  }
  return (
    <Dialog open={scorer.state.sync === 'conflict'} maxWidth="xs" fullWidth aria-labelledby="conflict-title">
      <DialogTitle id="conflict-title" variant="h2">Two versions of this match</DialogTitle>
      <DialogContent>
        <Typography sx={{ mb: 1.5 }}>
          {plural(scorer.state.pending, 'step')} scored here could not be added to the saved match. It was probably changed on another device. Which version is right?
        </Typography>
        {innings && <Typography color="text.secondary">This device shows {innings.totalRuns}/{innings.wicketsLost} after {oversText(innings.legalBalls, view.match.ballsPerOver)} overs.</Typography>}
        {scorer.state.problem && <Typography color="text.secondary" variant="body2" sx={{ mt: 1 }}>The server said: {scorer.state.problem}</Typography>}
        {problem && <Alert severity="error" sx={{ mt: 2 }}>{problem}</Alert>}
      </DialogContent>
      <DialogActions sx={{ px: 3, pb: 2.5, flexWrap: 'wrap', gap: 1 }}>
        <Button color="inherit" onClick={() => keep('server')} loading={busy === 'server'} disabled={!!busy}>Use the saved version</Button>
        <Button variant="contained" onClick={() => keep('mine')} loading={busy === 'mine'} disabled={!!busy}>Keep this device’s version</Button>
      </DialogActions>
    </Dialog>
  )
}

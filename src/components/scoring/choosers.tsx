import { Box, Button, ButtonBase, IconButton, ListItemButton, MenuItem, Stack, TextField, Typography } from '@mui/material'
import { Minus, Plus } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { oversText } from '../../engine/analytics'
import type { BattingCard, InningsEngine } from '../../engine/innings'
import { engineFor, lowestBowlerLimit, MAX_OVERS, otherTeam, oversSoFar, rulesFor, suggestedBowlerLimit, type Operation } from '../../engine/operations'
import type { InningsView, MatchView } from '../../types/match'
import { plural } from '../../utils/text'
import { Sheet } from '../ui'

/** The questions that take the place of the run pad whenever play cannot go on without an answer. */

const Question = ({ title, text, children }: { title: string; text?: string; children: ReactNode }) => (
  <Box sx={{ p: { xs: 2, sm: 2.5 } }}>
    <Typography variant="h2">{title}</Typography>
    {text && <Typography color="text.secondary" sx={{ mt: 0.5 }}>{text}</Typography>}
    <Box sx={{ mt: 1.5 }}>{children}</Box>
  </Box>
)

const Row = ({ name, note, figures, disabled, on, onClick }: {
  name: string
  note?: string
  figures?: string
  disabled?: boolean
  /** Whether it is picked, where a tap does not answer the question at once. */
  on?: boolean
  onClick: () => void
}) => (
  <ListItemButton
    disabled={disabled} selected={on} aria-pressed={on} onClick={onClick}
    sx={{ minHeight: 52, border: 1, borderColor: on ? 'primary.main' : 'divider', mb: 1, gap: 1.5 }}
  >
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Typography sx={{ fontWeight: 500, overflowWrap: 'anywhere' }}>{name}</Typography>
      {note && <Typography variant="body2" color="text.secondary">{note}</Typography>}
    </Box>
    {figures && <Typography variant="score" sx={{ fontSize: 20 }}>{figures}</Typography>}
  </ListItemButton>
)

/** Those who can come in: first whoever has not batted, then those who went off earlier. */
const waitingToBat = (view: MatchView, teamId: string, engine: InningsEngine, without: (string | null)[]) => {
  const free = new Set(engine.available())
  return view.teams.find((t) => t.id === teamId)!.players
    .filter((p) => free.has(p.playerId) && !without.includes(p.playerId))
    .map((p) => ({ ...p, card: engine.batting.get(p.playerId) }))
    .sort((a, b) => Number(!!a.card) - Number(!!b.card))
}

const batterRow = (card: BattingCard | undefined) => ({
  note: card && 'Went off earlier, can bat again',
  figures: card && `${card.runs} (${card.balls})`,
})

export function BatterChooser({ view, teamId, engine, partnerId, onChoose, onAlone, onEnd }: {
  view: MatchView
  teamId: string
  engine: InningsEngine
  /** The batter staying in, who cannot be picked again. */
  partnerId: string | null
  onChoose: (id: string) => void
  /** Given when the batter staying in may carry on alone. */
  onAlone?: () => void
  onEnd: () => void
}) {
  const side = view.teams.find((t) => t.id === teamId)!.players
  const options = waitingToBat(view, teamId, engine, [partnerId])
  return (
    <Question title="Who comes in?" text={options.length || onAlone ? undefined : 'Nobody is left to bat.'}>
      {options.map((p) => <Row key={p.playerId} name={p.name} onClick={() => onChoose(p.playerId)} {...batterRow(p.card)} />)}
      {onAlone && <Row name={`${side.find((p) => p.playerId === partnerId)!.name} bats alone`} note="Last batter" onClick={onAlone} />}
      {!options.length && !onAlone && <Button variant="contained" size="large" fullWidth onClick={onEnd}>End the innings</Button>}
    </Question>
  )
}

/** Whether somebody is waiting who could take a batter's place. */
export const canSwitchBatters = (view: MatchView, innings: InningsView, engine: InningsEngine) =>
  waitingToBat(view, innings.battingTeamId, engine, [innings.strikerId, innings.nonStrikerId]).length > 0

/** Puts in one or two new batters at once. The first pick replaces the chosen batter, the next one the other. */
export function SwitchBatters({ view, innings, onClose, onSwitch }: {
  view: MatchView
  innings: InningsView
  onClose: () => void
  onSwitch: (strikerId: string, nonStrikerId: string | null) => void
}) {
  const [engine] = useState(() => engineFor(view, innings))
  const [now] = useState(() => [innings.strikerId!, innings.nonStrikerId])
  const [next, setNext] = useState(now)
  const [end, setEnd] = useState(0)
  const side = view.teams.find((t) => t.id === innings.battingTeamId)!.players
  const name = (id: string | null) => side.find((p) => p.playerId === id)?.name ?? ''
  const waiting = waitingToBat(view, innings.battingTeamId, engine, now)
  const changes = next.filter((id, n) => id !== now[n]).length

  const pick = (id: string) => {
    const at = next.indexOf(id)
    if (at >= 0) {
      // A second tap takes the pick back.
      setNext(next.with(at, now[at]))
      return setEnd(at)
    }
    setNext(next.with(end, id))
    const other = 1 - end
    if (now[other] && next[other] === now[other]) setEnd(other)
  }

  return (
    <Sheet
      open title="Change batters" onClose={onClose} width="xs"
      actions={
        <Button variant="contained" size="large" fullWidth disabled={!changes} onClick={() => onSwitch(next[0]!, next[1])}>
          {changes === 2 ? 'Change both batters' : 'Change batter'}
        </Button>
      }
    >
      <Box role="group" aria-label="Who goes off" sx={{ display: 'grid', gap: 1, gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
        {now.map((id, n) => {
          if (!id) return null
          const card = engine.batting.get(id)
          const changed = next[n] !== id
          return (
            <ButtonBase
              key={id} onClick={() => setEnd(n)} aria-pressed={end === n}
              sx={{
                display: 'flex', flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'flex-start', textAlign: 'left', p: 1.5, borderRadius: '18px', border: 2, minHeight: 92,
                borderColor: end === n ? 'primary.main' : 'divider', bgcolor: end === n ? 'action.selected' : 'transparent',
              }}
            >
              <Typography variant="body2" color="text.secondary">{n ? 'Other end' : 'On strike'}</Typography>
              <Typography sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}>{name(next[n])}</Typography>
              <Typography variant="body2" color={changed ? 'primary' : 'text.secondary'}>
                {changed ? `for ${name(id)}` : `${card?.runs ?? 0} (${card?.balls ?? 0})`}
              </Typography>
            </ButtonBase>
          )
        })}
      </Box>
      <Typography color="text.secondary" variant="body2" sx={{ mt: 1.5, mb: 1.5 }}>
        Tap who comes in for {name(now[end])}. Whoever goes off is not out and can bat again.
      </Typography>
      {waiting.map((p) => <Row key={p.playerId} name={p.name} on={next.includes(p.playerId)} onClick={() => pick(p.playerId)} {...batterRow(p.card)} />)}
    </Sheet>
  )
}

function Stepper({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (n: number) => void }) {
  const step = (by: number, icon: ReactNode, what: string) => (
    <IconButton onClick={() => onChange(value + by)} disabled={value + by < min || value + by > max} aria-label={`${what}: ${label}`} sx={{ width: 52, height: 52, border: 1, borderColor: 'divider' }}>
      {icon}
    </IconButton>
  )
  return (
    <Stack direction="row" role="group" aria-label={label} sx={{ alignItems: 'center', gap: 1 }}>
      <Typography sx={{ flex: 1, fontWeight: 500 }}>{label}</Typography>
      {step(-1, <Minus size={20} />, 'Fewer')}
      <Typography variant="score" role="status" sx={{ width: 52, textAlign: 'center', fontSize: 34 }}>{value}</Typography>
      {step(1, <Plus size={20} />, 'More')}
    </Stack>
  )
}

/** Makes the match longer or shorter while the first innings can still follow. */
export function ChangeOvers({ view, onClose, onChange }: {
  view: MatchView
  onClose: () => void
  onChange: (op: Extract<Operation, { type: 'overs' }>) => void
}) {
  const { match } = view
  const [overs, setOvers] = useState(match.oversPerInnings)
  /** The scorer's own choice. Until there is one, the limit follows the overs. */
  const [chosen, setChosen] = useState<number | null>(null)
  const { fewest } = oversSoFar(view)
  const lowest = lowestBowlerLimit(view, overs)
  const limit = match.maxOversPerBowler && Math.max(lowest, Math.min(chosen ?? suggestedBowlerLimit(view, overs)!, overs))
  const same = overs === match.oversPerInnings && limit === match.maxOversPerBowler
  const innings = view.innings.at(-1)
  const endsNow = innings?.status === 'ONGOING' && innings.legalBalls >= overs * match.ballsPerOver
  return (
    <Sheet
      open title="Change overs" onClose={onClose} width="xs"
      actions={
        <Button variant="contained" size="large" fullWidth disabled={same} onClick={() => onChange({ type: 'overs', overs, maxOversPerBowler: limit })}>
          {same ? `Now ${plural(overs, 'over')} each` : endsNow ? `Change to ${plural(overs, 'over')} and end the innings` : `Change to ${plural(overs, 'over')} each`}
        </Button>
      }
    >
      <Stack sx={{ gap: 2 }}>
        <Stepper label="Overs each" value={overs} min={fewest} max={MAX_OVERS} onChange={setOvers} />
        {limit && <Stepper label="Most per bowler" value={limit} min={lowest} max={overs} onChange={setChosen} />}
        <Typography color="text.secondary" variant="body2">
          Both innings get the same overs. This can be changed until the second innings starts.
          {innings && innings.legalBalls > 0 && ` ${oversText(innings.legalBalls, match.ballsPerOver)} overs are already bowled.`}
        </Typography>
      </Stack>
    </Sheet>
  )
}

export function BowlerChooser({ view, teamId, engine, onChoose }: { view: MatchView; teamId: string; engine: InningsEngine; onChoose: (id: string) => void }) {
  const side = view.teams.find((t) => t.id === teamId)!.players.filter((p) => !p.substitute)
  const limit = engine.rules.maxOversPerBowler
  const options = side.map((p) => ({ ...p, card: engine.bowling.get(p.playerId), problem: engine.bowlerProblem(p.playerId) }))
  // Those who have bowled first, then everyone else in team order. Whoever cannot bowl goes last.
  options.sort((a, b) => Number(!!a.problem) - Number(!!b.problem) || Number(!a.card) - Number(!b.card))
  return (
    <Question title="Who bowls next?" text={limit ? `At most ${limit} ${limit === 1 ? 'over' : 'overs'} each.` : undefined}>
      {options.map(({ playerId, name, keeper, card, problem }) => (
        <Row
          key={playerId} name={name} disabled={!!problem} onClick={() => onChoose(playerId)}
          note={problem ?? (keeper ? 'Wicketkeeper' : undefined)}
          figures={card && `${oversText(card.legalBalls, engine.rules.ballsPerOver)}-${card.maidens}-${card.runs}-${card.wickets}`}
        />
      ))}
    </Question>
  )
}

/** Openers and first bowler, for every innings including super overs. */
export function InningsStart({ view, battingTeamId, superOver, onStart }: {
  view: MatchView
  battingTeamId: string
  superOver: boolean
  onStart: (op: Operation) => void
}) {
  const batting = view.teams.find((t) => t.id === battingTeamId)!
  const bowling = view.teams.find((t) => t.id === otherTeam(view, battingTeamId))!
  const batters = batting.players.filter((p) => !p.substitute)
  const bowlers = bowling.players.filter((p) => !p.substitute)
  const [strikerId, setStriker] = useState(batters[0]?.playerId ?? '')
  const [nonStrikerId, setNonStriker] = useState(batters[1]?.playerId ?? '')
  const [bowlerId, setBowler] = useState('')
  // Picking the batter at the other end makes the two change places.
  const chooseStriker = (id: string) => {
    if (id === nonStrikerId) setNonStriker(strikerId)
    setStriker(id)
  }
  const chooseNonStriker = (id: string) => {
    if (id === strikerId) setStriker(nonStrikerId)
    setNonStriker(id)
  }
  const field = (label: string, value: string, set: (id: string) => void, from: typeof batters) => (
    <TextField select label={label} value={value} onChange={(e) => set(e.target.value)}>
      {from.map((p) => <MenuItem key={p.playerId} value={p.playerId}>{p.name}</MenuItem>)}
    </TextField>
  )
  const { maxWickets } = rulesFor(view, superOver)
  return (
    <Question
      title={superOver ? `Super over: ${batting.name} bat` : `${batting.name} to bat`}
      text={superOver ? `One over, ${maxWickets} ${maxWickets === 1 ? 'wicket' : 'wickets'}.` : undefined}
    >
      <Stack sx={{ gap: 2, mt: 1 }}>
        {field('Facing the first ball', strikerId, chooseStriker, batters)}
        {field('At the other end', nonStrikerId, chooseNonStriker, batters)}
        {field(`Bowling for ${bowling.name}`, bowlerId, setBowler, bowlers)}
        <Button
          variant="contained" size="large" disabled={!strikerId || !nonStrikerId || !bowlerId}
          onClick={() => onStart({ type: 'startInnings', inningsId: crypto.randomUUID(), strikerId, nonStrikerId, bowlerId })}
        >
          Play
        </Button>
      </Stack>
    </Question>
  )
}

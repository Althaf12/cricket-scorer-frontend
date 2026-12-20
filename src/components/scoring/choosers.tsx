import { Box, Button, ListItemButton, MenuItem, Stack, TextField, Typography } from '@mui/material'
import { useState, type ReactNode } from 'react'
import { oversText } from '../../engine/analytics'
import type { InningsEngine } from '../../engine/innings'
import { otherTeam, rulesFor, type Operation } from '../../engine/operations'
import type { MatchView } from '../../types/match'

/** The questions that take the place of the run pad whenever play cannot go on without an answer. */

const Question = ({ title, text, children }: { title: string; text?: string; children: ReactNode }) => (
  <Box sx={{ p: { xs: 2, sm: 2.5 } }}>
    <Typography variant="h2">{title}</Typography>
    {text && <Typography color="text.secondary" sx={{ mt: 0.5 }}>{text}</Typography>}
    <Box sx={{ mt: 1.5 }}>{children}</Box>
  </Box>
)

const Row = ({ name, note, figures, disabled, onClick }: { name: string; note?: string; figures?: string; disabled?: boolean; onClick: () => void }) => (
  <ListItemButton disabled={disabled} onClick={onClick} sx={{ minHeight: 52, border: 1, borderColor: 'divider', mb: 1, gap: 1.5 }}>
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Typography sx={{ fontWeight: 500, overflowWrap: 'anywhere' }}>{name}</Typography>
      {note && <Typography variant="body2" color="text.secondary">{note}</Typography>}
    </Box>
    {figures && <Typography variant="score" sx={{ fontSize: 20 }}>{figures}</Typography>}
  </ListItemButton>
)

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
  const free = new Set(engine.available())
  const options = side.filter((p) => free.has(p.playerId) && p.playerId !== partnerId)
  return (
    <Question title="Who comes in?" text={options.length || onAlone ? undefined : 'Nobody is left to bat.'}>
      {options.map((p) => {
        const card = engine.batting.get(p.playerId)
        return (
          <Row
            key={p.playerId} name={p.name} onClick={() => onChoose(p.playerId)}
            note={card ? 'Retired hurt, coming back' : undefined} figures={card ? `${card.runs} (${card.balls})` : undefined}
          />
        )
      })}
      {onAlone && <Row name={`${side.find((p) => p.playerId === partnerId)!.name} bats alone`} note="Last batter" onClick={onAlone} />}
      {!options.length && !onAlone && <Button variant="contained" size="large" fullWidth onClick={onEnd}>End the innings</Button>}
    </Question>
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
  const field = (label: string, value: string, set: (id: string) => void, from: typeof batters, taken?: string) => (
    <TextField select label={label} value={value} onChange={(e) => set(e.target.value)}>
      {from.map((p) => <MenuItem key={p.playerId} value={p.playerId} disabled={p.playerId === taken}>{p.name}</MenuItem>)}
    </TextField>
  )
  const { maxWickets } = rulesFor(view, superOver)
  return (
    <Question
      title={superOver ? `Super over: ${batting.name} bat` : `${batting.name} to bat`}
      text={superOver ? `One over, ${maxWickets} ${maxWickets === 1 ? 'wicket' : 'wickets'}.` : undefined}
    >
      <Stack sx={{ gap: 2, mt: 1 }}>
        {field('Facing the first ball', strikerId, setStriker, batters, nonStrikerId)}
        {field('At the other end', nonStrikerId, setNonStriker, batters, strikerId)}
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

import { Alert, Box, Button, MenuItem, Stack, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material'
import { useState, type ReactNode } from 'react'
import { ALL_DISMISSALS, dismissalAllowed, EITHER_BATTER, isEvent } from '../../engine/innings'
import { engineFor } from '../../engine/operations'
import type { BallInput, DismissalType, ExtraType, InningsView, MatchView, SquadPlayer } from '../../types/match'
import { DISMISSALS } from '../../utils/text'
import { Sheet } from '../ui'
import { fromForm, needsFielder, toForm, type BallForm } from './ballForm'

const DELIVERIES: [ExtraType, string][] = [['NONE', 'Fair ball'], ['WIDE', 'Wide'], ['NO_BALL', 'No-ball'], ['BYE', 'Byes'], ['LEG_BYE', 'Leg byes'], ['PENALTY', 'Penalty']]

interface Props {
  /** wicket: only what is needed to record a dismissal. edit: every detail of a ball already bowled. */
  mode: 'wicket' | 'edit'
  view: MatchView
  innings: InningsView
  ball: BallInput
  onClose: () => void
  /** Rejecting with an error shows it here. */
  onSave: (ball: BallInput) => void
}

export function BallSheet(props: Props) {
  return (
    <Sheet open title={props.mode === 'wicket' ? 'Wicket' : 'Correct this ball'} onClose={props.onClose}>
      <Form {...props} />
    </Sheet>
  )
}

function Form({ mode, view, innings, ball, onClose, onSave }: Props) {
  const { match } = view
  const [form, setForm] = useState<BallForm>(() => toForm(ball, match))
  const [problem, setProblem] = useState<string | null>(null)
  const set = (part: Partial<BallForm>) => {
    setForm((f) => ({ ...f, ...part }))
    setProblem(null)
  }

  // The innings as it stood just before this ball decides what is possible.
  const at = innings.deliveries.findIndex((d) => d.eventId === ball.eventId)
  const [before] = useState(() => engineFor(view, innings, at < 0 ? undefined : at))
  const bowlingSide = view.teams.find((t) => t.id === innings.bowlingTeamId)!.players
  const battingSide = view.teams.find((t) => t.id === innings.battingTeamId)!.players
  // The last batter may be on their own.
  const batters = [ball.strikerId, ball.nonStrikerId].filter((id) => id !== null)
  const name = (id: string) => battingSide.find((p) => p.playerId === id)?.name ?? ''

  const how = form.dismissalType
  const event = isEvent(how)
  const result = fromForm(form, ball, match)
  const valid = (f: Partial<BallForm>) => {
    try {
      // apply() checks everything before it changes anything, but success would change the engine: use a copy.
      engineFor(view, innings, at < 0 ? undefined : at).apply(fromForm({ ...form, ...f }, ball, match))
      return true
    } catch {
      return false
    }
  }

  const chooseHow = (next: DismissalType | null) => {
    const delivery = next && !dismissalAllowed(next, form.extraType, before.freeHitNext) ? 'NONE' : form.extraType
    const keepsRuns = next === null || ['RUN_OUT', 'OBSTRUCTING_THE_FIELD', 'HIT_THE_BALL_TWICE'].includes(next)
    set({
      dismissalType: next,
      extraType: delivery,
      runs: keepsRuns ? form.runs : 0,
      boundary: keepsRuns && form.boundary,
      outId: next && (EITHER_BATTER.includes(next) ? form.outId ?? form.strikerId : form.strikerId),
      fielderId: next === 'STUMPED' ? bowlingSide.find((p) => p.keeper)?.playerId ?? null : null,
    })
  }

  const possible = ALL_DISMISSALS.filter((d) =>
    DELIVERIES.some(([type]) => dismissalAllowed(d, type, before.freeHitNext) && (mode === 'edit' || type !== 'PENALTY')),
  )
  const deliveries = DELIVERIES.filter(([type]) => (!how || dismissalAllowed(how, type, before.freeHitNext)) && (mode === 'edit' || type !== 'PENALTY'))
  const runsMatter = mode === 'edit' ? !event : how !== null && ['RUN_OUT', 'OBSTRUCTING_THE_FIELD', 'HIT_THE_BALL_TWICE'].includes(how)
  const runChoices = form.extraType === 'PENALTY' ? [5] : [0, 1, 2, 3, 4, 5, 6]

  const save = () => {
    try {
      engineFor(view, innings, at < 0 ? undefined : at).apply(result)
      onSave(result)
    } catch (e) {
      setProblem((e as Error).message)
    }
  }

  return (
    <Stack sx={{ gap: 2.5 }}>
      {before.freeHitNext && <Alert severity="warning">Free hit: only a run out, obstruction or double hit counts.</Alert>}
      <Choice label={mode === 'wicket' ? 'How?' : 'Dismissal'}>
        {mode === 'edit' && <Option on={!how} onClick={() => chooseHow(null)}>Not out</Option>}
        {possible.map((d) => <Option key={d} on={how === d} onClick={() => chooseHow(d)}>{DISMISSALS[d]}</Option>)}
      </Choice>

      {how && EITHER_BATTER.includes(how) && batters.length > 1 && (
        <Choice label="Who?">
          {batters.map((id) => <Option key={id} on={form.outId === id} onClick={() => set({ outId: id })}>{name(id)}</Option>)}
        </Choice>
      )}

      {how && needsFielder(how) && (
        <Choice label={how === 'CAUGHT' ? 'Caught by' : how === 'STUMPED' ? 'Stumped by' : 'Thrown by'} help="Optional">
          {bowlingSide.filter((p) => how !== 'CAUGHT' || p.playerId !== form.bowlerId).map((p) => (
            <Option key={p.playerId} on={form.fielderId === p.playerId} onClick={() => set({ fielderId: form.fielderId === p.playerId ? null : p.playerId })}>
              {p.name}{p.substitute && ' (sub)'}
            </Option>
          ))}
        </Choice>
      )}

      {!event && (mode === 'edit' || (how && deliveries.length > 1)) && (
        <Choice label="Delivery">
          {deliveries.map(([type, label]) => (
            <Option key={type} on={form.extraType === type} onClick={() => set({ extraType: type, boundary: false, runs: type === 'PENALTY' ? 5 : type === 'BYE' || type === 'LEG_BYE' ? Math.max(1, form.runs) : form.runs })}>
              {label}
            </Option>
          ))}
        </Choice>
      )}

      {runsMatter && (
        <Choice label={mode === 'wicket' ? 'Runs completed' : form.extraType === 'WIDE' ? 'Runs run on the wide' : 'Runs'}>
          {runChoices.map((n) => (
            <Option key={n} on={form.runs === n && !form.boundary} disabled={(form.extraType === 'BYE' || form.extraType === 'LEG_BYE') && n === 0} onClick={() => set({ runs: n, boundary: false })}>
              {n}
            </Option>
          ))}
          {mode === 'edit' && !how && (form.extraType === 'NONE' || form.extraType === 'NO_BALL') && [4, 6].map((n) => (
            <Option key={`b${n}`} on={form.runs === n && form.boundary} onClick={() => set({ runs: n, boundary: true, noBallRuns: 'BAT' })}>
              {n === 4 ? 'FOUR' : 'SIX'}
            </Option>
          ))}
        </Choice>
      )}

      {runsMatter && form.extraType === 'NO_BALL' && form.runs > 0 && !form.boundary && (
        <ToggleButtonGroup exclusive size="small" value={form.noBallRuns} onChange={(_, v) => v && set({ noBallRuns: v })} aria-label="Runs came from">
          <ToggleButton value="BAT">Off the bat</ToggleButton>
          <ToggleButton value="BYE">Byes</ToggleButton>
          <ToggleButton value="LEG_BYE">Leg byes</ToggleButton>
        </ToggleButtonGroup>
      )}

      {mode === 'edit' && (
        <Box sx={{ display: 'grid', gap: 2, gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
          <TextField
            select label="On strike" value={form.strikerId}
            onChange={(e) => set({ strikerId: e.target.value, nonStrikerId: batters.find((id) => id !== e.target.value) ?? null })}
          >
            {batters.map((id) => <MenuItem key={id} value={id}>{name(id)}</MenuItem>)}
          </TextField>
          <TextField select label="Bowler" value={form.bowlerId} onChange={(e) => set({ bowlerId: e.target.value })}>
            {bowlersFor(bowlingSide, form.bowlerId, (id) => !before.bowlerProblem(id)).map((p) => <MenuItem key={p.playerId} value={p.playerId}>{p.name}</MenuItem>)}
          </TextField>
          <TextField
            label="Comment" value={form.commentary} onChange={(e) => set({ commentary: e.target.value })} sx={{ gridColumn: '1 / -1' }}
            placeholder="Shown in the commentary" slotProps={{ htmlInput: { maxLength: 500 } }}
          />
        </Box>
      )}

      {problem && <Alert severity="error">{problem}</Alert>}
      <Stack direction="row" sx={{ gap: 1, justifyContent: 'flex-end', pb: 1 }}>
        <Button color="inherit" onClick={onClose}>Cancel</Button>
        <Button
          variant="contained" size="large" color={mode === 'wicket' ? 'error' : 'primary'} onClick={save}
          disabled={(mode === 'wicket' && !how) || !valid({})}
        >
          {mode === 'wicket' ? 'Record wicket' : 'Save correction'}
        </Button>
      </Stack>
    </Stack>
  )
}

const bowlersFor = (side: SquadPlayer[], current: string, can: (id: string) => boolean) =>
  side.filter((p) => !p.substitute && (p.playerId === current || can(p.playerId)))

function Choice({ label, help, children }: { label: string; help?: string; children: ReactNode }) {
  return (
    <Box role="group" aria-label={label}>
      <Typography variant="subtitle2" component="h3" sx={{ mb: 1 }}>
        {label} {help && <Typography component="span" variant="body2" color="text.secondary">{help}</Typography>}
      </Typography>
      <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>{children}</Stack>
    </Box>
  )
}

const Option = ({ on, onClick, disabled, children }: { on: boolean; onClick: () => void; disabled?: boolean; children: ReactNode }) => (
  <Button variant={on ? 'contained' : 'outlined'} color={on ? 'primary' : 'inherit'} aria-pressed={on} onClick={onClick} disabled={disabled} sx={{ minWidth: 48, px: 1.75 }}>
    {children}
  </Button>
)

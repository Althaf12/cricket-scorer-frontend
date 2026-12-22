import {
  Alert, Box, Button, Card, Collapse, FormControlLabel, IconButton, MenuItem, Stack, Step, StepButton, Stepper, Switch, Tab, Tabs,
  TextField, ToggleButton, ToggleButtonGroup, Tooltip, Typography,
} from '@mui/material'
import { ArrowDown, ArrowUp, ChevronDown, Plus, UserPlus, X } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { Crest } from '../components/match'
import QuickMatch from './QuickMatch'
import { PlayerPicker } from '../components/PlayerPicker'
import { TeamForm } from '../components/rosterForms'
import { Loaded, Page, problemText, useFeedback } from '../components/ui'
import { useChange, useMatch, usePlayers, useTeams, useTournaments } from '../data/queries'
import type { MatchFormat, MatchRequest, MatchView, SquadEntry, Stage } from '../types/match'
import type { Player, Team, Tournament } from '../types/roster'
import { FORMATS, plural, STAGES, todayIso } from '../utils/text'

const STEPS = ['Match', 'Sides', 'Toss']
/** The server accepts at most this many people per side, substitutes included. */
const MAX_SQUAD = 20

const blank = (tournamentId: string | null): MatchRequest => ({
  title: null, teamAId: '', teamBId: '', tournamentId, stage: tournamentId ? 'LEAGUE' : null, matchNumber: null, matchFormat: 'T20',
  oversPerInnings: 20, playersPerTeam: 11, maxOversPerBowler: 4, ballsPerOver: 6, freeHitEnabled: true, superOverEnabled: true, lastManStands: false, quick: false,
  wideRuns: 1, noBallRuns: 1, ballType: null, venue: null, matchDate: todayIso(), tossWinnerId: null, tossDecision: null,
  teamASquad: [], teamBSquad: [],
})

function requestOf({ match, teams }: MatchView): MatchRequest {
  const { id: _id, status: _s, resultType: _r, winnerTeamId: _w, matchResult: _m, version: _v, createdAt: _c, updatedAt: _u, ...conditions } = match
  const squad = (n: number): SquadEntry[] =>
    teams[n].players.filter((p) => !p.substitute).map(({ playerId, captain, keeper, substitute }) => ({ playerId, captain, keeper, substitute }))
  return { ...conditions, teamAId: teams[0].id, teamBId: teams[1].id, teamASquad: squad(0), teamBSquad: squad(1) }
}

export function NewMatch() {
  const [params] = useSearchParams()
  return <Setup initial={blank(params.get('tournament'))} title="New match" back="/matches" />
}

export function EditMatch() {
  const { id = '' } = useParams()
  const match = useMatch(id)
  if (match.data?.match.quick) return <QuickMatch editing={match.data} />
  return match.data ? (
    <Setup initial={requestOf(match.data)} matchId={id} title="Match setup" back={`/matches/${id}`} />
  ) : (
    <Page title="Match setup" back={`/matches/${id}`}><Loaded query={match}>{() => null}</Loaded></Page>
  )
}

interface StepProps {
  form: MatchRequest
  change: (part: Partial<MatchRequest>) => void
  teams: Team[]
}

function Setup({ initial, matchId, title, back }: { initial: MatchRequest; matchId?: string; title: string; back: string }) {
  const teams = useTeams()
  const players = usePlayers()
  const tournaments = useTournaments()
  const navigate = useNavigate()
  const { notify } = useFeedback()
  const [form, setForm] = useState(initial)
  const [step, setStep] = useState(0)
  const save = useChange((r, v: MatchRequest) => (matchId ? r.matches.update(matchId, v) : r.matches.create(v)))
  const change = (part: Partial<MatchRequest>) => setForm((f) => ({ ...f, ...part }))

  const n = form.playersPerTeam
  const problems = [
    !form.teamAId || !form.teamBId ? 'Choose both teams'
      : form.teamAId === form.teamBId ? 'Choose two different teams'
        : form.oversPerInnings < 1 || form.oversPerInnings > 50 ? 'Overs must be between 1 and 50'
          : n < 2 || n > 11 ? 'Players per side must be between 2 and 11'
            : form.maxOversPerBowler && form.maxOversPerBowler * n < form.oversPerInnings ? 'The bowlers cannot cover all the overs with that limit'
              : null,
    form.teamASquad.length !== n || form.teamBSquad.length !== n ? `Pick ${n} players for each side` : null,
    !form.tossWinnerId || !form.tossDecision ? 'Record the toss' : null,
  ]

  const next = () => {
    if (step === 0) {
      // Start from the usual side, so that most matches need no picking at all.
      const usual = (teamId: string, current: SquadEntry[], other: SquadEntry[]) => {
        const team = teams.data!.find((t) => t.id === teamId)!
        const known = team.players.filter((m) => players.data!.some((p) => p.id === m.playerId))
        const valid = current.filter((e) => known.some((m) => m.playerId === e.playerId))
        const taken = new Set([...valid, ...other].map((e) => e.playerId))
        const more = known.filter((m) => !taken.has(m.playerId)).map((m) => ({ playerId: m.playerId, captain: m.captain, keeper: m.keeper, substitute: false }))
        return [...valid, ...more].slice(0, n)
      }
      const teamASquad = usual(form.teamAId, form.teamASquad, [])
      change({ teamASquad, teamBSquad: usual(form.teamBId, form.teamBSquad, teamASquad) })
    }
    setStep(step + 1)
    scrollTo({ top: 0 })
  }

  const finish = async (start: boolean) => {
    const picked = new Set([...form.teamASquad, ...form.teamBSquad].map((e) => e.playerId))
    // Everyone else in a squad can field as a substitute.
    const complete = (teamId: string, playing: SquadEntry[]) => {
      if (playing.length !== n) return []
      const rest = teams.data!.find((t) => t.id === teamId)!.players.filter((m) => !picked.has(m.playerId) && players.data!.some((p) => p.id === m.playerId))
      const bench = rest.slice(0, MAX_SQUAD - n).map((m) => {
        picked.add(m.playerId)
        return { playerId: m.playerId, captain: false, keeper: false, substitute: true }
      })
      return [...playing, ...bench]
    }
    try {
      const saved = await save.mutateAsync({
        ...form,
        title: form.title?.trim() || null,
        venue: form.venue?.trim() || null,
        teamASquad: complete(form.teamAId, form.teamASquad),
        teamBSquad: complete(form.teamBId, form.teamBSquad),
      })
      navigate(start ? `/matches/${saved.match.id}/score` : `/matches/${saved.match.id}`, { replace: true })
    } catch (e) {
      notify(problemText(e), 'error')
    }
  }

  const ready = teams.data && players.data && tournaments.data
  const failed = [teams, players, tournaments].find((q) => q.error)
  return (
    <Page title={title} back={back}>
      <Stepper nonLinear activeStep={step} alternativeLabel sx={{ mb: 3 }}>
        {STEPS.map((label, i) => (
          <Step key={label} completed={i < step && !problems[i]}>
            <StepButton onClick={() => setStep(i)} disabled={i > step}>{label}</StepButton>
          </Step>
        ))}
      </Stepper>
      {failed ? (
        <Loaded<unknown> query={failed}>{() => null}</Loaded>
      ) : !ready ? (
        <Loaded<unknown> query={{ data: undefined, error: null, refetch: () => {} }}>{() => null}</Loaded>
      ) : (
        <>
          {step === 0 && <Basics form={form} change={change} teams={teams.data!} tournaments={tournaments.data!} />}
          {step === 1 && <Sides form={form} change={change} teams={teams.data!} players={players.data!} />}
          {step === 2 && <Toss form={form} change={change} teams={teams.data!} />}
          <Stack direction="row" sx={{ gap: 1.5, mt: 3, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            {problems[step] && <Typography color="text.secondary" sx={{ flex: '1 1 200px' }} role="status">{problems[step]}</Typography>}
            {!problems[0] && <Button color="inherit" onClick={() => finish(false)} disabled={save.isPending}>Save for later</Button>}
            {step < 2 ? (
              <Button variant="contained" size="large" onClick={next} disabled={!!problems[step]}>Next</Button>
            ) : (
              <Button variant="contained" size="large" onClick={() => finish(true)} disabled={problems.some(Boolean)} loading={save.isPending}>
                Start match
              </Button>
            )}
          </Stack>
        </>
      )}
    </Page>
  )
}

const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <Card sx={{ p: { xs: 2, sm: 2.5 }, mb: 2 }}>
    <Typography variant="h3" component="h2" sx={{ mb: 2 }}>{title}</Typography>
    {children}
  </Card>
)
const halves = { display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' } }

function Basics({ form, change, teams, tournaments }: StepProps & { tournaments: Tournament[] }) {
  const [creating, setCreating] = useState<'teamAId' | 'teamBId' | null>(null)
  const [more, setMore] = useState(false)
  const cup = tournaments.find((t) => t.id === form.tournamentId)
  const offered = cup?.teamIds.length ? teams.filter((t) => cup.teamIds.includes(t.id)) : teams
  const setTeam = (side: 'teamAId' | 'teamBId', id: string) =>
    change({ [side]: id, [side === 'teamAId' ? 'teamASquad' : 'teamBSquad']: [], tossWinnerId: null })
  const setFormat = (f: MatchFormat | null) =>
    f && change({ matchFormat: f, oversPerInnings: FORMATS[f].overs, maxOversPerBowler: FORMATS[f].perBowler })
  const number = (key: 'oversPerInnings' | 'playersPerTeam' | 'ballsPerOver' | 'wideRuns' | 'noBallRuns', label: string, min: number, max: number) => (
    <TextField
      label={label} type="number" value={form[key] || ''} onChange={(e) => change({ [key]: Number(e.target.value) })}
      slotProps={{ htmlInput: { min, max, inputMode: 'numeric' } }}
    />
  )
  return (
    <>
      <Group title="Who is playing?">
        <Box sx={halves}>
          {(['teamAId', 'teamBId'] as const).map((side, n) => (
            <TextField
              key={side} select label={n ? 'Second team' : 'First team'} value={form[side]}
              onChange={(e) => (e.target.value === 'new' ? setCreating(side) : setTeam(side, e.target.value))}
            >
              {offered.map((t) => (
                <MenuItem key={t.id} value={t.id} disabled={t.id === form[n ? 'teamAId' : 'teamBId']}>{t.name}</MenuItem>
              ))}
              <MenuItem value="new" sx={{ fontWeight: 500, gap: 1 }}><Plus size={18} /> Create a team</MenuItem>
            </TextField>
          ))}
        </Box>
      </Group>

      <Group title="Format">
        <ToggleButtonGroup exclusive fullWidth value={form.matchFormat} onChange={(_, f) => setFormat(f)} color="primary" aria-label="Format" sx={{ mb: 2 }}>
          {(Object.keys(FORMATS) as MatchFormat[]).map((f) => <ToggleButton key={f} value={f}>{FORMATS[f].label}</ToggleButton>)}
        </ToggleButtonGroup>
        <Box sx={halves}>
          {form.matchFormat === 'CUSTOM' && number('oversPerInnings', 'Overs each', 1, 50)}
          {number('playersPerTeam', 'Players per side', 2, 11)}
        </Box>
        <FormControlLabel
          sx={{ mt: 1.5, alignItems: 'flex-start' }}
          control={<Switch checked={!!form.lastManStands} onChange={(_, on) => change({ lastManStands: on })} />}
          label={<>Last batter plays on alone<Typography variant="body2" color="text.secondary">{
            form.lastManStands ? `The innings ends after ${plural(form.playersPerTeam, 'wicket')}. The last batter always keeps the strike.`
              : `Off: the innings ends after ${plural(Math.max(1, form.playersPerTeam - 1), 'wicket')}.`
          } You can still change this at the end of the first innings.</Typography></>}
        />
        <br />
        <Button onClick={() => setMore(!more)} aria-expanded={more} endIcon={<ChevronDown size={18} style={{ rotate: more ? '180deg' : undefined }} />} sx={{ mt: 1 }}>
          Playing conditions
        </Button>
        <Collapse in={more}>
          <Box sx={{ ...halves, pt: 1.5 }}>
            <TextField
              label="Most overs per bowler" type="number" value={form.maxOversPerBowler ?? ''} helperText="Leave empty for no limit"
              onChange={(e) => change({ maxOversPerBowler: Number(e.target.value) || null })} slotProps={{ htmlInput: { min: 1, max: 50, inputMode: 'numeric' } }}
            />
            {number('ballsPerOver', 'Balls per over', 4, 8)}
            {number('wideRuns', 'Runs for a wide', 1, 5)}
            {number('noBallRuns', 'Runs for a no-ball', 1, 5)}
            <TextField select label="Ball" value={form.ballType ?? ''} onChange={(e) => change({ ballType: (e.target.value || null) as MatchRequest['ballType'] })}>
              <MenuItem value=""><em>Not set</em></MenuItem>
              <MenuItem value="LEATHER">Leather</MenuItem>
              <MenuItem value="TENNIS">Tennis</MenuItem>
              <MenuItem value="SOFT">Soft</MenuItem>
              <MenuItem value="OTHER">Other</MenuItem>
            </TextField>
            <Box>
              <FormControlLabel control={<Switch checked={form.freeHitEnabled} onChange={(_, on) => change({ freeHitEnabled: on })} />} label="Free hit after a no-ball" />
              <FormControlLabel control={<Switch checked={form.superOverEnabled} onChange={(_, on) => change({ superOverEnabled: on })} />} label="Super over if tied" />
            </Box>
          </Box>
        </Collapse>
      </Group>

      <Group title="Details">
        <Box sx={halves}>
          <TextField label="Venue" value={form.venue ?? ''} onChange={(e) => change({ venue: e.target.value })} slotProps={{ htmlInput: { maxLength: 200 } }} />
          <TextField label="Date" type="date" value={form.matchDate ?? ''} onChange={(e) => change({ matchDate: e.target.value || null })} slotProps={{ inputLabel: { shrink: true } }} />
          <TextField label="Match name" placeholder="Optional" value={form.title ?? ''} onChange={(e) => change({ title: e.target.value })} slotProps={{ htmlInput: { maxLength: 150 } }} />
          {tournaments.length > 0 && (
            <TextField
              select label="Tournament" value={cup?.id ?? ''}
              onChange={(e) => change({ tournamentId: e.target.value || null, stage: e.target.value ? form.stage ?? 'LEAGUE' : null })}
            >
              <MenuItem value=""><em>None</em></MenuItem>
              {tournaments.map((t) => <MenuItem key={t.id} value={t.id}>{t.name}</MenuItem>)}
            </TextField>
          )}
          {cup && (
            <>
              <TextField select label="Stage" value={form.stage ?? 'LEAGUE'} onChange={(e) => change({ stage: e.target.value as Stage })} helperText="League and group matches count in the table">
                {Object.entries(STAGES).map(([k, label]) => <MenuItem key={k} value={k}>{label}</MenuItem>)}
              </TextField>
              <TextField label="Match number" type="number" value={form.matchNumber ?? ''} onChange={(e) => change({ matchNumber: Number(e.target.value) || null })} slotProps={{ htmlInput: { min: 1, max: 999 } }} />
            </>
          )}
        </Box>
      </Group>
      <TeamForm open={!!creating} onClose={() => setCreating(null)} onSaved={(t) => creating && setTeam(creating, t.id)} />
    </>
  )
}

function Sides({ form, change, teams, players }: StepProps & { players: Player[] }) {
  const [tab, setTab] = useState(0)
  const sides = [
    { key: 'teamASquad' as const, team: teams.find((t) => t.id === form.teamAId)! },
    { key: 'teamBSquad' as const, team: teams.find((t) => t.id === form.teamBId)! },
  ]
  const count = (n: number) => `${form[sides[n].key].length}/${form.playersPerTeam}`
  return (
    <>
      <Tabs value={tab} onChange={(_, t) => setTab(t)} variant="fullWidth" sx={{ mb: 2 }}>
        {sides.map((s, n) => <Tab key={s.key} label={`${s.team.name} ${count(n)}`} />)}
      </Tabs>
      <SidePicker
        key={tab} team={sides[tab].team} players={players} size={form.playersPerTeam} chosen={form[sides[tab].key]}
        opponents={new Set(form[sides[1 - tab].key].map((e) => e.playerId))} onChange={(squad) => change({ [sides[tab].key]: squad })}
      />
      {form[sides[tab].key].length === form.playersPerTeam && form[sides[1 - tab].key].length < form.playersPerTeam && (
        <Button fullWidth variant="outlined" onClick={() => setTab(1 - tab)}>Now pick {sides[1 - tab].team.name}</Button>
      )}
    </>
  )
}

function SidePicker({ team, players, size, chosen, opponents, onChange }: {
  team: Team
  players: Player[]
  size: number
  chosen: SquadEntry[]
  opponents: Set<string>
  onChange: (squad: SquadEntry[]) => void
}) {
  const { notify } = useFeedback()
  const [picking, setPicking] = useState(false)
  const addToTeam = useChange((r, ids: string[]) =>
    r.teams.setPlayers(team.id, [...team.players, ...ids.map((playerId) => ({ playerId, captain: false, viceCaptain: false, keeper: false }))]),
  )
  const name = (id: string) => players.find((p) => p.id === id)?.fullName
  const bench = team.players.filter((m) => name(m.playerId) && !chosen.some((e) => e.playerId === m.playerId))
  const full = chosen.length >= size
  const add = (ids: string[]) => {
    const room = ids.filter((id) => !opponents.has(id)).slice(0, size - chosen.length)
    onChange([
      ...chosen,
      ...room.map((playerId) => {
        const m = team.players.find((x) => x.playerId === playerId)
        return {
          playerId, substitute: false,
          captain: !!m?.captain && !chosen.some((e) => e.captain),
          keeper: !!m?.keeper && !chosen.some((e) => e.keeper),
        }
      }),
    ])
  }
  const move = (from: number, to: number) => {
    const order = [...chosen]
    order.splice(to, 0, ...order.splice(from, 1))
    onChange(order)
  }
  /** Captain and keeper are each held by at most one player. */
  const mark = (role: 'captain' | 'keeper', id: string) =>
    onChange(chosen.map((e) => ({ ...e, [role]: e.playerId === id ? !e[role] : false })))

  return (
    <>
      <Group title={`Playing ${chosen.length} of ${size}`}>
        {!chosen.length && <Typography color="text.secondary">Tap players below to pick them. The order here is the batting order.</Typography>}
        {chosen.map((e, n) => (
          <Stack key={e.playerId} direction="row" sx={{ alignItems: 'center', minHeight: 48, borderTop: n ? 1 : 0, borderColor: 'divider' }}>
            <Typography variant="score" color="text.secondary" sx={{ width: 30, fontSize: 20 }}>{n + 1}</Typography>
            <Typography sx={{ flex: 1, fontWeight: 500, minWidth: 0, overflowWrap: 'anywhere' }}>{name(e.playerId)}</Typography>
            <RoleButton label="Captain" short="C" on={e.captain} onClick={() => mark('captain', e.playerId)} />
            <RoleButton label="Wicketkeeper" short="WK" on={e.keeper} onClick={() => mark('keeper', e.playerId)} />
            <IconButton size="small" disabled={n === 0} onClick={() => move(n, n - 1)} aria-label={`Move ${name(e.playerId)} up`}><ArrowUp size={18} /></IconButton>
            <IconButton size="small" disabled={n === chosen.length - 1} onClick={() => move(n, n + 1)} aria-label={`Move ${name(e.playerId)} down`}><ArrowDown size={18} /></IconButton>
            <IconButton size="small" onClick={() => onChange(chosen.filter((x) => x.playerId !== e.playerId))} aria-label={`Leave out ${name(e.playerId)}`}><X size={18} /></IconButton>
          </Stack>
        ))}
      </Group>
      <Group title="Squad">
        <Stack direction="row" sx={{ flexWrap: 'wrap', gap: 1 }}>
          {bench.map((m) => {
            const opponent = opponents.has(m.playerId)
            return (
              <Button key={m.playerId} variant="outlined" color="inherit" disabled={full || opponent} startIcon={<Plus size={17} />} onClick={() => add([m.playerId])}>
                {name(m.playerId)}{opponent && ' (other side)'}
              </Button>
            )
          })}
          <Button startIcon={<UserPlus size={18} />} onClick={() => setPicking(true)}>Add others</Button>
        </Stack>
        {full && bench.length > 0 && (
          <Alert severity="info" sx={{ mt: 2 }}>The side is full. Players left here can still field as substitutes.</Alert>
        )}
      </Group>
      <PlayerPicker
        open={picking} title={`Add to ${team.name}`} onClose={() => setPicking(false)} unavailable={new Set([...team.players.map((m) => m.playerId), ...opponents])}
        onAdd={(ids) => addToTeam.mutateAsync(ids).then(() => add(ids), (e) => notify(problemText(e), 'error'))}
      />
    </>
  )
}

const RoleButton = ({ label, short, on, onClick }: { label: string; short: string; on: boolean; onClick: () => void }) => (
  <Tooltip title={label}>
    <ToggleButton value={short} selected={on} onChange={onClick} size="small" color="secondary" aria-label={label} sx={{ minHeight: 34, minWidth: 38, p: 0, mr: 0.5, fontSize: 12 }}>
      {short}
    </ToggleButton>
  </Tooltip>
)

function Toss({ form, change, teams }: StepProps) {
  const [coin, setCoin] = useState<{ side: 'Heads' | 'Tails'; turns: number } | null>(null)
  const sides = [form.teamAId, form.teamBId].map((id) => teams.find((t) => t.id === id)!)
  const winner = sides.find((t) => t.id === form.tossWinnerId)
  const flip = () => {
    const heads = crypto.getRandomValues(new Uint8Array(1))[0] < 128
    setCoin({ side: heads ? 'Heads' : 'Tails', turns: (coin?.turns ?? 0) + 3 })
  }
  return (
    <>
      <Group title="Who won the toss?">
        <Box sx={halves}>
          {sides.map((t) => (
            <Button
              key={t.id} variant={winner === t ? 'contained' : 'outlined'} color={winner === t ? 'primary' : 'inherit'} aria-pressed={winner === t}
              onClick={() => change({ tossWinnerId: t.id })} sx={{ py: 2, justifyContent: 'flex-start', gap: 1.5, fontSize: '1.05rem', textAlign: 'left' }}
            >
              <Crest team={t} size={36} /> {t.name}
            </Button>
          ))}
        </Box>
      </Group>
      {winner && (
        <Group title={`${winner.name} chose to`}>
          <ToggleButtonGroup exclusive fullWidth color="primary" value={form.tossDecision} onChange={(_, d) => d && change({ tossDecision: d })} aria-label="Toss decision">
            <ToggleButton value="BAT" sx={{ py: 1.5 }}>Bat</ToggleButton>
            <ToggleButton value="BOWL" sx={{ py: 1.5 }}>Bowl</ToggleButton>
          </ToggleButtonGroup>
        </Group>
      )}
      <Stack direction="row" sx={{ alignItems: 'center', gap: 2, px: 1 }}>
        <Box sx={{ perspective: 400 }}>
          <Box
            aria-hidden
            sx={{
              width: 52, height: 52, borderRadius: 99, display: 'grid', placeItems: 'center', fontWeight: 600, color: '#2a1c00', bgcolor: '#ffc247',
              boxShadow: 'inset 0 0 0 4px rgba(0,0,0,.16)', transition: 'transform 1s cubic-bezier(.2,.7,.3,1)', transform: `rotateX(${(coin?.turns ?? 0) * 360}deg)`,
            }}
          >
            {coin?.side[0] ?? '?'}
          </Box>
        </Box>
        <Button onClick={flip}>No coin? Flip one here</Button>
        <Typography role="status" sx={{ fontWeight: 600 }}>{coin?.side}</Typography>
      </Stack>
      {form.matchDate && form.matchDate > todayIso() && <Alert severity="info" sx={{ mt: 2 }}>This match is dated in the future. Use “Save for later” to keep it as a fixture.</Alert>}
      <Typography color="text.secondary" variant="body2" sx={{ mt: 2 }}>{plural(form.oversPerInnings, 'over')} each, {form.playersPerTeam} players per side.</Typography>
    </>
  )
}

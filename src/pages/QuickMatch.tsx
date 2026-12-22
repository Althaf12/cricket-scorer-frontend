import { Autocomplete, Box, Button, Card, Collapse, FormControlLabel, Stack, Switch, TextField, ToggleButton, ToggleButtonGroup, Typography } from '@mui/material'
import { ChevronDown } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { CoinFlip } from '../components/CoinFlip'
import { Loaded, Page, problemText, useFeedback } from '../components/ui'
import { quickProblem, teamFor, tidyName } from '../data/quickTeams'
import { useChange, useTeams } from '../data/queries'
import type { MatchRequest, MatchView } from '../types/match'
import type { Team } from '../types/roster'
import { todayIso } from '../utils/text'

interface Form {
  teamA: string
  teamB: string
  overs: number
  players: number
  tossWinner: 0 | 1
  tossDecision: 'BAT' | 'BOWL'
  wideRuns: number
  noBallRuns: number
  freeHitEnabled: boolean
  superOverEnabled: boolean
  lastManStands: boolean
}

const fresh: Form = {
  teamA: '', teamB: '', overs: 6, players: 6, tossWinner: 0, tossDecision: 'BAT',
  wideRuns: 1, noBallRuns: 1, freeHitEnabled: true, superOverEnabled: true, lastManStands: false,
}

function formOf({ match, teams }: MatchView): Form {
  return {
    teamA: teams[0].name, teamB: teams[1].name, overs: match.oversPerInnings, players: match.playersPerTeam,
    tossWinner: match.tossWinnerId === teams[1].id ? 1 : 0, tossDecision: match.tossDecision ?? 'BAT',
    wideRuns: match.wideRuns, noBallRuns: match.noBallRuns, freeHitEnabled: match.freeHitEnabled,
    superOverEnabled: match.superOverEnabled, lastManStands: match.lastManStands,
  }
}

/** Two team names and the overs: a match scored ball by ball without picking any players. */
export default function QuickMatch({ editing }: { editing?: MatchView }) {
  const teams = useTeams()
  const back = editing ? `/matches/${editing.match.id}` : '/matches'
  return (
    <Page title={editing ? 'Quick match setup' : 'Quick match'} back={back}>
      <Loaded query={teams}>{(saved) => <QuickForm saved={saved} editing={editing} />}</Loaded>
    </Page>
  )
}

function QuickForm({ saved, editing }: { saved: Team[]; editing?: MatchView }) {
  const navigate = useNavigate()
  const { notify } = useFeedback()
  const [form, setForm] = useState<Form>(editing ? formOf(editing) : fresh)
  const [more, setMore] = useState(false)
  const change = (part: Partial<Form>) => setForm((f) => ({ ...f, ...part }))
  const problem = quickProblem({ teamA: form.teamA, teamB: form.teamB, overs: form.overs, players: form.players })

  const save = useChange(async (r, f: Form) => {
    const a = await teamFor(f.teamA, saved, (input) => r.teams.create(input))
    const b = await teamFor(f.teamB, [...saved, a], (input) => r.teams.create(input))
    const request: MatchRequest = {
      title: null, teamAId: a.id, teamBId: b.id, tournamentId: null, stage: null, matchNumber: null, matchFormat: 'CUSTOM',
      oversPerInnings: f.overs, playersPerTeam: f.players, maxOversPerBowler: null, ballsPerOver: 6,
      freeHitEnabled: f.freeHitEnabled, superOverEnabled: f.superOverEnabled, lastManStands: f.lastManStands, quick: true,
      wideRuns: f.wideRuns, noBallRuns: f.noBallRuns, ballType: null, venue: null,
      matchDate: editing?.match.matchDate ?? todayIso(), tossWinnerId: f.tossWinner ? b.id : a.id, tossDecision: f.tossDecision,
      teamASquad: [], teamBSquad: [],
    }
    return editing ? r.matches.update(editing.match.id, request) : r.matches.create(request)
  })

  const start = async () => {
    try {
      const view = await save.mutateAsync(form)
      navigate(`/matches/${view.match.id}/score`, { replace: true })
    } catch (e) {
      notify(problemText(e), 'error')
    }
  }

  const names = saved.map((t) => t.name)
  const teamField = (key: 'teamA' | 'teamB', label: string) => (
    <Autocomplete
      freeSolo options={names} inputValue={form[key]} onInputChange={(_, value) => change({ [key]: value })}
      renderInput={(params) => <TextField {...params} label={label} slotProps={{ htmlInput: { ...params.inputProps, maxLength: 100 } }} />}
    />
  )
  const number = (key: 'overs' | 'players' | 'wideRuns' | 'noBallRuns', label: string, min: number, max: number) => (
    <TextField
      label={label} type="number" value={form[key] || ''} onChange={(e) => change({ [key]: Number(e.target.value) })}
      slotProps={{ htmlInput: { min, max, inputMode: 'numeric' } }}
    />
  )
  const toggle = (key: 'freeHitEnabled' | 'superOverEnabled' | 'lastManStands', label: string) => (
    <FormControlLabel control={<Switch checked={form[key]} onChange={(e) => change({ [key]: e.target.checked })} />} label={label} />
  )
  const sideName = (n: 0 | 1) => tidyName(n ? form.teamB : form.teamA) || (n ? 'Second team' : 'First team')

  return (
    <>
      <Typography color="text.secondary" sx={{ mb: 2 }}>Score ball by ball with team names only.</Typography>
      <Group title="Teams">
        <Box sx={halves}>
          {teamField('teamA', 'First team')}
          {teamField('teamB', 'Second team')}
        </Box>
      </Group>
      <Group title="Match">
        <Box sx={halves}>
          {number('overs', 'Overs per side', 1, 50)}
          {number('players', 'Players per side', 2, 11)}
        </Box>
      </Group>
      <Group title="Toss">
        <Stack sx={{ gap: 1.5 }}>
          <ToggleButtonGroup exclusive fullWidth color="primary" value={form.tossWinner} onChange={(_, w) => w !== null && change({ tossWinner: w })} aria-label="Toss won by">
            <ToggleButton value={0} sx={{ py: 1.25, textTransform: 'none' }}>{sideName(0)}</ToggleButton>
            <ToggleButton value={1} sx={{ py: 1.25, textTransform: 'none' }}>{sideName(1)}</ToggleButton>
          </ToggleButtonGroup>
          <ToggleButtonGroup exclusive fullWidth color="primary" value={form.tossDecision} onChange={(_, d) => d && change({ tossDecision: d })} aria-label="Toss decision">
            <ToggleButton value="BAT" sx={{ py: 1.25 }}>Chose to bat</ToggleButton>
            <ToggleButton value="BOWL" sx={{ py: 1.25 }}>Chose to bowl</ToggleButton>
          </ToggleButtonGroup>
          <CoinFlip />
        </Stack>
      </Group>
      <Button color="inherit" onClick={() => setMore(!more)} aria-expanded={more} endIcon={<ChevronDown size={18} style={{ transform: more ? 'rotate(180deg)' : undefined, transition: 'transform .2s' }} />}>
        Playing conditions
      </Button>
      <Collapse in={more}>
        <Card sx={{ p: { xs: 2, sm: 2.5 }, mt: 1 }}>
          <Box sx={halves}>
            {number('wideRuns', 'Runs for a wide', 1, 5)}
            {number('noBallRuns', 'Runs for a no-ball', 1, 5)}
          </Box>
          <Stack sx={{ mt: 1.5 }}>
            {toggle('freeHitEnabled', 'Free hit after a no-ball')}
            {toggle('superOverEnabled', 'Super over if the scores are level')}
            {toggle('lastManStands', 'Last batter can bat alone')}
          </Stack>
        </Card>
      </Collapse>
      <Stack direction="row" sx={{ gap: 1.5, mt: 3, alignItems: 'center', flexWrap: 'wrap', justifyContent: 'flex-end' }}>
        {problem && <Typography color="text.secondary" sx={{ flex: '1 1 200px' }} role="status">{problem}</Typography>}
        <Button variant="contained" size="large" onClick={start} disabled={!!problem} loading={save.isPending}>
          {editing ? 'Save and score' : 'Start scoring'}
        </Button>
      </Stack>
    </>
  )
}

const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <Card sx={{ p: { xs: 2, sm: 2.5 }, mb: 2 }}>
    <Typography variant="h3" component="h2" sx={{ mb: 2 }}>{title}</Typography>
    {children}
  </Card>
)
const halves = { display: 'grid', gap: 2, gridTemplateColumns: { xs: 'minmax(0, 1fr)', sm: 'repeat(2, minmax(0, 1fr))' } }

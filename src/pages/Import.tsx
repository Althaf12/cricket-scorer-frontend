import { Alert, Box, Button, Card, Checkbox, ListItemButton, ListItemText, Stack, Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { CircleAlert, CircleCheck, LogIn, Upload } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { signIn } from '../auth/auth'
import { useSession } from '../auth/SessionContext'
import { Empty, Loaded, Page, problemText, Section, useFeedback } from '../components/ui'
import { discardGuestData, guestSummary, importGuestData, type ImportResult } from '../data/guestImport'
import { localRepository } from '../data/localRepository'
import { useRefreshAll } from '../data/queries'
import type { MatchView } from '../types/match'
import { matchLine, plural, situation } from '../utils/text'

export default function Import() {
  const { user } = useSession()
  const found = useQuery({
    queryKey: ['guest-data'],
    queryFn: async () => ({ summary: await guestSummary(), matches: await localRepository.matches.list() }),
    enabled: !!user,
  })
  const [results, setResults] = useState<ImportResult[] | null>(null)
  if (!user) {
    return (
      <Page title="Import">
        <Empty icon={LogIn} title="Sign in first" text="Then you can move the matches on this device into your account." action={<Button variant="contained" onClick={signIn}>Sign in</Button>} />
      </Page>
    )
  }
  return (
    <Page title="Import from this device" back="/">
      {results ? <Results results={results} /> : (
        <Loaded query={found}>
          {({ summary, matches }) => summary.total ? <Choose summary={summary} matches={matches} onDone={setResults} />
            : <Empty icon={CircleCheck} title="Nothing to import" text="Everything on this device is already in your account." action={<Button component={Link} to="/" variant="contained">Go home</Button>} />}
        </Loaded>
      )}
    </Page>
  )
}

function Choose({ summary, matches, onDone }: { summary: Awaited<ReturnType<typeof guestSummary>>; matches: MatchView[]; onDone: (r: ImportResult[]) => void }) {
  const refresh = useRefreshAll()
  const { confirm, notify } = useFeedback()
  const [left, setLeft] = useState<string[]>([])
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<string | null>(null)
  const chosen = matches.filter((m) => !left.includes(m.match.id)).map((m) => m.match.id)
  const run = async () => {
    setBusy(true)
    setProblem(null)
    try {
      const results = await importGuestData(chosen)
      onDone(results)
      void refresh()
    } catch (e) {
      setProblem(problemText(e))
      setBusy(false)
    }
  }
  const discard = async () => {
    const agreed = await confirm({ title: 'Delete it from this device?', text: 'Matches, teams and players scored as a guest are removed for good, without importing them.', action: 'Delete', danger: true })
    if (!agreed) return
    await discardGuestData()
    notify('Removed from this device')
    void refresh()
  }
  return (
    <>
      <Typography sx={{ mb: 3 }}>
        These were made on this device before you signed in. {plural(summary.players, 'player')}, {plural(summary.teams, 'team')} and {plural(summary.tournaments, 'tournament')} come along.
        Where your account already has the same name, the two are joined.
      </Typography>
      {matches.length > 0 && (
        <Section title="Matches">
          <Card>
            {matches.map((v) => {
              const id = v.match.id
              const on = !left.includes(id)
              return (
                <ListItemButton key={id} role="checkbox" aria-checked={on} onClick={() => setLeft(on ? [...left, id] : left.filter((x) => x !== id))} sx={{ borderRadius: 0 }}>
                  <Checkbox edge="start" checked={on} tabIndex={-1} aria-hidden />
                  <ListItemText primary={`${v.teams[0].name} v ${v.teams[1].name}`} secondary={`${situation(v)} · ${matchLine(v.match)}`} slotProps={{ primary: { sx: { fontWeight: 700 } } }} />
                </ListItemButton>
              )
            })}
          </Card>
        </Section>
      )}
      {problem && <Alert severity="error" sx={{ mb: 2 }}>{problem}</Alert>}
      <Stack direction="row" sx={{ gap: 1.5, flexWrap: 'wrap' }}>
        <Button variant="contained" size="large" startIcon={<Upload size={19} />} onClick={run} loading={busy}>Import to my account</Button>
        <Button color="error" onClick={discard} disabled={busy}>Delete from this device</Button>
      </Stack>
    </>
  )
}

function Results({ results }: { results: ImportResult[] }) {
  const count = (type: ImportResult['type']) => results.filter((r) => r.type === type && r.outcome !== 'FAILED').length
  const failed = results.filter((r) => r.outcome === 'FAILED')
  return (
    <Card sx={{ p: 3 }}>
      <Stack direction="row" sx={{ gap: 1.5, alignItems: 'center', mb: 1.5 }}>
        <Box sx={{ color: failed.length ? 'warning.main' : 'success.main' }}>{failed.length ? <CircleAlert size={30} /> : <CircleCheck size={30} />}</Box>
        <Typography variant="h2">{failed.length ? 'Some things were not imported' : 'All in your account'}</Typography>
      </Stack>
      <Typography>
        {plural(count('MATCH'), 'match', 'matches')}, {plural(count('TEAM'), 'team')}, {plural(count('PLAYER'), 'player')} and {plural(count('TOURNAMENT'), 'tournament')} are ready to use.
      </Typography>
      {failed.length > 0 && (
        <Alert severity="warning" sx={{ mt: 2 }}>
          These stay on this device, so you can try again:
          {failed.map((r) => <div key={r.id}>{r.type.toLowerCase()}: {r.message}</div>)}
        </Alert>
      )}
      <Button component={Link} to="/matches" variant="contained" sx={{ mt: 2.5 }}>See my matches</Button>
    </Card>
  )
}

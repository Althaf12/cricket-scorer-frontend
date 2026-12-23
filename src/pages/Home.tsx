import { Alert, Box, Button, Card, Stack, Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { Play, Plus, Zap } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useSession } from '../auth/SessionContext'
import { LiveBoard } from '../components/LiveBoard'
import { Board, CardGrid, MatchCard } from '../components/match'
import { Loaded, Section, useTitle } from '../components/ui'
import { guestSummary } from '../data/guestImport'
import { useMatches, useMatch, useUnsentMatches } from '../data/queries'
import type { MatchView } from '../types/match'

export default function Home() {
  useTitle('Home')
  const { user } = useSession()
  const matches = useMatches()
  const unsent = useUnsentMatches()
  const guest = useQuery({ queryKey: ['guest-summary'], queryFn: guestSummary, enabled: !!user })
  return (
    <Box sx={{ maxWidth: 1180, mx: 'auto', px: { xs: 1.5, sm: 3 }, py: { xs: 1.5, md: 4 } }}>
      <Typography component="h1" sx={{ position: 'absolute', clipPath: 'inset(50%)' }}>Cricket Scorer</Typography>
      {unsent.data?.map((v) => (
        <Alert key={v.match.id} severity="warning" sx={{ mb: 1.5 }} action={<Button component={Link} to={`/matches/${v.match.id}/score`} color="inherit" size="small">Open</Button>}>
          {v.teams[0].name} v {v.teams[1].name} has scoring that is not saved to your account yet. Open it to send it.
        </Alert>
      ))}
      {!!guest.data?.total && (
        <Alert severity="info" sx={{ mb: 1.5 }} action={<Button component={Link} to="/import" color="inherit" size="small">Review</Button>}>
          This device holds matches or teams from before you signed in.
        </Alert>
      )}
      <Loaded query={matches} height={220}>{(list) => <Content list={list} />}</Loaded>
      {!user && (
        <Card sx={{ mt: 4, px: 2.5, py: 2, maxWidth: 560 }}>
          <Typography variant="body2" color="text.secondary">
            Scoring as a guest, so matches stay on this device. Sign in to keep them safe, use them on other devices and share live scores.
          </Typography>
        </Card>
      )}
    </Box>
  )
}

function Content({ list }: { list: MatchView[] }) {
  const live = list.filter((v) => v.match.status === 'ONGOING' || v.match.status === 'PAUSED')
  const planned = list.filter((v) => v.match.status === 'PLANNED').sort((a, b) => (a.match.matchDate ?? '9').localeCompare(b.match.matchDate ?? '9'))
  const finished = list.filter((v) => !live.includes(v) && !planned.includes(v))
  const grid = (views: MatchView[]) => <CardGrid>{views.map((v) => <MatchCard key={v.match.id} view={v} />)}</CardGrid>
  return (
    <>
      {live[0] ? <LiveHero summary={live[0]} /> : <Welcome />}
      {live.length > 1 && <Section title="Also in play">{grid(live.slice(1))}</Section>}
      {planned.length > 0 && <Section title="Coming up">{grid(planned.slice(0, 4))}</Section>}
      {finished.length > 0 && (
        <Section title="Results" action={<Button component={Link} to="/matches" size="small">All matches</Button>}>{grid(finished.slice(0, 6))}</Section>
      )}
    </>
  )
}

/** Lists leave out the balls, so the match in play is loaded in full. */
function LiveHero({ summary }: { summary: MatchView }) {
  const match = useMatch(summary.match.id)
  return (
    <Box sx={{ mb: 4 }}>
      <Loaded query={match} rows={1} height={300}>{(view) => <LiveBoard view={view} />}</Loaded>
      <Stack direction="row" sx={{ gap: 1.5, mt: 1.5, flexWrap: 'wrap', '& > *': { flex: { xs: '1 0 auto', md: 'none' } } }}>
        <Button component={Link} to={`/matches/${summary.match.id}/score`} variant="contained" size="large" startIcon={<Play size={19} />}>Continue scoring</Button>
        <Button component={Link} to={`/matches/${summary.match.id}`} variant="outlined" size="large">Scorecard</Button>
        <Button component={Link} to="/matches/new" variant="outlined" size="large" startIcon={<Plus size={19} />}>New match</Button>
        <Button component={Link} to="/matches/quick" variant="outlined" size="large" startIcon={<Zap size={19} />}>Quick match</Button>
      </Stack>
    </Box>
  )
}

function Welcome() {
  return (
    <Box sx={{ mb: 4 }}>
      <Board>
        <Box sx={{ px: { xs: 2.5, sm: 5, md: 7 }, py: { xs: 5, sm: 7, md: 9 } }}>
          <Typography variant="h1" component="h2" sx={{ fontSize: { xs: 40, sm: 56, lg: 64 }, lineHeight: 1, letterSpacing: '-0.035em', maxWidth: 560, textWrap: 'balance' }}>Every ball counts. Keep count.</Typography>
          <Typography sx={{ mt: 2.5, mb: 3.5, maxWidth: 440, color: 'board.dim', fontSize: '1.08rem' }}>
            Score your match ball by ball, with or without signal. The scorecard, charts and player figures take care of themselves.
          </Typography>
          <Stack direction="row" sx={{ gap: 1.5, flexWrap: 'wrap' }}>
            <Button component={Link} to="/matches/new" variant="contained" size="large" startIcon={<Plus size={20} />} sx={{ bgcolor: 'board.green', color: '#04210f', '&:hover': { bgcolor: '#65e79f' } }}>Start a match</Button>
            <Button component={Link} to="/matches/quick" size="large" startIcon={<Zap size={20} />} sx={{ color: 'board.text', border: '1px solid', borderColor: 'rgba(200, 215, 245, 0.28)', '&:hover': { bgcolor: 'rgba(200, 215, 245, 0.1)' } }}>Quick match</Button>
          </Stack>
        </Box>
      </Board>
    </Box>
  )
}

import { Alert, Box, Button, Stack, Typography } from '@mui/material'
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
        <Typography variant="body2" color="text.secondary" sx={{ mt: 4, pt: 3, borderTop: 1, borderColor: 'divider' }}>
          Scoring as a guest, so matches stay on this device. Sign in to keep them safe, use them on other devices and share live scores.
        </Typography>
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
      <Stack direction="row" sx={{ gap: 1.5, mt: 1.5, flexWrap: 'wrap' }}>
        <Button component={Link} to={`/matches/${summary.match.id}/score`} variant="contained" size="large" startIcon={<Play size={19} />} sx={{ flex: { xs: 1, sm: 'none' } }}>Continue scoring</Button>
        <Button component={Link} to={`/matches/${summary.match.id}`} variant="outlined" size="large">Scorecard</Button>
        <Button component={Link} to="/matches/new" size="large" startIcon={<Plus size={19} />}>New match</Button>
        <Button component={Link} to="/matches/quick" size="large" startIcon={<Zap size={19} />}>Quick match</Button>
      </Stack>
    </Box>
  )
}

function Welcome() {
  return (
    <Box sx={{ mb: 4 }}>
      <Board>
        <Box sx={{ position: 'relative', px: { xs: 2.5, sm: 5 }, pt: { xs: 6, sm: 8 }, pb: { xs: 15, sm: 17 } }}>
          <Typography variant="score" component="h2" sx={{ fontSize: { xs: 56, sm: 88 }, lineHeight: 0.9, maxWidth: 640, textWrap: 'balance' }}>Every ball counts. Keep count.</Typography>
          <Typography sx={{ mt: 2, mb: 3, maxWidth: 440, color: 'board.dim', fontSize: '1.08rem' }}>
            Score your match ball by ball, with or without signal. The scorecard, charts and player figures take care of themselves.
          </Typography>
          <Button component={Link} to="/matches/new" variant="contained" size="large" startIcon={<Plus size={20} />} sx={{ bgcolor: 'board.green', color: '#04210f', '&:hover': { bgcolor: '#65e79f' } }}>
            Start a match
          </Button>
          <Button component={Link} to="/matches/quick" size="large" startIcon={<Zap size={20} />} sx={{ ml: 1.5, color: 'board.green' }}>
            Quick match
          </Button>
          <Pitch />
        </Box>
      </Board>
    </Box>
  )
}

/** The square under lights: mown stripes, creases and stumps. */
const Pitch = () => (
  <Box component="svg" viewBox="0 0 800 110" preserveAspectRatio="xMidYMax slice" aria-hidden sx={{ position: 'absolute', insetInline: 0, bottom: 0, width: '100%', height: { xs: 100, sm: 120 } }}>
    {Array.from({ length: 12 }, (_, i) => (
      <path key={i} d={`M${330 + i * 12} 0 L${342 + i * 12} 0 L${i * 200 - 700} 110 L${i * 200 - 900} 110 Z`} fill={i % 2 ? '#14663a' : '#1a7a46'} opacity={0.85} />
    ))}
    <path d="M376 0 H424 L520 110 H280 Z" fill="#c9ae7c" />
    <path d="M318 66 H482 M338 92 H462" stroke="#fff" strokeWidth={2.5} opacity={0.9} />
    <g stroke="#ffe7b0" strokeWidth={4} strokeLinecap="round"><path d="M388 90 V44 M400 90 V44 M412 90 V44" /><path d="M386 42 H399 M401 42 H414" strokeWidth={3} /></g>
  </Box>
)

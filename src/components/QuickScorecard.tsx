import { Box, Card, Stack, Typography } from '@mui/material'
import { extrasOf, oversText, partnershipsOf, runRate } from '../engine/analytics'
import { engineFor } from '../engine/operations'
import type { InningsView, MatchView } from '../types/match'
import { scoreText } from './match'

const figures = { fontVariantNumeric: 'tabular-nums' }
const ORDINALS = ['1st', '2nd', '3rd']
const ordinal = (n: number) => ORDINALS[n - 1] ?? `${n}th`

/** A quick match keeps team scores only: the total, extras, wickets and stands, without any names. */
export function QuickScorecard({ view, innings }: { view: MatchView; innings: InningsView }) {
  const engine = engineFor(view, innings)
  const perOver = view.match.ballsPerOver
  const batting = view.teams.find((t) => t.id === innings.battingTeamId)!
  const extras = extrasOf(view, innings)
  const parts = ([['b', extras.byes], ['lb', extras.legByes], ['w', extras.wides], ['nb', extras.noBalls], ['pen', extras.penalties]] as const)
    .filter(([, n]) => n).map(([k, n]) => `${k} ${n}`).join(', ')
  const boundaries = (runs: number) => innings.deliveries.filter((d) => d.boundary && d.batterRuns === runs).length
  const rows: [string, string | number][] = [
    ['Overs', oversText(innings.legalBalls, perOver)],
    ['Run rate', runRate(innings.totalRuns, innings.legalBalls, perOver)],
    ['Fours', boundaries(4)],
    ['Sixes', boundaries(6)],
    ['Extras', parts ? `${extras.total} (${parts})` : extras.total],
  ]
  const pairs = partnershipsOf(innings)
  const longest = Math.max(1, ...pairs.map((p) => p.runs))
  return (
    <Stack sx={{ gap: 2.5 }}>
      <Card sx={{ p: 2 }}>
        <Stack direction="row" sx={{ justifyContent: 'space-between', alignItems: 'baseline', gap: 2, mb: 1 }}>
          <Typography variant="h3" sx={{ overflowWrap: 'anywhere' }}>{batting.name}</Typography>
          <Typography sx={{ ...figures, fontWeight: 600, fontSize: 22, whiteSpace: 'nowrap' }}>{scoreText(innings)}</Typography>
        </Stack>
        {rows.map(([label, value]) => (
          <Stack key={label} direction="row" sx={{ justifyContent: 'space-between', gap: 2, py: 0.75, borderTop: 1, borderColor: 'divider' }}>
            <Typography color="text.secondary">{label}</Typography>
            <Typography sx={figures}>{value}</Typography>
          </Stack>
        ))}
      </Card>
      <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { md: '1fr 1fr' } }}>
        {engine.fallOfWickets.length > 0 && (
          <Card sx={{ p: 2 }}>
            <Typography variant="h3" sx={{ mb: 1 }}>Fall of wickets</Typography>
            {engine.fallOfWickets.map((w) => (
              <Stack key={w.wicket} direction="row" sx={{ gap: 1.5, py: 0.6 }}>
                <Typography sx={{ ...figures, fontWeight: 600, flex: 1 }}>{w.runs}/{w.wicket}</Typography>
                <Typography color="text.secondary">{oversText(w.legalBalls, perOver)} ov</Typography>
              </Stack>
            ))}
          </Card>
        )}
        {pairs.length > 0 && (
          <Card sx={{ p: 2 }}>
            <Typography variant="h3" sx={{ mb: 1 }}>Partnerships</Typography>
            {pairs.map((p, n) => (
              <Box key={n} sx={{ py: 0.75 }}>
                <Stack direction="row" sx={{ justifyContent: 'space-between', gap: 1 }}>
                  <Typography variant="body2">{ordinal(n + 1)} wicket</Typography>
                  <Typography variant="body2" sx={{ ...figures, fontWeight: 600, whiteSpace: 'nowrap' }}>{p.runs}{p.unbroken && '*'} ({p.balls})</Typography>
                </Stack>
                <Box sx={{ height: 6, mt: 0.5, borderRadius: 9, width: `${Math.max(1, (p.runs / longest) * 100)}%`, bgcolor: 'text.secondary', opacity: 0.5 }} />
              </Box>
            ))}
          </Card>
        )}
      </Box>
    </Stack>
  )
}

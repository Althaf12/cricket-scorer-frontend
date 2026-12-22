import { Box, Card, Chip, Stack, Tab, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Tabs, Typography } from '@mui/material'
import { CalendarClock } from 'lucide-react'
import { useState } from 'react'
import { extrasOf, oversOf, oversText, partnershipsOf, playerOfTheMatch, runRate } from '../engine/analytics'
import { engineFor } from '../engine/operations'
import type { InningsView, MatchView } from '../types/match'
import { dateText, describeBall, howOut, matchLine, namesIn, plural, shortTeam, tossText } from '../utils/text'
import { OversChart, TotalsChart } from './charts'
import { QuickScorecard } from './QuickScorecard'
import { BallChip, Crest, scoreText } from './match'
import { Empty } from './ui'

/** Everything about a match below its scoreboard. Shared by the owner's page and the public live page. */
export function MatchCentre({ view }: { view: MatchView }) {
  const [tab, setTab] = useState('scorecard')
  const started = view.innings.some((i) => i.deliveries.length > 0)
  const current = started ? tab : 'info'
  return (
    <>
      <Tabs value={current} onChange={(_, t) => setTab(t)} variant="scrollable" scrollButtons={false} sx={{ mb: 2.5, borderBottom: 1, borderColor: 'divider', '& .MuiTab-root': { px: { xs: 1.4, sm: 2 }, minWidth: 0 } }} className="no-print">
        {started && <Tab value="scorecard" label="Scorecard" />}
        {started && <Tab value="commentary" label="Ball by ball" />}
        {started && <Tab value="charts" label="Charts" />}
        <Tab value="info" label="Info" />
      </Tabs>
      {current === 'scorecard' && <PerInnings view={view}>{(i) => <Scorecard view={view} innings={i} />}</PerInnings>}
      {current === 'commentary' && <PerInnings view={view}>{(i) => <Commentary view={view} innings={i} />}</PerInnings>}
      {current === 'charts' && <Charts view={view} />}
      {current === 'info' && <Info view={view} />}
    </>
  )
}

function inningsName(view: MatchView, i: InningsView): string {
  const team = view.teams.find((t) => t.id === i.battingTeamId)!
  const again = i.superOver ? view.innings.filter((x) => x.superOver && x.battingTeamId === team.id && x.inningsNumber < i.inningsNumber).length : 0
  return `${shortTeam(team)}${i.superOver ? ` super over${again ? ` ${again + 1}` : ''}` : ''}`
}

/** Starts on the latest innings, and stays on the one chosen. */
function PerInnings({ view, children }: { view: MatchView; children: (innings: InningsView) => React.ReactNode }) {
  const [chosen, setChosen] = useState<string | null>(null)
  const innings = view.innings.find((i) => i.id === chosen) ?? view.innings.findLast((i) => i.deliveries.length > 0)!
  return (
    <>
      {view.innings.length > 1 && (
        <Stack direction="row" role="group" aria-label="Innings" className="no-print" sx={{ mb: 2, gap: 1, flexWrap: 'wrap' }}>
          {view.innings.map((i) => {
            const on = i === innings
            return (
              <Chip
                key={i.id} clickable onClick={() => setChosen(i.id)} aria-pressed={on} color={on ? 'primary' : 'default'} variant={on ? 'filled' : 'outlined'}
                label={`${inningsName(view, i)} ${scoreText(i)}`} sx={{ height: 40, borderRadius: 99, px: 0.5, fontWeight: 500, fontSize: 14 }}
              />
            )
          })}
        </Stack>
      )}
      {children(innings)}
    </>
  )
}

const number = { fontVariantNumeric: 'tabular-nums', px: { xs: 0.75, sm: 1.5 } }
const Head = ({ first, rest }: { first: string; rest: [string, string][] }) => (
  <TableHead>
    <TableRow>
      <TableCell sx={{ fontWeight: 600 }}>{first}</TableCell>
      {rest.map(([short, full]) => <TableCell key={short} align="right" sx={{ ...number, color: 'text.secondary' }}><abbr title={full} style={{ textDecoration: 'none' }}>{short}</abbr></TableCell>)}
    </TableRow>
  </TableHead>
)

export function Scorecard({ view, innings }: { view: MatchView; innings: InningsView }) {
  if (view.match.quick) return <QuickScorecard view={view} innings={innings} />
  const engine = engineFor(view, innings)
  const name = namesIn(view)
  const perOver = view.match.ballsPerOver
  const batting = view.teams.find((t) => t.id === innings.battingTeamId)!
  const extras = extrasOf(view, innings)
  const yetToBat = batting.players.filter((p) => !p.substitute && !engine.batting.has(p.playerId))
  const pairs = partnershipsOf(innings)
  const longest = Math.max(1, ...pairs.map((p) => p.runs))
  const extraParts = [['b', extras.byes], ['lb', extras.legByes], ['w', extras.wides], ['nb', extras.noBalls], ['pen', extras.penalties]]
    .filter(([, n]) => n).map(([k, n]) => `${k} ${n}`).join(', ')
  return (
    <Stack sx={{ gap: 2.5 }}>
      <Card>
        <TableContainer>
          <Table size="small">
            <Head first={`${batting.name} batting`} rest={[['R', 'Runs'], ['B', 'Balls'], ['4s', 'Fours'], ['6s', 'Sixes'], ['SR', 'Strike rate']]} />
            <TableBody>
              {[...engine.batting.values()].map((c) => {
                const player = batting.players.find((p) => p.playerId === c.playerId)
                const atCrease = !c.out && !c.dismissalType
                return (
                  <TableRow key={c.playerId}>
                    <TableCell>
                      <Typography sx={{ fontWeight: 500 }}>
                        {name(c.playerId)}{player?.captain && ' (c)'}{player?.keeper && ' †'}
                      </Typography>
                      <Typography variant="body2" sx={{ color: atCrease ? 'text.primary' : 'text.secondary' }}>{howOut(c, name)}</Typography>
                    </TableCell>
                    <TableCell align="right" sx={{ ...number, fontWeight: 600, fontSize: 16 }}>{c.runs}</TableCell>
                    <TableCell align="right" sx={number}>{c.balls}</TableCell>
                    <TableCell align="right" sx={number}>{c.fours}</TableCell>
                    <TableCell align="right" sx={number}>{c.sixes}</TableCell>
                    <TableCell align="right" sx={number}>{c.balls ? ((c.runs * 100) / c.balls).toFixed(1) : '–'}</TableCell>
                  </TableRow>
                )
              })}
              <TableRow>
                <TableCell>Extras {extraParts && <Typography component="span" variant="body2" color="text.secondary">({extraParts})</Typography>}</TableCell>
                <TableCell align="right" sx={{ ...number, fontWeight: 600 }}>{extras.total}</TableCell>
                <TableCell colSpan={4} />
              </TableRow>
              <TableRow sx={{ '& td': { borderBottom: 0 } }}>
                <TableCell sx={{ fontWeight: 600 }}>
                  Total <Typography component="span" variant="body2" color="text.secondary">({oversText(innings.legalBalls, perOver)} ov, {runRate(innings.totalRuns, innings.legalBalls, perOver)} an over)</Typography>
                </TableCell>
                <TableCell align="right" colSpan={5} sx={{ ...number, fontWeight: 600, fontSize: 18 }}>{scoreText(innings)}</TableCell>
              </TableRow>
            </TableBody>
          </Table>
        </TableContainer>
        {yetToBat.length > 0 && (
          <Typography variant="body2" color="text.secondary" sx={{ p: 2, borderTop: 1, borderColor: 'divider' }}>
            {innings.status === 'COMPLETED' ? 'Did not bat' : 'Yet to bat'}: {yetToBat.map((p) => p.name).join(', ')}
          </Typography>
        )}
      </Card>

      <Card>
        <TableContainer>
          <Table size="small">
            <Head
              first={`${view.teams.find((t) => t.id === innings.bowlingTeamId)!.name} bowling`}
              rest={[['O', 'Overs'], ['M', 'Maidens'], ['R', 'Runs'], ['W', 'Wickets'], ['Dots', 'Dot balls'], ['Econ', 'Economy']]}
            />
            <TableBody>
              {[...engine.bowling.values()].map((c) => (
                <TableRow key={c.playerId} sx={{ '&:last-child td': { borderBottom: 0 } }}>
                  <TableCell sx={{ fontWeight: 500 }}>{name(c.playerId)}</TableCell>
                  <TableCell align="right" sx={number}>{oversText(c.legalBalls, perOver)}</TableCell>
                  <TableCell align="right" sx={number}>{c.maidens}</TableCell>
                  <TableCell align="right" sx={number}>{c.runs}</TableCell>
                  <TableCell align="right" sx={{ ...number, fontWeight: 600, fontSize: 16 }}>{c.wickets}</TableCell>
                  <TableCell align="right" sx={number}>{c.dots}</TableCell>
                  <TableCell align="right" sx={number}>{runRate(c.runs, c.legalBalls, perOver)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>

      <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { md: '1fr 1fr' } }}>
        {engine.fallOfWickets.length > 0 && (
          <Card sx={{ p: 2 }}>
            <Typography variant="h3" sx={{ mb: 1 }}>Fall of wickets</Typography>
            {engine.fallOfWickets.map((w) => (
              <Stack key={w.wicket} direction="row" sx={{ gap: 1.5, py: 0.6 }}>
                <Typography sx={{ fontWeight: 600, width: 62, fontVariantNumeric: 'tabular-nums' }}>{w.runs}/{w.wicket}</Typography>
                <Typography sx={{ flex: 1 }}>{name(w.playerId)}</Typography>
                <Typography color="text.secondary">{oversText(w.legalBalls, perOver)} ov</Typography>
              </Stack>
            ))}
          </Card>
        )}
        <Card sx={{ p: 2 }}>
          <Typography variant="h3" sx={{ mb: 1 }}>Partnerships</Typography>
          {pairs.map((p, n) => (
            <Box key={n} sx={{ py: 0.75 }}>
              <Stack direction="row" sx={{ justifyContent: 'space-between', gap: 1 }}>
                <Typography variant="body2" sx={{ overflowWrap: 'anywhere' }}>{name(p.batters[0])} {p.contributions[0]}{p.batters[1] ? `, ${name(p.batters[1])} ${p.contributions[1]}` : ', batting alone'}</Typography>
                <Typography variant="body2" sx={{ fontWeight: 600, whiteSpace: 'nowrap' }}>{p.runs}{p.unbroken && '*'} ({p.balls})</Typography>
              </Stack>
              <Box sx={{ height: 6, mt: 0.5, borderRadius: 9, width: `${Math.max(1, (p.runs / longest) * 100)}%`, bgcolor: 'text.secondary', opacity: 0.5 }} />
            </Box>
          ))}
        </Card>
      </Box>
    </Stack>
  )
}

function Commentary({ view, innings }: { view: MatchView; innings: InningsView }) {
  const name = namesIn(view)
  const overs = oversOf(innings).toReversed()
  return (
    <Stack sx={{ gap: 2 }}>
      {overs.map((o) => (
        <Card key={o.number}>
          <Stack direction="row" sx={{ justifyContent: 'space-between', px: 2, py: 1.25, bgcolor: 'action.hover' }}>
            <Typography sx={{ fontWeight: 600 }}>Over {o.number + 1} <Typography component="span" color="text.secondary">{name(o.bowlerId)}, {plural(o.runs, 'run')}</Typography></Typography>
            <Typography sx={{ fontWeight: 600 }}>{o.total}/{o.totalWickets}</Typography>
          </Stack>
          {o.balls.toReversed().map((d) => (
            <Stack key={d.eventId} direction="row" sx={{ gap: 1.5, px: 2, py: 1.1, alignItems: 'center', borderTop: 1, borderColor: 'divider' }}>
              <BallChip ball={d} />
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="body2" sx={{ fontWeight: d.wicket || d.boundary ? 800 : 500 }}>{describeBall(d, name, view.match.noBallRuns)}</Typography>
                {d.commentary && <Typography variant="body2" color="text.secondary" sx={{ overflowWrap: 'anywhere' }}>{d.commentary}</Typography>}
              </Box>
              {d.freeHit && <Chip size="small" label="Free hit" color="secondary" variant="outlined" sx={{ ml: 'auto' }} />}
            </Stack>
          ))}
        </Card>
      ))}
    </Stack>
  )
}

function Charts({ view }: { view: MatchView }) {
  const main = view.innings.filter((i) => !i.superOver && i.deliveries.length > 0)
  const overs = main.map(oversOf)
  const rows = Math.max(...overs.map((o) => o.length))
  return (
    <Stack sx={{ gap: 2.5 }}>
      <Card sx={{ p: 2 }}><TotalsChart view={view} /></Card>
      <Card sx={{ p: 2 }}><OversChart view={view} /></Card>
      <Card>
        <TableContainer>
          <Table size="small" aria-label="Over by over">
            <TableHead>
              <TableRow>
                <TableCell sx={{ fontWeight: 600 }}>Over</TableCell>
                {main.map((i) => <TableCell key={i.id} align="right" sx={{ fontWeight: 600 }}>{inningsName(view, i)}</TableCell>)}
              </TableRow>
            </TableHead>
            <TableBody>
              {Array.from({ length: rows }, (_, n) => (
                <TableRow key={n} sx={{ '&:last-child td': { borderBottom: 0 } }}>
                  <TableCell>{n + 1}</TableCell>
                  {overs.map((list, k) => {
                    const o = list[n]
                    return (
                      <TableCell key={k} align="right" sx={number}>
                        {o ? <>{plural(o.runs, 'run')}{o.wickets > 0 && `, ${o.wickets}w`} <Box component="span" sx={{ color: 'text.secondary', ml: 1 }}>{o.total}/{o.totalWickets}</Box></> : '–'}
                      </TableCell>
                    )
                  })}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Card>
    </Stack>
  )
}

function Info({ view }: { view: MatchView }) {
  const { match, teams } = view
  const best = playerOfTheMatch(view)
  const facts: [string, string | null | false][] = [
    ['Player of the match', !match.quick && best && namesIn(view)(best)],
    ['Scoring', match.quick && 'Quick match: team scores only'],
    ['Match', matchLine(match)],
    ['Date', dateText(match.matchDate)],
    ['Venue', match.venue],
    ['Toss', tossText(view)],
    ['Format', `${plural(match.oversPerInnings, 'over')} each, ${match.playersPerTeam} a side`],
    ['Bowling limit', !!match.maxOversPerBowler && plural(match.maxOversPerBowler, 'over')],
    ['Free hits', match.freeHitEnabled ? 'Yes' : 'No'],
    ['Last batter', match.lastManStands && 'Bats alone'],
    ['If tied', match.superOverEnabled ? 'Super over' : 'Match is tied'],
  ]
  const picked = teams.some((t) => t.players.length)
  return (
    <Stack sx={{ gap: 2.5 }}>
      <Card component="dl" sx={{ m: 0, p: 2, display: 'grid', gridTemplateColumns: 'auto 1fr', gap: 1.25, columnGap: 3 }}>
        {facts.filter(([, v]) => v).map(([k, v]) => (
          <Box key={k} sx={{ display: 'contents' }}>
            <Typography component="dt" color="text.secondary">{k}</Typography>
            <Typography component="dd" sx={{ m: 0, fontWeight: 600, overflowWrap: 'anywhere' }}>{v}</Typography>
          </Box>
        ))}
      </Card>
      {picked ? (
        <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { sm: '1fr 1fr' } }}>
          {teams.map((t) => (
            <Card key={t.id} sx={{ p: 2 }}>
              <Stack direction="row" sx={{ alignItems: 'center', gap: 1.25, mb: 1 }}><Crest team={t} size={30} /><Typography variant="h3">{t.name}</Typography></Stack>
              {t.players.map((p) => (
                <Typography key={p.playerId} sx={{ py: 0.4, color: p.substitute ? 'text.secondary' : undefined }}>
                  {p.name}{p.captain && ' (c)'}{p.keeper && ' †'}{p.substitute && ' (substitute)'}
                </Typography>
              ))}
            </Card>
          ))}
        </Box>
      ) : <Empty icon={CalendarClock} title="Sides not picked yet" text="The players appear here once both sides are named." />}
    </Stack>
  )
}

import { Box, Button, Card, Checkbox, ListItemButton, ListItemText, Stack, Table, TableBody, TableCell, TableContainer, TableHead, TableRow, Typography } from '@mui/material'
import { Plus, Trophy, Users } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { CardGrid, Crest, MatchCard, SideScore } from '../components/match'
import { TournamentForm } from '../components/rosterForms'
import { EditActions, Empty, LinkCard, Loaded, Page, problemText, Section, Sheet, useFeedback } from '../components/ui'
import { useChange, useMatches, useStandings, useTeams, useTournaments } from '../data/queries'
import type { MatchView, Stage } from '../types/match'
import type { Standing, Team, Tournament } from '../types/roster'
import { dateText, situation, STAGES } from '../utils/text'

export default function TournamentPage() {
  const { id } = useParams()
  const cups = useTournaments()
  const cup = cups.data?.find((t) => t.id === id)
  if (cup) return <Details cup={cup} />
  return (
    <Page title="Tournament" back="/tournaments">
      <Loaded query={cups}>{() => <Empty icon={Trophy} title="Tournament not found" text="It may have been deleted." />}</Loaded>
    </Page>
  )
}

function Details({ cup }: { cup: Tournament }) {
  const teams = useTeams()
  const matches = useMatches()
  const standings = useStandings(cup.id)
  const navigate = useNavigate()
  const { notify, confirm } = useFeedback()
  const [editing, setEditing] = useState(false)
  const [choosing, setChoosing] = useState(false)
  const remove = useChange((r, id: string) => r.tournaments.remove(id))
  const deleteCup = async () => {
    if (!(await confirm({ title: `Delete ${cup.name}?`, text: 'Its matches stay in your match list.', action: 'Delete tournament', danger: true }))) return
    try {
      await remove.mutateAsync(cup.id)
      navigate('/tournaments', { replace: true })
    } catch (e) {
      notify(problemText(e), 'error')
    }
  }
  const own = matches.data?.filter((m) => m.match.tournamentId === cup.id) ?? []
  const knockout = own.filter((m) => m.match.stage === 'QUARTER_FINAL' || m.match.stage === 'SEMI_FINAL' || m.match.stage === 'FINAL')
  const others = own.filter((m) => !knockout.includes(m)).sort((a, b) => (a.match.matchNumber ?? 999) - (b.match.matchNumber ?? 999))
  const winner = own.find((m) => m.match.stage === 'FINAL' && m.match.winnerTeamId)
  const champion = winner?.teams.find((t) => t.id === winner.match.winnerTeamId)
  const addMatch = <Button component={Link} to={`/matches/new?tournament=${cup.id}`} startIcon={<Plus size={19} />}>Add match</Button>
  const about = [cup.startDate && `${dateText(cup.startDate)}${cup.endDate ? ` to ${dateText(cup.endDate)}` : ''}`, cup.venue, cup.description].filter(Boolean).join(' · ')
    || (!cup.teamIds.length && !own.length && 'Add teams and matches to get going.')
  return (
    <Page title={cup.name} back="/tournaments" wide actions={<EditActions what="tournament" onEdit={() => setEditing(true)} onDelete={deleteCup} />}>
      {about && <Typography color="text.secondary" sx={{ mb: 3 }}>{about}</Typography>}
      {champion && (
        <Card sx={{ p: 2.5, mb: 4, display: 'flex', alignItems: 'center', gap: 2 }}>
          <Crest team={champion} size={56} />
          <Box sx={{ flex: 1, minWidth: 0 }}><Typography color="text.secondary">Champions</Typography><Typography variant="h1" component="p" sx={{ fontSize: { xs: '1.5rem', sm: '2.125rem' }, overflowWrap: 'anywhere' }}>{champion.name}</Typography></Box>
          <Box sx={{ color: 'secondary.main', flexShrink: 0 }}><Trophy size={44} strokeWidth={1.5} /></Box>
        </Card>
      )}
      {cup.format !== 'KNOCKOUT' && (
        <Section title="Points table" action={<Button startIcon={<Users size={18} />} onClick={() => setChoosing(true)}>Choose teams</Button>}>
          <Loaded query={standings} rows={1} height={180}>
            {(rows) => rows.length ? <Standings rows={rows} teams={teams.data ?? []} />
              : <Empty icon={Users} title="No teams entered" text="Choose who takes part to start the table." action={<Button variant="contained" onClick={() => setChoosing(true)}>Choose teams</Button>} />}
          </Loaded>
        </Section>
      )}
      {cup.format === 'KNOCKOUT' && !own.length && (
        <Button startIcon={<Users size={18} />} onClick={() => setChoosing(true)} sx={{ mb: 2 }}>Choose teams ({cup.teamIds.length})</Button>
      )}
      {knockout.length > 0 && <Section title="Knockout"><Bracket matches={knockout} /></Section>}
      <Section title="Matches" action={own.length > 0 && addMatch}>
        {others.length ? <CardGrid>{others.map((v) => <MatchCard key={v.match.id} view={v} />)}</CardGrid>
          : !own.length ? <Empty icon={Trophy} title="No matches yet" text="Add fixtures ahead of time, or set one up when you are ready to play." action={addMatch} />
            : <Typography color="text.secondary">Every match so far is in the knockout.</Typography>}
      </Section>
      <TournamentForm open={editing} onClose={() => setEditing(false)} item={cup} />
      {choosing && <ChooseTeams cup={cup} teams={teams.data ?? []} onClose={() => setChoosing(false)} />}
    </Page>
  )
}

function Standings({ rows, teams }: { rows: Standing[]; teams: Team[] }) {
  const head: [string, string][] = [['P', 'Played'], ['W', 'Won'], ['L', 'Lost'], ['T', 'Tied'], ['NR', 'No result'], ['NRR', 'Net run rate'], ['Pts', 'Points']]
  // Every column fits a phone without swiping: figures sit close together and long names wrap
  const cell = { px: { xs: 0.5, sm: 2 }, fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap', '&:last-child:not(:first-of-type)': { pr: { xs: 1.5, sm: 2 } } }
  const first = { pl: { xs: 1.5, sm: 2 }, pr: { xs: 0.5, sm: 2 } }
  return (
    <Card>
      <TableContainer>
        <Table>
          <TableHead>
            <TableRow>
              <TableCell sx={first}>Team</TableCell>
              {head.map(([short, full]) => <TableCell key={short} align="right" sx={cell}><abbr title={full} style={{ textDecoration: 'none' }}>{short}</abbr></TableCell>)}
            </TableRow>
          </TableHead>
          <TableBody>
            {rows.map((r, n) => {
              const team = teams.find((t) => t.id === r.teamId)
              return (
                <TableRow key={r.teamId} sx={{ '&:last-child td': { borderBottom: 0 } }}>
                  <TableCell sx={first}>
                    <Stack direction="row" sx={{ alignItems: 'center', gap: { xs: 0.75, sm: 1.25 } }}>
                      <Typography variant="score" color="text.secondary" sx={{ width: { xs: 12, sm: 16 }, flexShrink: 0, fontSize: 19 }}>{n + 1}</Typography>
                      {/* The narrowest phones need the room for the name */}
                      {team && <Box sx={{ flexShrink: 0, '@media (max-width: 385px)': { display: 'none' } }}><Crest team={team} size={26} /></Box>}
                      <Typography sx={{ fontWeight: 500, fontSize: { xs: 15, sm: 16 }, lineHeight: 1.3, overflowWrap: 'anywhere' }}>{r.teamName}</Typography>
                    </Stack>
                  </TableCell>
                  {[r.played, r.won, r.lost, r.tied, r.noResult].map((v, i) => <TableCell key={i} align="right" sx={cell}>{v}</TableCell>)}
                  <TableCell align="right" sx={cell}>{r.netRunRate > 0 && '+'}{r.netRunRate.toFixed(3)}</TableCell>
                  <TableCell align="right" sx={{ ...cell, fontWeight: 600, fontSize: 17 }}>{r.points}</TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </TableContainer>
    </Card>
  )
}

function Bracket({ matches }: { matches: MatchView[] }) {
  const rounds = (['QUARTER_FINAL', 'SEMI_FINAL', 'FINAL'] as Stage[]).map((stage) => ({ stage, list: matches.filter((m) => m.match.stage === stage).reverse() })).filter((r) => r.list.length)
  return (
    <Box sx={{ display: 'grid', gap: 2.5, gridTemplateColumns: { xs: '1fr', md: `repeat(${rounds.length}, minmax(0, 1fr))` } }}>
      {rounds.map(({ stage, list }) => (
        <Stack key={stage} sx={{ gap: 1.5, justifyContent: 'space-around' }}>
          <Typography variant="subtitle2" color="text.secondary">{STAGES[stage]}</Typography>
          {list.map((v) => (
            <LinkCard key={v.match.id} to={`/matches/${v.match.id}`} sx={stage === 'FINAL' ? { borderColor: 'secondary.main' } : undefined}>
              {v.teams.map((t) => (
                <Stack key={t.id} direction="row" sx={{ alignItems: 'center', gap: 1, py: 0.5, opacity: v.match.winnerTeamId && v.match.winnerTeamId !== t.id ? 0.6 : 1 }}>
                  <Crest team={t} size={24} />
                  <Typography sx={{ flex: 1, fontWeight: 500, overflowWrap: 'anywhere' }}>{t.name}</Typography>
                  <SideScore view={v} teamId={t.id} size={20} />
                </Stack>
              ))}
              <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>{situation(v)}</Typography>
            </LinkCard>
          ))}
        </Stack>
      ))}
    </Box>
  )
}

function ChooseTeams({ cup, teams, onClose }: { cup: Tournament; teams: Team[]; onClose: () => void }) {
  const { notify } = useFeedback()
  const [chosen, setChosen] = useState(cup.teamIds)
  const save = useChange((r, ids: string[]) => r.tournaments.setTeams(cup.id, ids))
  const submit = () => save.mutateAsync(chosen).then(onClose, (e) => notify(problemText(e), 'error'))
  return (
    <Sheet open title="Who takes part?" onClose={onClose} actions={<Button variant="contained" size="large" fullWidth onClick={submit} loading={save.isPending}>Save {chosen.length} teams</Button>}>
      {teams.map((t) => {
        const on = chosen.includes(t.id)
        return (
          <ListItemButton key={t.id} role="checkbox" aria-checked={on} onClick={() => setChosen(on ? chosen.filter((x) => x !== t.id) : [...chosen, t.id])} sx={{ gap: 1 }}>
            <Checkbox edge="start" checked={on} tabIndex={-1} aria-hidden />
            <Crest team={t} size={28} /><ListItemText primary={t.name} />
          </ListItemButton>
        )
      })}
      {!teams.length && <Typography color="text.secondary">You have no teams yet. <Link to="/teams">Create them first.</Link></Typography>}
    </Sheet>
  )
}

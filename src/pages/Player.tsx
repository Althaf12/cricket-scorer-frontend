import { Box, Card, Stack, Typography } from '@mui/material'
import { UserRound } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { Initials } from '../components/match'
import { PlayerForm } from '../components/rosterForms'
import { EditActions, Empty, LinkCard, Loaded, Page, problemText, Section, useFeedback } from '../components/ui'
import { useChange, usePlayers, usePlayerStats } from '../data/queries'
import { oversText } from '../engine/analytics'
import type { Player, PlayerStats } from '../types/roster'
import { BATTING, BOWLING, dateText, ROLES } from '../utils/text'

export default function PlayerPage() {
  const { id } = useParams()
  const players = usePlayers()
  const player = players.data?.find((p) => p.id === id)
  if (player) return <Details player={player} />
  return (
    <Page title="Player" back="/players">
      <Loaded query={players}>{() => <Empty icon={UserRound} title="Player not found" text="They may have been deleted." />}</Loaded>
    </Page>
  )
}

function Details({ player }: { player: Player }) {
  const stats = usePlayerStats(player.id)
  const navigate = useNavigate()
  const { notify, confirm } = useFeedback()
  const [editing, setEditing] = useState(false)
  const remove = useChange((r, id: string) => r.players.remove(id))

  const deletePlayer = async () => {
    const agreed = await confirm({
      title: `Delete ${player.fullName}?`,
      text: 'They leave every squad. Matches they played keep their name on the scorecard.',
      action: 'Delete player',
      danger: true,
    })
    if (!agreed) return
    try {
      await remove.mutateAsync(player.id)
      navigate('/players', { replace: true })
    } catch (e) {
      notify(problemText(e), 'error')
    }
  }

  const facts = [
    player.primaryRole && ROLES[player.primaryRole],
    player.battingStyle && BATTING[player.battingStyle],
    player.bowlingStyle && BOWLING[player.bowlingStyle],
    player.jerseyNumber && `No. ${player.jerseyNumber}`,
    player.dateOfBirth && `Age ${age(player.dateOfBirth)}`,
  ].filter(Boolean)
  return (
    <Page title={player.fullName} back="/players" actions={<EditActions what="player" onEdit={() => setEditing(true)} onDelete={deletePlayer} />}>
      <Stack direction="row" sx={{ gap: 2, alignItems: 'center', mb: 4 }}>
        <Initials name={player.fullName} image={player.profileImageUrl} size={76} />
        <Box>
          <Typography sx={{ fontWeight: 600 }}>{facts.join(' · ') || 'No details yet'}</Typography>
          {player.notes && <Typography color="text.secondary">{player.notes}</Typography>}
        </Box>
      </Stack>
      <Loaded query={stats} rows={2} height={150}>{(s) => <Career stats={s} />}</Loaded>
      <PlayerForm open={editing} onClose={() => setEditing(false)} item={player} />
    </Page>
  )
}

function Career({ stats: { matches, batting: b, bowling: w, fielding: f, recent } }: { stats: PlayerStats }) {
  if (!matches) return <Empty icon={UserRound} title="No matches yet" text="Figures appear here once this player has been in a scored match." />
  const number = (n: number | null) => (n === null ? '–' : n.toFixed(2))
  return (
    <>
      <Section title="Batting">
        <Figures
          lead={['Runs', b.runs]}
          rest={[
            ['Innings', b.innings],
            ['Highest', b.innings ? `${b.highScore}${b.highScoreNotOut ? '*' : ''}` : '–'],
            ['Average', number(b.average)],
            ['Strike rate', number(b.strikeRate)],
            ['50s / 100s', `${b.fifties} / ${b.hundreds}`],
            ['4s / 6s', `${b.fours} / ${b.sixes}`],
          ]}
        />
      </Section>
      <Section title="Bowling">
        <Figures
          lead={['Wickets', w.wickets]}
          rest={[
            ['Overs', oversText(w.legalBalls)],
            ['Best', w.innings ? `${w.bestWickets}/${w.bestRuns}` : '–'],
            ['Average', number(w.average)],
            ['Economy', number(w.economy)],
            ['Strike rate', number(w.strikeRate)],
            ['Maidens', w.maidens],
          ]}
        />
      </Section>
      <Section title="Fielding">
        <Figures lead={['Catches', f.catches]} rest={[['Stumpings', f.stumpings], ['Run-outs', f.runOuts], ['Matches', matches]]} />
      </Section>
      <Section title="Recent matches">
        <Stack sx={{ gap: 1 }}>
          {recent.map((r) => (
            <LinkCard key={r.matchId} to={`/matches/${r.matchId}`}>
              <Stack direction="row" sx={{ alignItems: 'center', gap: 2 }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Typography sx={{ fontWeight: 700 }}>v {r.opponent}</Typography>
                  <Typography variant="body2" color="text.secondary">{dateText(r.matchDate)}</Typography>
                </Box>
                <Figure value={r.runs === null ? '–' : `${r.runs}${r.out ? '' : '*'}`} label="Runs" />
                <Figure value={r.wickets === null ? '–' : `${r.wickets}/${r.runsConceded}`} label="Bowling" />
              </Stack>
            </LinkCard>
          ))}
        </Stack>
      </Section>
    </>
  )
}

const Figure = ({ value, label }: { value: string; label: string }) => (
  <Box sx={{ textAlign: 'right', minWidth: 56 }}>
    <Typography variant="score" sx={{ fontSize: 24 }}>{value}</Typography>
    <Typography variant="caption" color="text.secondary" sx={{ display: 'block' }}>{label}</Typography>
  </Box>
)

/** One headline figure beside the supporting ones. */
function Figures({ lead, rest }: { lead: [string, number]; rest: [string, string | number][] }) {
  return (
    <Card sx={{ display: 'grid', gridTemplateColumns: { xs: '1fr', sm: '180px 1fr' } }}>
      <Box sx={{ p: 2.5, borderRight: { sm: 1 }, borderBottom: { xs: 1, sm: 0 }, borderColor: { xs: 'divider', sm: 'divider' } }}>
        <Typography variant="score" sx={{ fontSize: 60, lineHeight: 0.95 }} color="primary">{lead[1]}</Typography>
        <Typography color="text.secondary">{lead[0]}</Typography>
      </Box>
      <Box component="dl" sx={{ m: 0, p: 2.5, display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 2 }}>
        {rest.map(([label, value]) => (
          <Stack key={label} sx={{ flexDirection: 'column-reverse', justifyContent: 'flex-end' }}>
            <Typography component="dt" variant="body2" color="text.secondary">{label}</Typography>
            <Typography component="dd" variant="score" sx={{ m: 0, fontSize: 24 }}>{value}</Typography>
          </Stack>
        ))}
      </Box>
    </Card>
  )
}

function age(born: string): number {
  const now = new Date()
  const birth = new Date(`${born}T00:00:00`)
  const beforeBirthday =
    now.getMonth() < birth.getMonth() || (now.getMonth() === birth.getMonth() && now.getDate() < birth.getDate())
  return now.getFullYear() - birth.getFullYear() - (beforeBirthday ? 1 : 0)
}

import { Box, Button, Card, Chip, IconButton, Menu, MenuItem, Stack, Typography } from '@mui/material'
import { EllipsisVertical, UserPlus, Users } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { CardGrid, Crest, Initials, MatchCard } from '../components/match'
import { PlayerPicker } from '../components/PlayerPicker'
import { TeamForm } from '../components/rosterForms'
import { EditActions, Empty, Loaded, Page, problemText, Section, useFeedback } from '../components/ui'
import { useChange, useMatches, usePlayers, useTeams } from '../data/queries'
import type { Member, Player, Team } from '../types/roster'
import { ROLES } from '../utils/text'

export default function TeamPage() {
  const { id } = useParams()
  const teams = useTeams()
  const team = teams.data?.find((t) => t.id === id)
  if (team) return <Details team={team} />
  return (
    <Page title="Team" back="/teams">
      <Loaded query={teams}>{() => <Empty icon={Users} title="Team not found" text="It may have been deleted." />}</Loaded>
    </Page>
  )
}

function Details({ team }: { team: Team }) {
  const players = usePlayers()
  const matches = useMatches()
  const navigate = useNavigate()
  const { notify, confirm } = useFeedback()
  const [editing, setEditing] = useState(false)
  const [picking, setPicking] = useState(false)
  const setPlayers = useChange((r, members: Member[]) => r.teams.setPlayers(team.id, members))
  const remove = useChange((r, id: string) => r.teams.remove(id))
  const save = (members: Member[]) => setPlayers.mutateAsync(members).catch((e) => notify(problemText(e), 'error'))
  const addPlayers = (ids: string[]) =>
    save([...team.players, ...ids.map((playerId) => ({ playerId, captain: false, viceCaptain: false, keeper: false }))])

  const deleteTeam = async () => {
    const agreed = await confirm({
      title: `Delete ${team.name}?`,
      text: 'Its players stay in your list, and matches already created keep their scorecards.',
      action: 'Delete team',
      danger: true,
    })
    if (!agreed) return
    try {
      await remove.mutateAsync(team.id)
      navigate('/teams', { replace: true })
    } catch (e) {
      notify(problemText(e), 'error')
    }
  }

  const played = matches.data?.filter((m) => m.teams.some((t) => t.id === team.id)).slice(0, 4) ?? []
  return (
    <Page title={team.name} back="/teams" actions={<EditActions what="team" onEdit={() => setEditing(true)} onDelete={deleteTeam} />}>
      <Stack direction="row" sx={{ gap: 2, alignItems: 'center', mb: 4 }}>
        <Crest team={team} size={72} />
        <Box>
          {team.homeGround && <Typography sx={{ fontWeight: 500 }}>{team.homeGround}</Typography>}
          <Typography color="text.secondary">{team.description || 'No description yet.'}</Typography>
        </Box>
      </Stack>

      <Section title="Squad" action={<Button startIcon={<UserPlus size={19} />} onClick={() => setPicking(true)}>Add players</Button>}>
        <Loaded query={players}>
          {(all) => {
            const squad = team.players.flatMap((member) => {
              const player = all.find((p) => p.id === member.playerId)
              return player ? [{ member, player }] : []
            })
            return squad.length ? (
              <Card>
                {squad.map((entry, n) => (
                  <MemberRow key={entry.player.id} {...entry} first={n === 0} team={team} onSave={save} />
                ))}
              </Card>
            ) : (
              <Empty
                icon={UserPlus}
                title="No players in this squad"
                text="Add everyone who may play. You pick the side for each match later."
                action={<Button variant="contained" onClick={() => setPicking(true)}>Add players</Button>}
              />
            )
          }}
        </Loaded>
      </Section>

      {played.length > 0 && (
        <Section title="Recent matches">
          <CardGrid>{played.map((v) => <MatchCard key={v.match.id} view={v} />)}</CardGrid>
        </Section>
      )}
      <TeamForm open={editing} onClose={() => setEditing(false)} item={team} />
      <PlayerPicker
        open={picking}
        onClose={() => setPicking(false)}
        title={`Add to ${team.name}`}
        unavailable={new Set(team.players.map((p) => p.playerId))}
        onAdd={addPlayers}
      />
    </Page>
  )
}

function MemberRow({ member, player, first, team, onSave }: {
  member: Member
  player: Player
  first: boolean
  team: Team
  onSave: (members: Member[]) => void
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  /** Captain, vice-captain and keeper are each held by at most one player. */
  const toggle = (role: 'captain' | 'viceCaptain' | 'keeper') => {
    setAnchor(null)
    onSave(
      team.players.map((p) => {
        if (p.playerId !== member.playerId) return { ...p, [role]: false }
        const changed = { ...p, [role]: !p[role] }
        if (role === 'captain' && changed.captain) changed.viceCaptain = false
        if (role === 'viceCaptain' && changed.viceCaptain) changed.captain = false
        return changed
      }),
    )
  }
  return (
    <Stack direction="row" sx={{ alignItems: 'center', gap: 1.5, px: 2, py: 1.25, borderTop: first ? 0 : 1, borderColor: 'divider' }}>
      <Initials name={player.fullName} image={player.profileImageUrl} size={40} />
      {/* The roles move below the name when there is no room beside it */}
      <Stack direction="row" sx={{ flex: 1, minWidth: 0, flexWrap: 'wrap', alignItems: 'center', columnGap: 1.5, rowGap: 0.5 }}>
        <Box component={Link} to={`/players/${player.id}`} sx={{ flex: '1 1 150px', minWidth: 0, py: 0.5, color: 'inherit', textDecoration: 'none' }}>
          <Typography sx={{ fontWeight: 500, overflowWrap: 'anywhere' }}>{player.fullName}</Typography>
          {player.primaryRole && <Typography variant="body2" color="text.secondary">{ROLES[player.primaryRole]}</Typography>}
        </Box>
        {(member.captain || member.viceCaptain || member.keeper) && (
          <Stack direction="row" sx={{ gap: 0.5, flexWrap: 'wrap' }}>
            {member.captain && <Chip size="small" label="Captain" color="secondary" variant="outlined" />}
            {member.viceCaptain && <Chip size="small" label="Vice" variant="outlined" />}
            {member.keeper && <Chip size="small" label="Keeper" variant="outlined" />}
          </Stack>
        )}
      </Stack>
      <IconButton onClick={(e) => setAnchor(e.currentTarget)} aria-label={`Options for ${player.fullName}`}>
        <EllipsisVertical size={20} />
      </IconButton>
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
        <MenuItem onClick={() => toggle('captain')}>{member.captain ? 'Remove as captain' : 'Make captain'}</MenuItem>
        <MenuItem onClick={() => toggle('viceCaptain')}>{member.viceCaptain ? 'Remove as vice-captain' : 'Make vice-captain'}</MenuItem>
        <MenuItem onClick={() => toggle('keeper')}>{member.keeper ? 'Remove as keeper' : 'Make wicketkeeper'}</MenuItem>
        <MenuItem sx={{ color: 'error.main' }} onClick={() => onSave(team.players.filter((p) => p.playerId !== member.playerId))}>
          Remove from squad
        </MenuItem>
      </Menu>
    </Stack>
  )
}

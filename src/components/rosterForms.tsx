import { useChange } from '../data/queries'
import type { Player, PlayerInput, Team, TeamInput, Tournament, TournamentInput } from '../types/roster'
import { BATTING, BOWLING, CUP_FORMATS, CUP_STATUSES, NEW_PLAYER, ROLES, todayIso } from '../utils/text'
import { FormSheet } from './FormSheet'
import { useFeedback } from './ui'

/** Create and edit sheets. Leave out `item` to create. */
interface Props<T> {
  open: boolean
  onClose: () => void
  item?: T
  onSaved?: (item: T) => void
}

export function PlayerForm({ item, onSaved, ...sheet }: Props<Player>) {
  const { notify } = useFeedback()
  const save = useChange((r, v: PlayerInput) => (item ? r.players.update(item.id, v) : r.players.create(v)))
  return (
    <FormSheet<PlayerInput>
      {...sheet}
      title={item ? 'Edit player' : 'Add player'}
      saveLabel={item ? 'Save' : 'Add player'}
      initial={item ?? NEW_PLAYER}
      onSave={async (v) => {
        const saved = await save.mutateAsync(v)
        notify(item ? 'Player saved' : `${saved.fullName} added`)
        onSaved?.(saved)
      }}
      fields={[
        { key: 'fullName', label: 'Full name', required: true, max: 100 },
        { key: 'displayName', label: 'Name on scorecards', max: 100, half: true, help: 'Leave empty to use the full name' },
        { key: 'jerseyNumber', label: 'Shirt number', max: 10, half: true },
        { key: 'primaryRole', label: 'Role', options: ROLES, half: true },
        { key: 'battingStyle', label: 'Batting', options: BATTING, half: true },
        { key: 'bowlingStyle', label: 'Bowling', options: BOWLING, half: true },
        { key: 'dateOfBirth', label: 'Date of birth', type: 'date', latest: todayIso(), half: true },
        { key: 'profileImageUrl', label: 'Photo link', type: 'url', max: 500 },
        { key: 'notes', label: 'Notes', type: 'multiline', max: 1000 },
      ]}
    />
  )
}

const NEW_TEAM: TeamInput = { name: '', shortName: null, description: null, logoUrl: null, homeGround: null }

export function TeamForm({ item, onSaved, ...sheet }: Props<Team>) {
  const { notify } = useFeedback()
  const save = useChange((r, v: TeamInput) => (item ? r.teams.update(item.id, v) : r.teams.create(v)))
  return (
    <FormSheet<TeamInput>
      {...sheet}
      title={item ? 'Edit team' : 'Create team'}
      saveLabel={item ? 'Save' : 'Create team'}
      initial={item ?? NEW_TEAM}
      onSave={async (v) => {
        const saved = await save.mutateAsync(v)
        notify(item ? 'Team saved' : `${saved.name} created`)
        onSaved?.(saved)
      }}
      fields={[
        { key: 'name', label: 'Team name', required: true, max: 100 },
        { key: 'shortName', label: 'Short name', max: 20, half: true, help: 'Shown on the scoreboard, like MUM' },
        { key: 'homeGround', label: 'Home ground', max: 200, half: true },
        { key: 'logoUrl', label: 'Logo link', type: 'url', max: 500 },
        { key: 'description', label: 'About', type: 'multiline', max: 500 },
      ]}
    />
  )
}

const NEW_CUP: TournamentInput = {
  name: '', description: null, logoUrl: null, startDate: null, endDate: null, venue: null, format: 'LEAGUE', status: 'PLANNED',
  pointsWin: 2, pointsTie: 1, pointsNoResult: 1, pointsLoss: 0,
}

export function TournamentForm({ item, onSaved, ...sheet }: Props<Tournament>) {
  const { notify } = useFeedback()
  const save = useChange((r, v: TournamentInput) => (item ? r.tournaments.update(item.id, v) : r.tournaments.create(v)))
  return (
    <FormSheet<TournamentInput>
      {...sheet}
      title={item ? 'Edit tournament' : 'Create tournament'}
      saveLabel={item ? 'Save' : 'Create tournament'}
      initial={item ?? NEW_CUP}
      onSave={async (v) => {
        if (v.startDate && v.endDate && v.startDate > v.endDate) throw new Error('The end date is before the start date')
        const saved = await save.mutateAsync(v)
        notify(item ? 'Tournament saved' : `${saved.name} created`)
        onSaved?.(saved)
      }}
      fields={[
        { key: 'name', label: 'Tournament name', required: true, max: 100 },
        { key: 'format', label: 'Format', options: CUP_FORMATS, required: true, half: true },
        { key: 'status', label: 'Status', options: CUP_STATUSES, required: true, half: true },
        { key: 'startDate', label: 'Starts', type: 'date', half: true },
        { key: 'endDate', label: 'Ends', type: 'date', half: true },
        { key: 'venue', label: 'Venue', max: 200 },
        { key: 'pointsWin', label: 'Points for a win', type: 'number', half: true },
        { key: 'pointsTie', label: 'Points for a tie', type: 'number', half: true },
        { key: 'pointsNoResult', label: 'Points for no result', type: 'number', half: true },
        { key: 'pointsLoss', label: 'Points for a loss', type: 'number', half: true },
        { key: 'description', label: 'About', type: 'multiline', max: 1000 },
      ]}
    />
  )
}

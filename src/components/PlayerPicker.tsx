import { Box, Button, Checkbox, InputAdornment, ListItemButton, ListItemText, TextField, Typography } from '@mui/material'
import { Search, UserPlus } from 'lucide-react'
import { useState } from 'react'
import { useChange, usePlayers } from '../data/queries'
import { NEW_PLAYER, ROLES } from '../utils/text'
import { Loaded, problemText, Sheet, useFeedback } from './ui'

/** Picks any number of players. Typing an unknown name offers to create that player on the spot. */
export function PlayerPicker({ open, title, unavailable, onClose, onAdd }: {
  open: boolean
  title: string
  unavailable: Set<string>
  onClose: () => void
  onAdd: (ids: string[]) => void
}) {
  const players = usePlayers()
  const { notify } = useFeedback()
  const [search, setSearch] = useState('')
  const [chosen, setChosen] = useState<string[]>([])
  const create = useChange((r, fullName: string) => r.players.create({ ...NEW_PLAYER, fullName }))

  const name = search.trim()
  const isNew = !!name && !!players.data && !players.data.some((p) => p.fullName.trim().toLowerCase() === name.toLowerCase())
  const toggle = (id: string) => setChosen((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]))
  const finish = (ids: string[]) => {
    if (ids.length) onAdd(ids)
    setChosen([])
    setSearch('')
    onClose()
  }
  const addNew = async () => {
    try {
      const player = await create.mutateAsync(name)
      setChosen((c) => [...c, player.id])
      setSearch('')
    } catch (e) {
      notify(problemText(e), 'error')
    }
  }

  return (
    <Sheet
      open={open}
      onClose={() => finish([])}
      title={title}
      actions={
        <Button variant="contained" size="large" fullWidth disabled={!chosen.length} onClick={() => finish(chosen)}>
          {chosen.length ? `Add ${chosen.length}` : 'Choose players'}
        </Button>
      }
    >
      <TextField
        autoFocus
        placeholder="Find or add a player"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && isNew && !create.isPending) void addNew()
        }}
        slotProps={{
          input: { startAdornment: <InputAdornment position="start"><Search size={19} /></InputAdornment> },
          htmlInput: { maxLength: 100, 'aria-label': 'Find or add a player' },
        }}
      />
      {isNew && (
        <Button startIcon={<UserPlus size={19} />} onClick={addNew} loading={create.isPending} sx={{ mt: 1 }}>
          Add “{name}” as a new player
        </Button>
      )}
      <Box sx={{ minHeight: 220, mt: 1 }}>
        <Loaded query={players} height={48}>
          {(all) => {
            const shown = all.filter((p) => !unavailable.has(p.id) && p.fullName.toLowerCase().includes(name.toLowerCase()))
            if (!shown.length && !name) {
              return <Typography color="text.secondary" sx={{ py: 3, textAlign: 'center' }}>Type a name to add a player.</Typography>
            }
            return shown.map((p) => (
              <ListItemButton key={p.id} dense onClick={() => toggle(p.id)} role="checkbox" aria-checked={chosen.includes(p.id)}>
                <Checkbox edge="start" checked={chosen.includes(p.id)} tabIndex={-1} disableRipple aria-hidden />
                <ListItemText primary={p.fullName} secondary={p.primaryRole && ROLES[p.primaryRole]} />
              </ListItemButton>
            ))
          }}
        </Loaded>
      </Box>
    </Sheet>
  )
}

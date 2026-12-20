import { Box, Button, InputAdornment, Stack, TextField, Typography } from '@mui/material'
import { Search, UserPlus, UserRound } from 'lucide-react'
import { useState } from 'react'
import { CardGrid, Initials } from '../components/match'
import { PlayerForm } from '../components/rosterForms'
import { Empty, LinkCard, Loaded, Page } from '../components/ui'
import { usePlayers } from '../data/queries'
import { BATTING, ROLES } from '../utils/text'

export default function Players() {
  const players = usePlayers()
  const [adding, setAdding] = useState(false)
  const [search, setSearch] = useState('')
  const wanted = search.trim().toLowerCase()
  const add = <Button variant="contained" startIcon={<UserPlus size={20} />} onClick={() => setAdding(true)}>Add player</Button>
  return (
    <Page title="Players" actions={!!players.data?.length && add}>
      <Loaded query={players}>
        {(list) => {
          if (!list.length) {
            return (
              <Empty
                icon={UserRound}
                title="No players yet"
                text="Add players here, or type their names as you build a team. Runs, wickets and catches are added up for you."
                action={add}
              />
            )
          }
          const shown = list.filter((p) => `${p.fullName} ${p.displayName ?? ''}`.toLowerCase().includes(wanted))
          return (
            <>
              {list.length > 8 && (
                <TextField
                  placeholder="Find a player"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  sx={{ mb: 2 }}
                  slotProps={{
                    input: { startAdornment: <InputAdornment position="start"><Search size={19} /></InputAdornment> },
                    htmlInput: { 'aria-label': 'Find a player' },
                  }}
                />
              )}
              {!shown.length && <Typography color="text.secondary">No player matches “{search}”.</Typography>}
              <CardGrid>
                {shown.map((p) => (
                  <LinkCard key={p.id} to={`/players/${p.id}`}>
                    <Stack direction="row" sx={{ alignItems: 'center', gap: 1.5 }}>
                      <Initials name={p.fullName} image={p.profileImageUrl} />
                      <Box sx={{ minWidth: 0, flex: 1 }}>
                        <Typography sx={{ fontWeight: 500, overflowWrap: 'anywhere' }}>{p.fullName}</Typography>
                        <Typography variant="body2" color="text.secondary">
                          {[p.primaryRole && ROLES[p.primaryRole], p.battingStyle && BATTING[p.battingStyle]].filter(Boolean).join(' · ') ||
                            'No details yet'}
                        </Typography>
                      </Box>
                      {p.jerseyNumber && <Typography variant="score" color="text.secondary" sx={{ fontSize: 24 }}>{p.jerseyNumber}</Typography>}
                    </Stack>
                  </LinkCard>
                ))}
              </CardGrid>
            </>
          )
        }}
      </Loaded>
      <PlayerForm open={adding} onClose={() => setAdding(false)} />
    </Page>
  )
}

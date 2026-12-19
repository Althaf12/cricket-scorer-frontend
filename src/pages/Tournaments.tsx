import { Box, Button, Chip, Stack, Typography } from '@mui/material'
import { Plus, Trophy } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CardGrid } from '../components/match'
import { TournamentForm } from '../components/rosterForms'
import { Empty, LinkCard, Loaded, Page } from '../components/ui'
import { useTournaments } from '../data/queries'
import { CUP_FORMATS, CUP_STATUSES, dateText, plural } from '../utils/text'

export default function Tournaments() {
  const cups = useTournaments()
  const navigate = useNavigate()
  const [adding, setAdding] = useState(false)
  const add = <Button variant="contained" startIcon={<Plus size={20} />} onClick={() => setAdding(true)}>Create tournament</Button>
  return (
    <Page title="Tournaments" actions={!!cups.data?.length && add}>
      <Loaded query={cups}>
        {(list) => !list.length ? <Empty icon={Trophy} title="No tournaments yet" text="Group matches into a league or knockout. The points table and net run rate follow from the results." action={add} /> : (
          <CardGrid>
            {list.map((t) => (
              <LinkCard key={t.id} to={`/tournaments/${t.id}`}>
                <Stack direction="row" sx={{ gap: 1.75, alignItems: 'flex-start' }}>
                  <Box sx={{ color: 'secondary.main' }}><Trophy size={30} strokeWidth={1.7} /></Box>
                  <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="h3" component="h2" sx={{ overflowWrap: 'anywhere' }}>{t.name}</Typography>
                    <Typography variant="body2" color="text.secondary">
                      {[CUP_FORMATS[(t.format ?? 'CUSTOM') as keyof typeof CUP_FORMATS], plural(t.teamIds.length, 'team'), dateText(t.startDate)].filter(Boolean).join(' · ')}
                    </Typography>
                  </Box>
                  <Chip size="small" label={CUP_STATUSES[(t.status ?? 'PLANNED') as keyof typeof CUP_STATUSES]} color={t.status === 'ONGOING' ? 'primary' : 'default'} variant="outlined" />
                </Stack>
              </LinkCard>
            ))}
          </CardGrid>
        )}
      </Loaded>
      <TournamentForm open={adding} onClose={() => setAdding(false)} onSaved={(t) => navigate(`/tournaments/${t.id}`)} />
    </Page>
  )
}

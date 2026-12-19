import { Box, Button, Stack, Typography } from '@mui/material'
import { Plus, Users } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CardGrid, Crest } from '../components/match'
import { TeamForm } from '../components/rosterForms'
import { Empty, LinkCard, Loaded, Page } from '../components/ui'
import { useTeams } from '../data/queries'
import { plural } from '../utils/text'

export default function Teams() {
  const teams = useTeams()
  const navigate = useNavigate()
  const [adding, setAdding] = useState(false)
  const add = <Button variant="contained" startIcon={<Plus size={20} />} onClick={() => setAdding(true)}>Create team</Button>
  return (
    <Page title="Teams" actions={!!teams.data?.length && add}>
      <Loaded query={teams}>
        {(list) =>
          list.length === 0 ? (
            <Empty
              icon={Users}
              title="No teams yet"
              text="Create a team and add its players. You can then pick the side for a match in a few taps."
              action={add}
            />
          ) : (
            <CardGrid>
              {list.map((t) => (
                <LinkCard key={t.id} to={`/teams/${t.id}`}>
                  <Stack direction="row" sx={{ alignItems: 'center', gap: 2 }}>
                    <Crest team={t} size={46} />
                    <Box sx={{ minWidth: 0 }}>
                      <Typography variant="h3" component="h2" sx={{ overflowWrap: 'anywhere' }}>{t.name}</Typography>
                      <Typography variant="body2" color="text.secondary">
                        {[plural(t.players.length, 'player'), t.homeGround].filter(Boolean).join(' · ')}
                      </Typography>
                    </Box>
                  </Stack>
                </LinkCard>
              ))}
            </CardGrid>
          )
        }
      </Loaded>
      <TeamForm open={adding} onClose={() => setAdding(false)} onSaved={(t) => navigate(`/teams/${t.id}`)} />
    </Page>
  )
}

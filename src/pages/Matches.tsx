import { Button, Stack, Tab, Tabs, Typography } from '@mui/material'
import { Plus, Swords, Zap } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CardGrid, MatchCard } from '../components/match'
import { Empty, Loaded, Page } from '../components/ui'
import { useMatches } from '../data/queries'
import type { MatchView } from '../types/match'

const FILTERS: Record<string, (v: MatchView) => boolean> = {
  All: () => true,
  'In play': (v) => v.match.status === 'ONGOING' || v.match.status === 'PAUSED',
  Upcoming: (v) => v.match.status === 'PLANNED',
  Finished: (v) => ['COMPLETED', 'ABANDONED', 'NO_RESULT'].includes(v.match.status),
}

export default function Matches() {
  const matches = useMatches()
  const [filter, setFilter] = useState('All')
  const add = (
    <Stack direction="row" sx={{ gap: 1, flexWrap: 'wrap' }}>
      <Button component={Link} to="/matches/quick" startIcon={<Zap size={20} />}>Quick match</Button>
      <Button component={Link} to="/matches/new" variant="contained" startIcon={<Plus size={20} />}>New match</Button>
    </Stack>
  )
  return (
    <Page title="Matches" actions={!!matches.data?.length && add}>
      <Loaded query={matches} height={160}>
        {(list) => {
          if (!list.length) return <Empty icon={Swords} title="No matches yet" text="Set one up with two teams and an over limit. You can be scoring within a minute." action={add} />
          const shown = list.filter(FILTERS[filter])
          return (
            <>
              <Tabs value={filter} onChange={(_, f) => setFilter(f)} variant="scrollable" sx={{ mb: 2, '& .MuiTab-root': { px: { xs: 1.4, sm: 2 }, minWidth: { xs: 0, sm: 72 } } }}>
                {Object.keys(FILTERS).map((f) => <Tab key={f} value={f} label={f} />)}
              </Tabs>
              {shown.length ? <CardGrid>{shown.map((v) => <MatchCard key={v.match.id} view={v} />)}</CardGrid>
                : <Typography color="text.secondary">Nothing here at the moment.</Typography>}
            </>
          )
        }}
      </Loaded>
    </Page>
  )
}

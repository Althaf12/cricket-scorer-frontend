import { Alert, Box, Stack, Typography } from '@mui/material'
import { useQuery } from '@tanstack/react-query'
import { Link2Off } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useParams } from 'react-router-dom'
import { Announcer, LiveBoard } from '../components/LiveBoard'
import { MatchCentre } from '../components/MatchCentre'
import { Logo, ThemeToggle } from '../components/Shell'
import { Empty, Loaded, useTitle } from '../components/ui'
import { api, ApiError, liveStreamUrl } from '../data/api'
import { pane } from '../theme'
import type { MatchView } from '../types/match'
import { matchLine, shortTeam } from '../utils/text'

/** The public page behind a shared link. Read only, no sign-in. */
export default function Live() {
  const { token = '' } = useParams()
  const [connected, setConnected] = useState(true)
  const query = useQuery({
    queryKey: ['live', token],
    queryFn: () => api<MatchView>('GET', `/api/public/matches/${encodeURIComponent(token)}`),
    retry: (n, e) => !(e instanceof ApiError && e.status === 404) && n < 3,
    // Covers for the stream while it is down.
    refetchInterval: connected ? false : 10_000,
  })
  const { refetch, data } = query
  const exists = !!data

  useEffect(() => {
    if (!exists) return
    let source: EventSource
    let retry: ReturnType<typeof setTimeout>
    const open = () => {
      source = new EventSource(liveStreamUrl(token))
      source.onopen = () => setConnected(true)
      source.addEventListener('version', () => void refetch())
      source.onerror = () => {
        setConnected(false)
        // The browser reconnects by itself unless the server turned it away.
        if (source.readyState === EventSource.CLOSED) retry = setTimeout(open, 10_000)
      }
    }
    open()
    return () => {
      source.close()
      clearTimeout(retry)
    }
  }, [token, exists, refetch])

  useTitle(data ? `${shortTeam(data.teams[0])} v ${shortTeam(data.teams[1])} live` : 'Live score')
  const gone = query.error instanceof ApiError && query.error.status === 404
  return (
    <Box sx={{ maxWidth: 1000, mx: 'auto', px: { xs: 1.5, sm: 3 }, pb: 5 }}>
      <Stack component="header" direction="row" sx={{ ...pane, height: 56, my: 1.5, pl: 2, pr: 1, borderRadius: '999px', alignItems: 'center', justifyContent: 'space-between' }}><Logo /><ThemeToggle /></Stack>
      <main>
        {gone ? <Empty icon={Link2Off} title="This live link has ended" text="The scorer stopped sharing or replaced the link. Ask them for a new one." /> : (
          <Loaded query={query} height={200}>
            {(view) => (
              <>
                {!connected && <Alert severity="info" sx={{ mb: 1.5 }}>Reconnecting. The score may be a few seconds behind.</Alert>}
                <LiveBoard view={view} />
                <Typography variant="body2" color="text.secondary" sx={{ my: 1.5, px: 0.5 }}>{matchLine(view.match)}</Typography>
                <MatchCentre view={view} />
                <Announcer view={view} />
              </>
            )}
          </Loaded>
        )}
      </main>
    </Box>
  )
}

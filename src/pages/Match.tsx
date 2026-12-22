import { Box, Button, IconButton, ListItemIcon, Menu, MenuItem, Stack, Chip } from '@mui/material'
import { EllipsisVertical, FileSpreadsheet, Image, Pencil, Play, Printer, Share2, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { LiveBoard } from '../components/LiveBoard'
import { MatchCentre } from '../components/MatchCentre'
import { ShareSheet } from '../components/ShareSheet'
import { Loaded, Page, problemText, useFeedback } from '../components/ui'
import { useChange, useMatch } from '../data/queries'
import type { MatchView } from '../types/match'
import { shortTeam } from '../utils/text'
import { downloadCsv, downloadImage } from '../utils/exports'

export default function MatchPage() {
  const { id = '' } = useParams()
  const match = useMatch(id)
  return match.data ? <Details view={match.data} /> : <Page title="Match" back="/matches"><Loaded query={match} height={200}>{() => null}</Loaded></Page>
}

function Details({ view }: { view: MatchView }) {
  const { match, teams } = view
  const navigate = useNavigate()
  const { notify, confirm } = useFeedback()
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const [sharing, setSharing] = useState(false)
  const [picture, setPicture] = useState<HTMLDivElement | null>(null)
  const remove = useChange((r, id: string) => r.matches.remove(id))
  const planned = match.status === 'PLANNED'
  const over = match.status === 'COMPLETED'

  const act = (job: () => unknown) => async () => {
    setAnchor(null)
    try {
      await job()
    } catch (e) {
      notify(problemText(e), 'error')
    }
  }
  const deleteMatch = async () => {
    const agreed = await confirm({ title: 'Delete this match?', text: 'Its scorecard and every ball are removed, and player figures no longer count it.', action: 'Delete match', danger: true })
    if (!agreed) return
    await remove.mutateAsync(match.id)
    navigate('/matches', { replace: true })
  }
  return (
    <Page
      title={`${shortTeam(teams[0])} v ${shortTeam(teams[1])}`} back="/matches" wide
      actions={
        <Stack direction="row" className="no-print" sx={{ gap: 0.5 }}>
          <IconButton onClick={() => setSharing(true)} aria-label="Share live score"><Share2 size={21} /></IconButton>
          <IconButton onClick={(e) => setAnchor(e.currentTarget)} aria-label="More options"><EllipsisVertical size={21} /></IconButton>
        </Stack>
      }
    >
      <Box ref={setPicture}><LiveBoard view={view} /></Box>
      <Stack direction="row" className="no-print" sx={{ gap: 1.5, mt: over && !match.quick ? 0 : 2.5, mb: 2.5, flexWrap: 'wrap' }}>
        {!over && (
          <Button component={Link} to={`/matches/${match.id}/score`} variant="contained" size="large" startIcon={<Play size={19} />} sx={{ flex: { xs: 1, sm: 'none' } }}>
            {planned ? 'Start scoring' : 'Continue scoring'}
          </Button>
        )}
        {planned && <Button component={Link} to={`/matches/${match.id}/edit`} variant="outlined" size="large" startIcon={<Pencil size={18} />}>Change setup</Button>}
        {match.quick && <Chip label="Quick match" variant="outlined" sx={{ alignSelf: 'center' }} />}
      </Stack>
      <MatchCentre view={view} />
      <Menu anchorEl={anchor} open={!!anchor} onClose={() => setAnchor(null)}>
        <MenuItem onClick={act(() => downloadImage(picture!, view))}><ListItemIcon><Image size={19} /></ListItemIcon>Save score as picture</MenuItem>
        {!planned && <MenuItem onClick={act(() => downloadCsv(view))}><ListItemIcon><FileSpreadsheet size={19} /></ListItemIcon>Download every ball (CSV)</MenuItem>}
        {!planned && <MenuItem onClick={act(() => setTimeout(print, 250))}><ListItemIcon><Printer size={19} /></ListItemIcon>Print or save as PDF</MenuItem>}
        {over && <MenuItem component={Link} to={`/matches/${match.id}/score`}><ListItemIcon><Pencil size={19} /></ListItemIcon>Correct the scoring</MenuItem>}
        <MenuItem onClick={act(deleteMatch)} sx={{ color: 'error.main' }}><ListItemIcon sx={{ color: 'inherit' }}><Trash2 size={19} /></ListItemIcon>Delete match</MenuItem>
      </Menu>
      <ShareSheet matchId={match.id} title={`${teams[0].name} v ${teams[1].name}`} open={sharing} onClose={() => setSharing(false)} />
    </Page>
  )
}

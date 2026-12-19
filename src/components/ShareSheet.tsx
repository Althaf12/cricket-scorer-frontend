import { Alert, Box, Button, CircularProgress, InputAdornment, Stack, TextField, Typography } from '@mui/material'
import { Copy, LogIn, Share2 } from 'lucide-react'
import { toString as qrSvg } from 'qrcode'
import { useEffect, useState } from 'react'
import { signIn } from '../auth/auth'
import { useSession } from '../auth/SessionContext'
import { usePublicLink } from '../data/queries'
import { problemText, Sheet, useFeedback } from './ui'

/** Turns live sharing on and off, and hands out the link. */
export function ShareSheet({ matchId, title, open, onClose }: { matchId: string; title: string; open: boolean; onClose: () => void }) {
  const { user } = useSession()
  return (
    <Sheet open={open} onClose={onClose} title="Share live score" width="xs">
      {user ? <Link matchId={matchId} title={title} /> : (
        <Stack sx={{ gap: 2, pb: 1 }}>
          <Typography>Live links need an account, because the score has to leave this device. After signing in you can import this match and share it.</Typography>
          <Button variant="contained" startIcon={<LogIn size={19} />} onClick={signIn}>Sign in</Button>
        </Stack>
      )}
    </Sheet>
  )
}

function Link({ matchId, title }: { matchId: string; title: string }) {
  const { token, loading, error, change } = usePublicLink(matchId, true)
  const { notify, confirm } = useFeedback()
  const [qr, setQr] = useState('')
  const url = token && `${location.origin}/live/${token}`

  useEffect(() => {
    if (url) void qrSvg(url, { type: 'svg', margin: 0 }).then(setQr)
  }, [url])

  if (error) return <Alert severity="error">{problemText(error)}</Alert>
  if (loading) return <Box sx={{ textAlign: 'center', p: 4 }}><CircularProgress aria-label="Loading" /></Box>
  if (!url) {
    return (
      <Stack sx={{ gap: 2, pb: 1 }}>
        <Typography>Anyone with the link can follow this match ball by ball. They cannot change anything, and they do not need to sign in.</Typography>
        <Button variant="contained" size="large" loading={change.isPending} onClick={() => change.mutate('share')}>Create live link</Button>
      </Stack>
    )
  }
  const copy = () => navigator.clipboard.writeText(url).then(() => notify('Link copied'), () => notify('Could not copy. Select the link instead.', 'error'))
  const stop = async (action: 'replace' | 'stop') => {
    const agreed = await confirm(action === 'stop'
      ? { title: 'Stop sharing?', text: 'The link stops working for everyone who has it.', action: 'Stop sharing', danger: true }
      : { title: 'Replace the link?', text: 'The current link stops working. You will get a new one to send out.', action: 'Replace link' })
    if (agreed) change.mutate(action)
  }
  return (
    <Stack sx={{ gap: 2, pb: 1 }}>
      <Box
        role="img" aria-label="QR code for the live link" dangerouslySetInnerHTML={{ __html: qr }}
        sx={{ width: 190, height: 190, p: 1.5, mx: 'auto', bgcolor: '#fff', borderRadius: '14px', '& svg': { display: 'block' } }}
      />
      <TextField
        label="Live link" value={url} onFocus={(e) => e.target.select()}
        slotProps={{ htmlInput: { readOnly: true }, input: { endAdornment: <InputAdornment position="end"><Button size="small" startIcon={<Copy size={17} />} onClick={copy}>Copy</Button></InputAdornment> } }}
      />
      {'share' in navigator && (
        <Button variant="contained" size="large" startIcon={<Share2 size={19} />} onClick={() => navigator.share({ title, text: `Follow ${title} live`, url }).catch(() => {})}>
          Send link
        </Button>
      )}
      <Stack direction="row" sx={{ justifyContent: 'center', gap: 1 }}>
        <Button size="small" color="inherit" onClick={() => stop('replace')} disabled={change.isPending}>Replace link</Button>
        <Button size="small" color="error" onClick={() => stop('stop')} disabled={change.isPending}>Stop sharing</Button>
      </Stack>
    </Stack>
  )
}

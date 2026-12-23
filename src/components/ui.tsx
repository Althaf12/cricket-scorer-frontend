import {
  Alert, Box, Button, Card, CardActionArea, CircularProgress, Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle,
  IconButton, Skeleton, Snackbar, Stack, Tooltip, Typography, useMediaQuery, useTheme, type SxProps, type Theme,
} from '@mui/material'
import { ArrowLeft, Pencil, Trash2, X, type LucideIcon } from 'lucide-react'
import { createContext, use, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'

/** Standard page frame: title, optional way back, actions on the right. */
export function Page({ title, back, actions, children, wide }: {
  title: string
  back?: string
  actions?: ReactNode
  children: ReactNode
  wide?: boolean
}) {
  useTitle(title)
  return (
    <Box sx={{ maxWidth: wide ? 1180 : 980, mx: 'auto', px: { xs: 2, sm: 3 }, py: { xs: 2.5, md: 4 } }}>
      {/* Wide actions move below the title on a phone instead of squeezing it */}
      <Stack direction="row" sx={{ alignItems: 'center', flexWrap: 'wrap', gap: 1, mb: 2.5, minHeight: 44 }}>
        <Stack direction="row" sx={{ alignItems: 'center', gap: 1, flex: '1 1 150px', minWidth: 0 }}>
          {back && (
            <IconButton component={Link} to={back} aria-label="Back" edge="start"><ArrowLeft /></IconButton>
          )}
          <Typography variant="h1" sx={{ flex: 1, minWidth: 0, fontSize: { xs: '1.625rem', sm: '2.125rem' }, overflowWrap: 'anywhere' }}>{title}</Typography>
        </Stack>
        {actions}
      </Stack>
      {children}
    </Box>
  )
}

export function useTitle(title: string) {
  useEffect(() => {
    document.title = `${title} · Cricket Scorer`
  }, [title])
}

export function Section({ title, action, children, sx }: { title: string; action?: ReactNode; children: ReactNode; sx?: SxProps<Theme> }) {
  return (
    <Box component="section" sx={{ mb: 4, ...sx }}>
      <Stack direction="row" sx={{ alignItems: 'center', justifyContent: 'space-between', mb: 1.5, minHeight: 34 }}>
        <Typography variant="h2">{title}</Typography>
        {action}
      </Stack>
      {children}
    </Box>
  )
}

export function Empty({ icon: Icon, title, text, action }: { icon: LucideIcon; title: string; text: string; action?: ReactNode }) {
  return (
    <Card sx={{ p: 4, textAlign: 'center', borderStyle: 'dashed' }}>
      <Box sx={{ color: 'text.secondary', mb: 1 }}><Icon size={36} strokeWidth={1.6} /></Box>
      <Typography variant="h3" component="p">{title}</Typography>
      <Typography color="text.secondary" sx={{ mt: 0.5, mb: action ? 2.5 : 0, mx: 'auto', maxWidth: 420 }}>{text}</Typography>
      {action}
    </Card>
  )
}

/** Shows placeholders while loading, an error with a retry, or the content. */
export function Loaded<T>({ query, children, rows = 3, height = 84 }: {
  query: { data: T | undefined; error: Error | null; refetch: () => unknown }
  children: (data: T) => ReactNode
  rows?: number
  height?: number
}) {
  if (query.data !== undefined) return children(query.data)
  if (query.error) {
    return (
      <Alert severity="error" action={<Button color="inherit" size="small" onClick={() => query.refetch()}>Try again</Button>}>
        {problemText(query.error)}
      </Alert>
    )
  }
  return (
    <Stack sx={{ gap: 1.5 }} aria-busy="true" aria-label="Loading">
      {Array.from({ length: rows }, (_, i) => <Skeleton key={i} variant="rounded" height={height} sx={{ borderRadius: '22px' }} />)}
    </Stack>
  )
}

export const problemText = (e: unknown) =>
  e instanceof TypeError ? 'Could not reach the server. Check your connection and try again.' : (e as Error).message

export function LinkCard({ to, children, sx }: { to: string; children: ReactNode; sx?: SxProps<Theme> }) {
  return (
    <Card sx={{ transition: 'border-color .15s', '&:hover': { borderColor: 'text.disabled' }, ...sx }}>
      <CardActionArea component={Link} to={to} sx={{ p: 2, height: '100%' }}>{children}</CardActionArea>
    </Card>
  )
}

/** A dialog on large screens, a sheet from the bottom edge on phones. */
export function Sheet({ open, onClose, title, children, actions, width = 'sm' }: {
  open: boolean
  onClose?: () => void
  title: string
  children: ReactNode
  actions?: ReactNode
  width?: 'xs' | 'sm' | 'md'
}) {
  const phone = useMediaQuery(useTheme().breakpoints.down('sm'))
  return (
    <Dialog
      open={open} onClose={onClose} fullWidth maxWidth={width} scroll="paper" aria-labelledby="sheet-title"
      slotProps={phone ? {
        container: { sx: { alignItems: 'flex-end' } },
        paper: { sx: { m: 0, width: '100%', maxWidth: 'none !important', maxHeight: '92dvh', borderRadius: '26px 26px 0 0', pb: 'env(safe-area-inset-bottom)' } },
      } : undefined}
    >
      <DialogTitle id="sheet-title" component="div" sx={{ display: 'flex', alignItems: 'center', gap: 1, pb: 1 }}>
        <Typography variant="h2" sx={{ flex: 1 }}>{title}</Typography>
        {onClose && <IconButton onClick={onClose} aria-label="Close" edge="end"><X /></IconButton>}
      </DialogTitle>
      <DialogContent sx={{ '&&': { pt: 1 } }}>{children}</DialogContent>
      {actions && <DialogActions sx={{ px: 3, pb: 2.5, pt: 1.5 }}>{actions}</DialogActions>}
    </Dialog>
  )
}

// ---- Messages and confirmations, available everywhere ----

interface Question {
  title: string
  text: string
  action: string
  danger?: boolean
}
interface Feedback {
  notify(text: string, severity?: 'success' | 'error' | 'info'): void
  /** Resolves true if the person agrees. */
  confirm(question: Question): Promise<boolean>
}
const FeedbackContext = createContext<Feedback | null>(null)

export function FeedbackProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState<{ text: string; severity: 'success' | 'error' | 'info'; id: number } | null>(null)
  const [shown, setShown] = useState(false)
  const [question, setQuestion] = useState<(Question & { answer: (yes: boolean) => void }) | null>(null)
  const [asking, setAsking] = useState(false)

  const notify = useCallback<Feedback['notify']>((text, severity = 'success') => {
    setMessage({ text, severity, id: Date.now() })
    setShown(true)
  }, [])
  const confirm = useCallback<Feedback['confirm']>((q) => new Promise((answer) => {
    setQuestion({ ...q, answer })
    setAsking(true)
  }), [])
  const feedback = useMemo(() => ({ notify, confirm }), [notify, confirm])
  const reply = (yes: boolean) => {
    question?.answer(yes)
    setAsking(false)
  }
  return (
    <FeedbackContext value={feedback}>
      {children}
      <Snackbar
        key={message?.id} open={shown} autoHideDuration={4000} anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
        onClose={(_, reason) => reason !== 'clickaway' && setShown(false)}
      >
        <Alert severity={message?.severity} variant="filled" onClose={() => setShown(false)}>{message?.text}</Alert>
      </Snackbar>
      <Dialog open={asking} onClose={() => reply(false)} maxWidth="xs" fullWidth aria-labelledby="confirm-title">
        <DialogTitle id="confirm-title" variant="h2">{question?.title}</DialogTitle>
        <DialogContent><DialogContentText>{question?.text}</DialogContentText></DialogContent>
        <DialogActions sx={{ px: 3, pb: 2.5 }}>
          <Button onClick={() => reply(false)} color="inherit">Cancel</Button>
          <Button onClick={() => reply(true)} variant="contained" color={question?.danger ? 'error' : 'primary'}>{question?.action}</Button>
        </DialogActions>
      </Dialog>
    </FeedbackContext>
  )
}

export function useFeedback(): Feedback {
  const feedback = use(FeedbackContext)
  if (!feedback) throw new Error('useFeedback needs a FeedbackProvider')
  return feedback
}

export const FullPageLoader = () => (
  <Box sx={{ minHeight: '100dvh', display: 'grid', placeItems: 'center' }}><CircularProgress aria-label="Loading" /></Box>
)

export const EditActions = ({ what, onEdit, onDelete }: { what: string; onEdit: () => void; onDelete: () => void }) => (
  <>
    <Tooltip title={`Edit ${what}`}>
      <IconButton onClick={onEdit} aria-label={`Edit ${what}`}><Pencil size={20} /></IconButton>
    </Tooltip>
    <Tooltip title={`Delete ${what}`}>
      <IconButton onClick={onDelete} aria-label={`Delete ${what}`}><Trash2 size={20} /></IconButton>
    </Tooltip>
  </>
)

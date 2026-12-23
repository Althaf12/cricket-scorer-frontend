import {
  Alert, BottomNavigation, BottomNavigationAction, Box, Button, Divider, IconButton, List, ListItemButton, ListItemIcon, ListItemText,
  Menu, MenuItem, Stack, Tooltip, Typography, useColorScheme, useMediaQuery, useTheme,
} from '@mui/material'
import { CircleUserRound, Grid2x2, House, LogIn, LogOut, Moon, Plus, Sun, Swords, Trophy, Upload, UserRound, Users, Zap } from 'lucide-react'
import { useState } from 'react'
import { Link, Outlet, useLocation } from 'react-router-dom'
import { signIn } from '../auth/auth'
import { useSession } from '../auth/SessionContext'
import { pane } from '../theme'
import { useFeedback } from './ui'

const PLACES = [
  { to: '/', label: 'Home', icon: House },
  { to: '/matches', label: 'Matches', icon: Swords },
  { to: '/teams', label: 'Teams', icon: Users },
  { to: '/players', label: 'Players', icon: UserRound },
  { to: '/tournaments', label: 'Cups', icon: Trophy },
]

export function Shell() {
  const { pathname } = useLocation()
  const { ended } = useSession()
  const desktop = useMediaQuery(useTheme().breakpoints.up('md'))
  const here = PLACES.findLast((p) => (p.to === '/' ? pathname === '/' : pathname.startsWith(p.to)))?.to ?? false
  return (
    <Box sx={{ display: { md: 'grid' }, gridTemplateColumns: '244px minmax(0, 1fr)', minHeight: '100dvh' }}>
      <Box
        component="a" href="#main"
        sx={{ position: 'absolute', left: -999, '&:focus': { left: 8, top: 8, zIndex: 2000, bgcolor: 'background.paper', p: 1 } }}
      >
        Skip to content
      </Box>
      {desktop ? (
        <Stack
          component="nav" aria-label="Main" className="no-print"
          sx={{ ...pane, position: 'sticky', top: 12, height: 'calc(100dvh - 24px)', m: 1.5, mr: 0, p: 1.5, pt: 2, borderRadius: '26px' }}
        >
          <Logo />
          <Stack sx={{ my: 2.5, gap: 1 }}>
            <Button component={Link} to="/matches/new" variant="outlined" startIcon={<Plus size={20} />}>New match</Button>
            <Button component={Link} to="/matches/quick" startIcon={<Zap size={20} />}>Quick match</Button>
          </Stack>
          <List sx={{ flex: 1, display: 'grid', alignContent: 'start', gap: 0.5 }}>
            {PLACES.map(({ to, label, icon: Icon }) => (
              <ListItemButton key={to} component={Link} to={to} selected={here === to} aria-current={here === to ? 'page' : undefined} sx={{ '&.Mui-selected': { bgcolor: 'action.selected', boxShadow: 'inset 0 1px 0 var(--glint)' } }}>
                <ListItemIcon sx={{ minWidth: 38, color: here === to ? 'primary.main' : 'inherit' }}><Icon size={21} /></ListItemIcon>
                <ListItemText primary={label} slotProps={{ primary: { sx: { fontWeight: here === to ? 600 : 500 } } }} />
              </ListItemButton>
            ))}
          </List>
          <Account row />
        </Stack>
      ) : (
        <Stack
          component="header" direction="row" className="no-print"
          sx={{
            ...pane, position: 'sticky', top: 10, zIndex: 10, alignItems: 'center', justifyContent: 'space-between', m: 1.25, mb: 0, pl: 1.75, pr: 1, height: 56, borderRadius: '999px',
          }}
        >
          <Logo />
          <Account />
        </Stack>
      )}
      <Box component="main" id="main" sx={{ minWidth: 0, pb: { xs: 'calc(92px + env(safe-area-inset-bottom))', md: 0 } }}>
        {ended && (
          <Alert severity="warning" square action={<Button color="inherit" size="small" onClick={signIn}>Sign in</Button>}>
            Your sign-in has ended. Sign in again to see and save your matches.
          </Alert>
        )}
        <Outlet />
      </Box>
      {!desktop && (
        <Box
          component="nav" aria-label="Main" className="no-print"
          sx={{ ...pane, position: 'fixed', insetInline: 10, bottom: 'calc(10px + env(safe-area-inset-bottom))', zIndex: 10, px: 0.75, borderRadius: '999px' }}
        >
          <BottomNavigation showLabels value={here} sx={{ bgcolor: 'transparent', height: 64 }}>
            {PLACES.map(({ to, label, icon: Icon }) => (
              <BottomNavigationAction
                key={to} component={Link} to={to} value={to} label={label} icon={<Icon size={22} />}
                aria-current={here === to ? 'page' : undefined} sx={{ minWidth: 0, gap: 0.5, '& .MuiBottomNavigationAction-label': { fontSize: '0.72rem !important', fontWeight: 500 } }}
              />
            ))}
          </BottomNavigation>
        </Box>
      )}
    </Box>
  )
}

export function Logo() {
  return (
    <Stack component={Link} to="/" direction="row" sx={{ alignItems: 'center', gap: 1.25, color: 'text.primary', textDecoration: 'none' }}>
      <Box component="img" src="/logo.webp" alt="" sx={{ width: 34, height: 34 }} />
      <Typography variant="h3" component="span" sx={{ fontSize: 17, fontWeight: 700, whiteSpace: 'nowrap' }}>Cricket Scorer</Typography>
    </Stack>
  )
}

export function ThemeToggle() {
  const { mode, systemMode, setMode } = useColorScheme()
  const dark = (mode === 'system' ? systemMode : mode) !== 'light'
  const label = dark ? 'Use light theme' : 'Use dark theme'
  return (
    <Tooltip title={label}>
      <IconButton onClick={() => setMode(dark ? 'light' : 'dark')} aria-label={label}>{dark ? <Sun size={21} /> : <Moon size={21} />}</IconButton>
    </Tooltip>
  )
}

function Account({ row }: { row?: boolean }) {
  const { user, leave } = useSession()
  const { notify } = useFeedback()
  const [anchor, setAnchor] = useState<HTMLElement | null>(null)
  const close = () => setAnchor(null)
  if (!user) {
    return (
      <Stack direction="row" sx={{ alignItems: 'center', gap: 0.5, justifyContent: 'space-between' }}>
        <Button onClick={signIn} size="small" startIcon={<LogIn size={18} />} variant={row ? 'outlined' : 'text'}>Sign in</Button>
        <ThemeToggle />
      </Stack>
    )
  }
  return (
    <Stack direction="row" sx={{ alignItems: 'center', gap: 0.5 }}>
      {row ? (
        <Button color="inherit" onClick={(e) => setAnchor(e.currentTarget)} startIcon={<CircleUserRound size={20} />} sx={{ flex: 1, justifyContent: 'flex-start', minWidth: 0 }}>
          <Box component="span" sx={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{user.username}</Box>
        </Button>
      ) : (
        <IconButton onClick={(e) => setAnchor(e.currentTarget)} aria-label="Account"><CircleUserRound size={22} /></IconButton>
      )}
      <ThemeToggle />
      <Menu anchorEl={anchor} open={!!anchor} onClose={close}>
        <Typography sx={{ px: 2, pb: 1, fontWeight: 500 }}>{user.username}</Typography>
        <Divider />
        <MenuItem component={Link} to="/import" onClick={close}><ListItemIcon><Upload size={18} /></ListItemIcon>Import from this device</MenuItem>
        <MenuItem component="a" href={import.meta.env.VITE_MAIN_SITE_URL}><ListItemIcon><Grid2x2 size={18} /></ListItemIcon>All Eternivity apps</MenuItem>
        <MenuItem
          onClick={() => {
            close()
            leave().catch(() => notify('Could not sign out. Check your connection.', 'error'))
          }}
        >
          <ListItemIcon><LogOut size={18} /></ListItemIcon>Sign out
        </MenuItem>
      </Menu>
    </Stack>
  )
}

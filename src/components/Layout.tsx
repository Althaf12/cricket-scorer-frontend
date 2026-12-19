import React from 'react';
import { Box, AppBar, Toolbar, Typography, Drawer, List, ListItemButton, ListItemText, CssBaseline, Button, IconButton, useMediaQuery } from '@mui/material';
import { useTheme } from '@mui/material/styles';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

// Placeholder for responsive navigation logic (Sidebar on desktop, compact header on mobile)
const Navigation = () => {
  const [open, setOpen] = React.useState(false);
  const narrow = useMediaQuery('(max-width:640px)');
  const drawer = (
    <Box sx={{ width: 240, p: 2 }}>
      <Typography variant="h6" gutterBottom>Eternivity Cricket</Typography>
      <List>
        <ListItemButton component={Link} to="/" onClick={() => setOpen(false)}><ListItemText primary="Dashboard" /></ListItemButton>
        <ListItemButton component={Link} to="/teams" onClick={() => setOpen(false)}><ListItemText primary="Teams" /></ListItemButton>
        <ListItemButton component={Link} to="/players" onClick={() => setOpen(false)}><ListItemText primary="Players" /></ListItemButton>
        <ListItemButton component={Link} to="/tournaments" onClick={() => setOpen(false)}><ListItemText primary="Tournaments" /></ListItemButton>
        <ListItemButton component={Link} to="/matches/new" onClick={() => setOpen(false)}><ListItemText primary="New Match" /></ListItemButton>
        <ListItemButton component={Link} to="/matches" onClick={() => setOpen(false)}><ListItemText primary="Match History" /></ListItemButton>
        <ListItemButton component={Link} to="/sync" onClick={() => setOpen(false)}><ListItemText primary="Sync local data" /></ListItemButton>
      </List>
    </Box>
  );
  return (
    <Box sx={{ display: 'flex', flexGrow: 1 }}>
      {narrow
        ? <IconButton aria-label="Open navigation" onClick={() => setOpen(true)} sx={{ position: 'fixed', left: 8, top: 64, zIndex: 1200 }}><Typography>Menu</Typography></IconButton>
        : <Drawer variant="permanent" sx={{ width: 240, '& .MuiDrawer-paper': { width: 240, mt: '64px' } }}>{drawer}</Drawer>}
      <Drawer open={open} onClose={() => setOpen(false)}>{drawer}</Drawer>
      <Box component="main" sx={{ flexGrow: 1 }} />
    </Box>
  );
};

const Layout: React.FC<React.PropsWithChildren> = ({ children }) => {
  const { session, handleLogin, handleLogout } = useAuth();
  return (
    <React.Fragment>
      <CssBaseline />
      <AppBar position="fixed" sx={{ zIndex: (theme) => theme.zIndex.drawer + 1 }}>
        <Toolbar>
          <Typography sx={{ flexGrow: 1 }}>Eternivity Cricket</Typography>
          {session.isGuest
            ? <Button color="inherit" onClick={handleLogin}>Sign in</Button>
            : <Button color="inherit" onClick={handleLogout}>Sign out</Button>}
        </Toolbar>
      </AppBar>
      <Navigation />
      {children}
    </React.Fragment>
  );
};

export default Layout;
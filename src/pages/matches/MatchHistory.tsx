// src/pages/matches/MatchHistory.tsx
import React, { useMemo, useState } from 'react';
import { Box, Button, List, ListItem, ListItemText, MenuItem, TextField, Typography } from '@mui/material';
import { useAuth } from '../../context/AuthContext.tsx';

const MatchHistory: React.FC = () => {
  const { session } = useAuth();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('All');
  const matches = [
    { id: 'm-1', title: 'Local Club Cup Final', status: 'Completed', format: 'T20', date: '2026-12-18' },
    { id: 'm-2', title: 'Eternity League 2026', status: 'Ongoing', format: 'T10', date: '2026-12-19' },
    { id: 'm-3', title: 'Abandoned Test Match', status: 'Abandoned', format: 'Test', date: '2026-12-10' },
  ];
  const filtered = useMemo(() => matches.filter((match) =>
    (status === 'All' || match.status === status)
    && match.title.toLowerCase().includes(search.toLowerCase())
  ), [matches, search, status]);

  return (
    <Box sx={{ p: { xs: 2, md: 4 } }}>
      <Typography variant="h4" gutterBottom>Match History</Typography>
      <Box sx={{ display: 'flex', gap: 2, mb: 3, flexWrap: 'wrap' }}>
        <TextField label="Search" value={search} onChange={(event) => setSearch(event.target.value)} />
        <TextField select label="Status" value={status} onChange={(event) => setStatus(event.target.value)} sx={{ minWidth: 160 }}>
          {['All', 'Ongoing', 'Completed', 'Abandoned'].map((value) => <MenuItem key={value} value={value}>{value}</MenuItem>)}
        </TextField>
      </Box>
      {filtered.length === 0 && <Typography color="text.secondary">No matches match these filters.</Typography>}
      <List>
        {filtered.map((match) => (
          <ListItem key={match.id} divider secondaryAction={<Button size="small">View scorecard</Button>}>
            <ListItemText primary={match.title} secondary={`${match.status} · ${match.format} · ${match.date}`} />
          </ListItem>
        ))}
      </List>
      <Typography variant="body2" sx={{ mt: 4 }}>
        {session.isGuest ? 'Viewing local match history (IndexedDB).' : 'Viewing shared match history (MySQL).'}
      </Typography>
    </Box>
  );
};

export default MatchHistory;
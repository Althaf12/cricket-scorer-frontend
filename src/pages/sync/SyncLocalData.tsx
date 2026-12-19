import React, { useEffect, useState } from 'react';
import { Alert, Box, Button, Checkbox, FormControlLabel, MenuItem, Stack, TextField, Typography } from '@mui/material';
import { getLocalTeams, getLocalPlayers, getLocalTournaments, getLocalMatches } from '../../services/IndexedDBService';
import { remoteApiAdapter } from '../../services/RemoteApiAdapter';
import { pending } from '../../services/syncService';
import { useAuth } from '../../context/AuthContext';

const SyncLocalData: React.FC = () => {
  const { session } = useAuth();
  const [counts, setCounts] = useState({ teams: 0, players: 0, tournaments: 0, matches: 0 });
  const [selected, setSelected] = useState({ teams: true, players: true, tournaments: false, matches: false });
  const [message, setMessage] = useState('');
  const [queueCount, setQueueCount] = useState(0);
  const [conflictPolicy, setConflictPolicy] = useState<'skip' | 'replace' | 'create'>('skip');
  const [duplicateCounts, setDuplicateCounts] = useState({ teams: 0, players: 0, tournaments: 0 });
  const [previewReady, setPreviewReady] = useState(false);

  useEffect(() => {
    Promise.all([getLocalTeams(), getLocalPlayers(), getLocalTournaments(), getLocalMatches(), pending()]).then(([teams, players, tournaments, matches, queue]) => {
      setCounts({ teams: teams.length, players: players.length, tournaments: tournaments.length, matches: matches.length });
      setQueueCount(queue.length);
    });
  }, []);

  const previewDuplicates = async () => {
    if (session.isGuest) {
      setMessage('Sign in before previewing cloud duplicates.');
      return;
    }
    const [cloudTeams, cloudPlayers, cloudTournaments, localTeams, localPlayers, localTournaments] = await Promise.all([
      remoteApiAdapter.teams.list() as Promise<any[]>,
      remoteApiAdapter.players.list() as Promise<any[]>,
      remoteApiAdapter.tournaments.list() as Promise<any[]>,
      getLocalTeams(),
      getLocalPlayers(),
      getLocalTournaments(),
    ]);
    setDuplicateCounts({
      teams: localTeams.filter((item) => cloudTeams.some((cloud) => (cloud.name || '').toLowerCase() === item.name.toLowerCase())).length,
      players: localPlayers.filter((item) => cloudPlayers.some((cloud) => (cloud.fullName || '').toLowerCase() === item.fullName.toLowerCase())).length,
      tournaments: localTournaments.filter((item) => cloudTournaments.some((cloud) => (cloud.name || '').toLowerCase() === item.name.toLowerCase())).length,
    });
    setPreviewReady(true);
  };

  const importSelected = async () => {
    if (session.isGuest) {
      setMessage('Sign in before importing local data into Eternivity cloud storage.');
      return;
    }
    try {
      const failures: string[] = [];
      if (selected.teams) {
        for (const team of await getLocalTeams()) {
          try {
            const cloudTeams = await remoteApiAdapter.teams.list() as any[];
            const duplicate = cloudTeams.find((cloud) => (cloud.name || '').toLowerCase() === team.name.toLowerCase());
            if (duplicate && conflictPolicy === 'skip') continue;
            if (duplicate && conflictPolicy === 'replace') await remoteApiAdapter.teams.update(duplicate.id, team);
            else await remoteApiAdapter.teams.create(team);
          } catch (error) { failures.push(`Team ${team.name}`); }
        }
      }
      if (selected.players) {
        for (const player of await getLocalPlayers()) {
          try {
            const cloudPlayers = await remoteApiAdapter.players.list() as any[];
            const duplicate = cloudPlayers.find((cloud) => (cloud.fullName || '').toLowerCase() === player.fullName.toLowerCase());
            if (!duplicate || conflictPolicy !== 'skip') await remoteApiAdapter.players.create(player);
          } catch (error) { failures.push(`Player ${player.fullName}`); }
        }
      }
      if (selected.tournaments) {
        for (const tournament of await getLocalTournaments()) {
          try {
            const cloudTournaments = await remoteApiAdapter.tournaments.list() as any[];
            const duplicate = cloudTournaments.find((cloud) => (cloud.name || '').toLowerCase() === tournament.name.toLowerCase());
            if (!duplicate || conflictPolicy !== 'skip') await remoteApiAdapter.tournaments.create(tournament);
          } catch (error) { failures.push(`Tournament ${tournament.name}`); }
        }
      }
      if (selected.matches) {
        for (const match of await getLocalMatches()) {
          try {
            await remoteApiAdapter.matches.create(match);
          } catch (error) {
            failures.push(`Match ${match.id}`);
          }
        }
      }
      setMessage(failures.length ? `Partial import completed. Failed: ${failures.join(', ')}` : 'Selected local data was submitted for cloud import.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Import failed.');
    }
  };

  return (
    <Box sx={{ p: { xs: 2, md: 4 } }}>
      <Typography variant="h4" gutterBottom>Synchronise local data</Typography>
      <Typography color="text.secondary" paragraph>
        Guest data is never uploaded automatically. Choose exactly what to submit.
      </Typography>
      {session.isGuest && <Alert severity="info" sx={{ mb: 2 }}>Sign in to import local data. Local scoring remains available without login.</Alert>}
      <Stack>
        <FormControlLabel control={<Checkbox checked={selected.teams} onChange={(event) => setSelected({ ...selected, teams: event.target.checked })} />} label={`Teams (${counts.teams})`} />
        <FormControlLabel control={<Checkbox checked={selected.players} onChange={(event) => setSelected({ ...selected, players: event.target.checked })} />} label={`Players (${counts.players})`} />
        <FormControlLabel control={<Checkbox checked={selected.tournaments} onChange={(event) => setSelected({ ...selected, tournaments: event.target.checked })} />} label={`Tournaments (${counts.tournaments})`} />
        <FormControlLabel control={<Checkbox checked={selected.matches} onChange={(event) => setSelected({ ...selected, matches: event.target.checked })} />} label={`Matches (${counts.matches})`} />
      </Stack>
      <TextField select label="Duplicate conflict policy" value={conflictPolicy} onChange={(event) => setConflictPolicy(event.target.value as 'skip' | 'replace' | 'create')} sx={{ mt: 2, minWidth: 240 }}>
        <MenuItem value="skip">Skip duplicates</MenuItem>
        <MenuItem value="replace">Replace matching team (teams only)</MenuItem>
        <MenuItem value="create">Create explicitly despite duplicates</MenuItem>
      </TextField>
      <Stack direction="row" gap={1} sx={{ mt: 2 }}>
        <Button variant="outlined" disabled={session.isGuest} onClick={previewDuplicates}>Preview duplicates</Button>
        <Button variant="contained" disabled={session.isGuest} onClick={importSelected}>Import selected data</Button>
      </Stack>
      {previewReady && <Alert severity="info" sx={{ mt: 2 }}>Duplicates: teams {duplicateCounts.teams}, players {duplicateCounts.players}, tournaments {duplicateCounts.tournaments}. Review the policy before importing.</Alert>}
      {queueCount > 0 && <Typography sx={{ mt: 2 }}>Pending sync queue entries: {queueCount}</Typography>}
      {message && <Alert sx={{ mt: 2 }} severity={message.startsWith('Partial') ? 'warning' : 'info'}>{message}</Alert>}
    </Box>
  );
};

export default SyncLocalData;

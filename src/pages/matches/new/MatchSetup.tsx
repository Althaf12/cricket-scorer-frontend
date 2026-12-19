import { Team, Player, Tournament } from '../../../types/data.ts';
import { getLocalTeams, getLocalPlayers, getLocalTournaments } from '../../../services/dataService.ts';
import React, { useState, useEffect } from 'react';
import { Box, Typography, Button, Select, MenuItem, FormControl, InputLabel } from '@mui/material';

const MatchSetup: React.FC = () => {
  const [teams, setTeams] = useState<Team[]>([]);
  const [players, setPlayers] = useState<Player[]>([]);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [selectedTeamAId, setSelectedTeamAId] = useState<string | null>(null);
  const [selectedTeamBId, setSelectedTeamBId] = useState<string | null>(null);
  const [matchFormat, setMatchFormat] = useState<'League' | 'Knockout' | 'Group stage followed by knockout' | 'Custom'>('League');
  const [overs, setOvers] = useState<number>(20);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadData = async () => {
      try {
        const t = await getLocalTeams();
        const p = await getLocalPlayers();
        const tu = await getLocalTournaments();
        setTeams(t);
        setPlayers(p);
        setTournaments(tu);
      } catch (error) {
        console.error("Failed to load data:", error);
      } finally {
        setLoading(false);
      }
    };
    loadData();
  }, []);

  const handleSaveMatch = async () => {
    if (!selectedTeamAId || !selectedTeamBId) {
      alert("Please select both teams.");
      return;
    }
    // Placeholder for Match creation logic using dataService.createMatch
    console.log("Saving match setup...");
    // const newMatch = await createMatch({ /* ... match config ... */ });
    alert("Match setup saved locally (mock).");
  };

  if (loading) {
    return <Typography>Loading data...</Typography>;
  }

  return (
    <Box sx={{ p: 4 }}>
      <Typography variant="h4" gutterBottom>
        Match Setup
      </Typography>
      <Typography variant="body1" paragraph>
        Define match parameters for local scoring.
      </Typography>

      {/* Team Selection */}
      <Box sx={{ display: 'flex', gap: 3, mb: 3 }}>
        <FormControl fullWidth>
          <InputLabel>Team A</InputLabel>
          <Select value={selectedTeamAId || ''} onChange={(e) => setSelectedTeamAId(e.target.value)} label="Team A">
            {teams.map(team => <MenuItem key={team.id} value={team.id}>{team.name}</MenuItem>)}
          </Select>
        </FormControl>
        <FormControl fullWidth>
          <InputLabel>Team B</InputLabel>
          <Select value={selectedTeamBId || ''} onChange={(e) => setSelectedTeamBId(e.target.value)} label="Team B">
            {teams.map(team => <MenuItem key={team.id} value={team.id}>{team.name}</MenuItem>)}
          </Select>
        </FormControl>
      </Box>

      {/* Match Parameters */}
      <Box sx={{ display: 'flex', gap: 3, mb: 3 }}>
        <FormControl fullWidth>
          <InputLabel>Format</InputLabel>
          <Select value={matchFormat} onChange={(e) => setMatchFormat(e.target.value as any)} label="Format">
            <MenuItem value="League">League</MenuItem>
            <MenuItem value="Knockout">Knockout</MenuItem>
            <MenuItem value="Group stage followed by knockout">Group stage followed by knockout</MenuItem>
            <MenuItem value="Custom">Custom</MenuItem>
          </Select>
        </FormControl>
        <FormControl fullWidth>
          <InputLabel>Overs per Innings</InputLabel>
          <Select value={overs} onChange={(e) => setOvers(Number(e.target.value))} label="Overs per Innings">
            {[10, 20, 5].map(o => <MenuItem key={o} value={o}>{o}</MenuItem>)}
          </Select>
        </FormControl>
      </Box>

      <Button variant="contained" onClick={handleSaveMatch}>Save Match</Button>
      <Typography variant="body2" sx={{ mt: 3 }}>
        Local setup mode (IndexedDB).
      </Typography>
    </Box>
  );
};

export default MatchSetup;
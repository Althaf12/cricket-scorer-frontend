// src/pages/players/PlayerDetails.tsx
import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { Box, Typography, Button, CircularProgress, List, ListItem, ListItemText } from '@mui/material';
import { dataService } from '../../services/dataService.ts';
import { Player, Team } from '../../types/data.ts';
import { downloadCsv, printScorecard } from '../../services/exportService';

const PlayerDetails: React.FC = () => {
  const { playerId } = useParams<{ playerId: string }>();
  const [player, setPlayer] = useState<Player | null>(null);
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (playerId) {
      const loadPlayerData = async () => {
        try {
          // In a real scenario, we'd fetch player by ID. Using mock service for now.
          const allPlayers = await dataService.getPlayers();
          const foundPlayer = allPlayers.find(p => p.id === playerId);
          setPlayer(foundPlayer || null);

          // Fetch all teams to link players
          const allTeams = await dataService.getTeams();
          setTeams(allTeams);
        } catch (error) {
          console.error("Failed to load player data:", error);
        } finally {
          setLoading(false);
        }
      };
      loadPlayerData();
    }
  }, [playerId]);

  if (loading) {
    return <CircularProgress sx={{ p: 4 }} />;
  }

  if (!player) {
    return <Typography sx={{ p: 4 }}>Player not found.</Typography>;
  }

  return (
    <Box sx={{ p: 4 }}>
      <Typography variant="h4" gutterBottom>{player.fullName} ({player.displayName})</Typography>
      <Typography variant="body1" mb={3}>Role: {player.primaryRole} | Jersey: {player.jerseyNumber}</Typography>
      
      <Button variant="outlined" sx={{ mb: 3 }}>Edit Player Details</Button>
      <Button variant="outlined" sx={{ mb: 3, ml: 1 }} onClick={printScorecard}>Print / PDF</Button>
      <Button variant="outlined" sx={{ mb: 3, ml: 1 }} onClick={() => downloadCsv(`player-${player.id}-statistics.csv`, [{
        player: player.fullName,
        role: player.primaryRole,
        matches: 0,
        innings: 0,
        runs: 0,
        wickets: 0,
        highestScore: 0,
      }])}>Export statistics CSV</Button>

      <Typography variant="h5" sx={{ mt: 2 }}>Statistics</Typography>
      <Typography color="text.secondary">
        Match-derived statistics require delivery/match projection data; denominators and averages are withheld where no dismissals or innings are available.
      </Typography>
      
      <Typography variant="h5" sx={{ mt: 4 }}>Teams ({teams.filter(t => t.players.includes(player.id)).length})</Typography>
      <Button variant="contained" sx={{ mb: 3 }}>Add Player to Team</Button>

      <List sx={{ mt: 2 }}>
        {teams.map((team) => (
          <ListItem key={team.id}>
            <ListItemText
              primary={team.name}
              secondary={`Short Name: ${team.shortName}`}
            />
            {/* Logic to add/remove player from team would go here */}
          </ListItem>
        ))}
      </List>
    </Box>
  );
};

export default PlayerDetails;
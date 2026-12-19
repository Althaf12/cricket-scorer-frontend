// src/pages/teams/TeamDetails.tsx
import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { Box, Typography, Button, CircularProgress, List, ListItem, ListItemText } from '@mui/material';
import { dataService } from '../../services/dataService.ts';
import { Team, Player } from '../../types/data.ts';

const TeamDetails: React.FC = () => {
  const { teamId } = useParams<{ teamId: string }>();
  const [team, setTeam] = useState<Team | null>(null);
  const [players, setPlayers] = useState<Player[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (teamId) {
      const loadTeamData = async () => {
        try {
          // In a real scenario, we'd fetch team by ID. Using mock service for now.
          const allTeams = await dataService.getTeams();
          const foundTeam = allTeams.find(t => t.id === teamId);
          setTeam(foundTeam || null);

          // Fetch all players to link them
          const allPlayers = await dataService.getPlayers();
          setPlayers(allPlayers);
        } catch (error) {
          console.error("Failed to load team data:", error);
        } finally {
          setLoading(false);
        }
      };
      loadTeamData();
    }
  }, [teamId]);

  if (loading) {
    return <CircularProgress sx={{ p: 4 }} />;
  }

  if (!team) {
    return <Typography sx={{ p: 4 }}>Team not found.</Typography>;
  }

  return (
    <Box sx={{ p: 4 }}>
      <Typography variant="h4" gutterBottom>{team.name} ({team.shortName})</Typography>
      <Typography variant="body1" mb={3}>{team.description}</Typography>
      
      <Button variant="outlined" sx={{ mb: 3 }}>Edit Team Details</Button>
      
      <Typography variant="h5" sx={{ mt: 4 }}>Team Players ({team.players.length})</Typography>
      <Button variant="contained" sx={{ mb: 3 }} onClick={() => alert("Implement Add Player to Team logic here.")}>Add Player to Team</Button>

      <List sx={{ mt: 2 }}>
        {players.map((player) => (
          <ListItem key={player.id}>
            <ListItemText
              primary={player.fullName}
              secondary={`Role: ${player.primaryRole} | Jersey: ${player.jerseyNumber}`}
            />
            {/* Logic to add/remove player from team would go here */}
          </ListItem>
        ))}
      </List>
    </Box>
  );
};

export default TeamDetails;
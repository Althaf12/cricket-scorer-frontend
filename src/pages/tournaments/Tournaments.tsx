// src/pages/tournaments/Tournaments.tsx
import React, { useState, useEffect } from 'react';
import { Box, Typography, Button, List, ListItem, ListItemText, CircularProgress } from '@mui/material';
import { useAuth } from '../../context/AuthContext.tsx';
import { useNavigate } from 'react-router-dom';
import { dataService } from '../../services/dataService.ts';
import { Tournament } from '../../types/data.ts';

const Tournaments: React.FC = () => {
  const { session } = useAuth();
  const navigate = useNavigate();
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchTournaments = async () => {
      try {
        // Pass isLocal flag based on guest status
        const data = await dataService.getTournaments(session.isGuest);
        setTournaments(data);
      } catch (error) {
        console.error("Failed to fetch tournaments:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchTournaments();
  }, [session.isGuest]); // Depend on session status

  const handleCreateTournament = async () => {
    const tournamentName = prompt("Enter new tournament name:");
    if (tournamentName) {
      try {
        // Create a minimal tournament object for the mock service, ensuring sync metadata
        const newTournament = await dataService.createTournament(tournamentName, session.isGuest);
        setTournaments(prev => [...prev, newTournament]);
      } catch (error) {
        console.error("Failed to create tournament:", error);
      }
    }
  };

  return (
    <Box sx={{ p: 4 }}>
      <Typography variant="h4" gutterBottom>
        Tournaments
      </Typography>
      <Button variant="contained" onClick={handleCreateTournament}>Create New Tournament</Button>
      {loading ? (
        <CircularProgress sx={{ mt: 3 }} />
      ) : (
        <List sx={{ mt: 3 }}>
          {tournaments.map((tournament) => (
            <ListItem key={tournament.id}>
              <ListItemText
                primary={tournament.name}
                secondary={`Teams: ${tournament.teams}`}
              />
              <Button size="small" onClick={() => navigate(`/tournaments/${tournament.id}`)}>View Details</Button>
            </ListItem>
          ))}
        </List>
      )}
      <Typography variant="body2" sx={{ mt: 4 }}>
        {session.isGuest ? 'Managing local tournament data (IndexedDB mock).' : 'Managing shared tournament data via Eternivity SSO (MySQL mock).'}
      </Typography>
    </Box>
  );
};

export default Tournaments;
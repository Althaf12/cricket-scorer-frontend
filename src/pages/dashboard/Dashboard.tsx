// src/pages/dashboard/Dashboard.tsx
import React, { useState, useEffect } from 'react';
import { Box, Typography, Button, Grid } from '@mui/material';
import { useAuth } from '../../context/AuthContext.tsx';
import { useNavigate } from 'react-router-dom';
import { dataService } from '../../services/dataService.ts';

const Dashboard: React.FC = () => {
  const { session } = useAuth();
  const navigate = useNavigate();
  const [teams, setTeams] = useState<any[]>([]); // Use generic type for mock data
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchTeams = async () => {
      try {
        const data = await dataService.getTeams();
        setTeams(data);
      } catch (error) {
        console.error("Failed to fetch teams:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchTeams();
  }, []);

  return (
    <Box sx={{ p: 4 }}>
      <Typography variant="h4" gutterBottom>
        Eternivity Cricket Scorer Dashboard
      </Typography>
      <Typography variant="body1" paragraph>
        Welcome! {session.isGuest ? 'You are in Guest Mode. Manage local data.' : `Welcome back, ${session.user?.username || 'User'}! Cloud synchronization is available.`}
      </Typography>

      <Grid container spacing={3} mt={2}>
        <Grid item xs={12} sm={6} md={4}>
          <Box sx={{ p: 2, border: '1px solid #ccc', borderRadius: 2 }}>
            <Typography variant="h6">My Teams ({teams.length})</Typography>
            <Button variant="contained" onClick={() => navigate('/teams')}>View Teams</Button>
          </Box>
        </Grid>
        <Grid item xs={12} sm={6} md={4}>
          <Box sx={{ p: 2, border: '1px solid #ccc', borderRadius: 2 }}>
            <Typography variant="h6">My Tournaments</Typography>
            <Button variant="contained" onClick={() => navigate('/tournaments')}>View Tournaments</Button>
          </Box>
        </Grid>
        <Grid item xs={12} sm={6} md={4}>
          <Box sx={{ p: 2, border: '1px solid #ccc', borderRadius: 2 }}>
            <Typography variant="h6">Create New Match</Typography>
            <Button variant="contained" onClick={() => navigate('/matches/new')}>Start Match</Button>
          </Box>
        </Grid>
      </Grid>

      <Box sx={{ mt: 4, p: 2, borderTop: '1px solid #eee' }}>
        <Typography variant="subtitle1">Local Storage Status:</Typography>
        <Typography variant="body2">{session.isGuest ? 'Local data is active (IndexedDB mock).' : 'Cloud sync available (MySQL mock).'}</Typography>
        {session.isAuthChecked && !session.isGuest && (
          <Button variant="outlined" onClick={() => console.log('Syncing...')}>Synchronize Data</Button>
        )}
      </Box>
    </Box>
  );
};

export default Dashboard;
// src/pages/players/Players.tsx
import React, { useState, useEffect } from 'react';
import { Box, Typography, Button, List, ListItem, ListItemText, CircularProgress, Dialog, DialogActions, DialogContent, DialogTitle, TextField } from '@mui/material';
import { useAuth } from '../../context/AuthContext.tsx';
import { useNavigate } from 'react-router-dom';
import { dataService } from '../../services/dataService.ts';
import { Player } from '../../types/data.ts';
import { downloadCsv } from '../../services/exportService';

const Players: React.FC = () => {
  const { session } = useAuth();
  const navigate = useNavigate();
  const [players, setPlayers] = useState<Player[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingPlayer, setEditingPlayer] = useState<Player | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<Player | null>(null);

  useEffect(() => {
    const fetchPlayers = async () => {
      try {
        // Pass isLocal flag based on guest status
        const data = await dataService.getPlayers(session.isGuest);
        setPlayers(data);
      } catch (error) {
        console.error("Failed to fetch players:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchPlayers();
  }, [session.isGuest]); // Depend on session status

  const handleAddPlayer = async () => {
    // Simplified input for demonstration, full form needed for production
    const fullName = prompt("Enter player full name:");
    const displayName = prompt("Enter display name:");
    const role = prompt("Enter primary role (Batter/Bowler/All-rounder/Wicketkeeper):");
    const battingStyle = prompt("Enter batting style (Right-hand/Left-hand):");
    const bowlingStyle = prompt("Enter bowling style (e.g., Right-arm fast):");
    
    if (fullName && displayName && role && battingStyle && bowlingStyle) {
      // Create a minimal player object for the mock service, ensuring sync metadata
      const newPlayer: Player = { 
        id: `player-${Date.now()}`, 
        fullName, 
        displayName, 
        profileImageUrl: undefined, 
        battingStyle, 
        bowlingStyle, 
        primaryRole: role as Player['primaryRole'], 
        jerseyNumber: 1, // Placeholder
        dateOfBirth: undefined, 
        notes: undefined, 
        isDeleted: false, 
        isLocal: session.isGuest, 
        ownerUserId: session.isGuest ? 'guest-user' : session.userId 
      };
      try {
        const createdPlayer = await dataService.addPlayer(newPlayer, session.isGuest);
        setPlayers(prev => [...prev, createdPlayer]);
      } catch (error) {
        console.error("Failed to add player:", error);
      }
    }
  };

  const handleEditPlayer = (player: Player) => {
    setEditingPlayer(player);
  };

  const handleSavePlayer = async () => {
    if (editingPlayer) {
      try {
        // Pass isLocal flag
        const updatedPlayer = await dataService.updatePlayer(editingPlayer, editingPlayer.isLocal);
        setPlayers(prev => prev.map(p => p.id === updatedPlayer.id ? updatedPlayer : p));
        setEditingPlayer(null);
      } catch (error) {
        console.error("Failed to update player:", error);
      }
    }
  };

  const handleDeletePlayer = (player: Player) => {
    setDeleteConfirm(player);
  };

  const handleConfirmDelete = async () => {
    if (deleteConfirm) {
      try {
        // Pass isLocal flag
        await dataService.deletePlayer(deleteConfirm.id, deleteConfirm.isLocal);
        setPlayers(prev => prev.filter(p => p.id !== deleteConfirm.id));
        setDeleteConfirm(null);
      } catch (error) {
        console.error("Failed to delete player:", error);
      }
    }
  };

  return (
    <Box sx={{ p: 4 }}>
      <Typography variant="h4" gutterBottom>
        Players
      </Typography>
      <Button variant="outlined" sx={{ mb: 2 }} onClick={() => downloadCsv('players.csv', players.map((player) => ({
        id: player.id,
        name: player.fullName,
        displayName: player.displayName,
        role: player.primaryRole,
        battingStyle: player.battingStyle,
        bowlingStyle: player.bowlingStyle,
        jerseyNumber: player.jerseyNumber,
      })))}>Export players CSV</Button>
      <Button variant="contained" onClick={handleAddPlayer} sx={{ mb: 3 }}>Add Player</Button>
      {loading ? (
        <CircularProgress sx={{ mt: 3 }} />
      ) : (
        <List sx={{ mt: 3 }}>
          {players.map((player) => (
            <ListItem key={player.id}>
              <ListItemText
                primary={player.fullName}
                secondary={`Role: ${player.primaryRole} | Display: ${player.displayName}`}
              />
              <Button size="small" onClick={() => handleEditPlayer(player)}>Edit</Button>
              <Button size="small" onClick={() => handleDeletePlayer(player)}>Delete</Button>
              <Button size="small" onClick={() => navigate(`/players/${player.id}`)}>Details</Button>
            </ListItem>
          ))}
        </List>
      )}
      <Dialog open={!!editingPlayer} onClose={() => setEditingPlayer(null)}>
        <DialogTitle>Edit Player</DialogTitle>
        <DialogContent>
          <Form 
            title="Edit Player Details" 
            description="Update player's full name, display name, role, and styles." 
            onSubmit={(data) => { 
              // In a real app, data would be merged into editingPlayer and saved 
              setEditingPlayer({...editingPlayer, ...data}); 
            }} 
            isLoading={false} 
          >
            {/* Input fields for fullName, displayName, primaryRole, battingStyle, bowlingStyle would go here, bound to editingPlayer state */}
            <TextField autoFocus margin="dense" label="Full Name" fullWidth value={editingPlayer?.fullName || ''} onChange={(e) => setEditingPlayer({...editingPlayer, fullName: e.target.value})} />
            <TextField margin="dense" label="Display Name" fullWidth value={editingPlayer?.displayName || ''} onChange={(e) => setEditingPlayer({...editingPlayer, displayName: e.target.value})} />
            <TextField margin="dense" label="Primary Role" fullWidth value={editingPlayer?.primaryRole || ''} onChange={(e) => setEditingPlayer({...editingPlayer, primaryRole: e.target.value as Player['primaryRole']})} />
            <TextField margin="dense" label="Batting Style" fullWidth value={editingPlayer?.battingStyle || ''} onChange={(e) => setEditingPlayer({...editingPlayer, battingStyle: e.target.value as Player['battingStyle']})} />
            <TextField margin="dense" label="Bowling Style" fullWidth value={editingPlayer?.bowlingStyle || ''} onChange={(e) => setEditingPlayer({...editingPlayer, bowlingStyle: e.target.value as Player['bowlingStyle']})} />
            <TextField margin="dense" label="Jersey Number" fullWidth value={editingPlayer?.jerseyNumber?.toString() || ''} onChange={(e) => setEditingPlayer({...editingPlayer, jerseyNumber: parseInt(e.target.value) || 0})} />
          </Form>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditingPlayer(null)}>Cancel</Button>
          <Button onClick={handleSavePlayer}>Save</Button>
        </DialogActions>
      </Dialog>
      <Dialog open={!!deleteConfirm} onClose={() => setDeleteConfirm(null)}>
        <DialogTitle>Confirm Deletion</DialogTitle>
        <DialogContent>
          <p>Are you sure you want to delete the player: {deleteConfirm?.fullName}?</p>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteConfirm(null)}>Cancel</Button>
          <Button color="error" onClick={handleConfirmDelete}>Delete</Button>
        </DialogActions>
      </Dialog>
      <Typography variant="body2" sx={{ mt: 4 }}>
        {session.isGuest ? 'Managing local player data (IndexedDB mock).' : 'Managing shared player data via Eternivity SSO (MySQL mock).'}
      </Typography>
    </Box>
  );

  return (
    <Box sx={{ p: 4 }}>
      <Typography variant="h4" gutterBottom>
        Players
      </Typography>
      <Button variant="contained" onClick={handleAddPlayer} sx={{ mb: 3 }}>Add Player</Button>
      {loading ? (
        <CircularProgress sx={{ mt: 3 }} />
      ) : (
        <List sx={{ mt: 3 }}>
          {players.map((player) => (
            <ListItem key={player.id}>
              <ListItemText
                primary={player.fullName}
                secondary={`Role: ${player.primaryRole} | Display: ${player.displayName}`}
              />
              <Button size="small" onClick={() => handleEditPlayer(player)}>Edit</Button>
              <Button size="small" onClick={() => handleDeletePlayer(player)}>Delete</Button>
              <Button size="small" onClick={() => navigate(`/players/${player.id}`)}>Details</Button>
            </ListItem>
          ))}
        </List>
      )}
      <Dialog open={!!editingPlayer} onClose={() => setEditingPlayer(null)}>
        <DialogTitle>Edit Player</DialogTitle>
        <DialogContent>
          <Form 
            title="Edit Player Details" 
            description="Update player's full name, display name, role, and styles." 
            onSubmit={(data) => { 
              // In a real app, data would be merged into editingPlayer and saved 
              setEditingPlayer({...editingPlayer, ...data}); 
            }} 
            isLoading={false} 
          >
            {/* Input fields for fullName, displayName, primaryRole, battingStyle, bowlingStyle would go here, bound to editingPlayer state */}
            <TextField autoFocus margin="dense" label="Full Name" fullWidth value={editingPlayer?.fullName || ''} onChange={(e) => setEditingPlayer({...editingPlayer, fullName: e.target.value})} />
            <TextField margin="dense" label="Display Name" fullWidth value={editingPlayer?.displayName || ''} onChange={(e) => setEditingPlayer({...editingPlayer, displayName: e.target.value})} />
            <TextField margin="dense" label="Primary Role" fullWidth value={editingPlayer?.primaryRole || ''} onChange={(e) => setEditingPlayer({...editingPlayer, primaryRole: e.target.value as Player['primaryRole']})} />
            <TextField margin="dense" label="Batting Style" fullWidth value={editingPlayer?.battingStyle || ''} onChange={(e) => setEditingPlayer({...editingPlayer, battingStyle: e.target.value as Player['battingStyle']})} />
            <TextField margin="dense" label="Bowling Style" fullWidth value={editingPlayer?.bowlingStyle || ''} onChange={(e) => setEditingPlayer({...editingPlayer, bowlingStyle: e.target.value as Player['bowlingStyle']})} />
            <TextField margin="dense" label="Jersey Number" fullWidth value={editingPlayer?.jerseyNumber?.toString() || ''} onChange={(e) => setEditingPlayer({...editingPlayer, jerseyNumber: parseInt(e.target.value) || 0})} />
          </Form>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditingPlayer(null)}>Cancel</Button>
          <Button onClick={handleSavePlayer}>Save</Button>
        </DialogActions>
      </Dialog>
      <Dialog open={!!deleteConfirm} onClose={() => setDeleteConfirm(null)}>
        <DialogTitle>Confirm Deletion</DialogTitle>
        <DialogContent>
          <p>Are you sure you want to delete the player: {deleteConfirm?.fullName}?</p>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteConfirm(null)}>Cancel</Button>
          <Button color="error" onClick={handleConfirmDelete}>Delete</Button>
        </DialogActions>
      </Dialog>
      <Typography variant="body2" sx={{ mt: 4 }}>
        {session.isGuest ? 'Managing local player data (IndexedDB mock).' : 'Managing shared player data via Eternivity SSO (MySQL mock).'}
      </Typography>
    </Box>
  );
};

export default Players;
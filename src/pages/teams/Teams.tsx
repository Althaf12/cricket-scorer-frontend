// src/pages/teams/Teams.tsx
import React, { useState, useEffect } from 'react';
import { Form } from '../../components/Form.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import { useNavigate } from 'react-router-dom';
import { dataService } from '../../services/dataService.ts';
import { Team } from '../../types/data.ts';

const Teams: React.FC = () => {
  const { session } = useAuth();
  const navigate = useNavigate();
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingTeam, setEditingTeam] = useState<Team | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<Team | null>(null);

  useEffect(() => {
    const fetchTeams = async () => {
      try {
        // Pass isLocal flag based on guest status
        const data = await dataService.getTeams(session.isGuest);
        setTeams(data);
      } catch (error) {
        console.error("Failed to fetch teams:", error);
      } finally {
        setLoading(false);
      }
    };
    fetchTeams();
  }, [session.isGuest]); // Depend on session status

  const handleCreateTeam = async () => {
    const teamName = prompt("Enter new team name:");
    if (teamName) {
      try {
        // Create a minimal team object for the mock service, setting isLocal based on guest status
        const newTeam: Team = { id: `team-${Date.now()}`, shortName: teamName.replace(/\s/g, ''), name: teamName, logoUrl: undefined, description: 'New team', homeGround: 'Home', createdAt: new Date().toISOString(), updatedAt: new Date().toISOString(), players: [], captainId: null, viceCaptainId: null, wicketkeeperId: null, isDeleted: false, isLocal: session.isGuest, ownerUserId: session.isGuest ? 'guest-user' : session.userId };
        const createdTeam = await dataService.createTeam(newTeam, session.isGuest);
        setTeams(prev => [...prev, createdTeam]);
      } catch (error) {
        console.error("Failed to create team:", error);
      }
    }
  };

  const handleEditTeam = (team: Team) => {
    setEditingTeam(team);
  };

  const handleSaveTeam = async () => {
    if (editingTeam) {
      try {
        // Pass isLocal flag
        const updatedTeam = await dataService.updateTeam(editingTeam, editingTeam.isLocal);
        setTeams(prev => prev.map(t => t.id === updatedTeam.id ? updatedTeam : t));
        setEditingTeam(null);
      } catch (error) {
        console.error("Failed to update team:", error);
      }
    }
  };

  const handleDeleteTeam = (team: Team) => {
    setDeleteConfirm(team);
  };

  const handleConfirmDelete = async () => {
    if (deleteConfirm) {
      try {
        // Pass isLocal flag
        await dataService.deleteTeam(deleteConfirm.id, deleteConfirm.isLocal);
        setTeams(prev => prev.filter(t => t.id !== deleteConfirm.id));
        setDeleteConfirm(null);
      } catch (error) {
        console.error("Failed to delete team:", error);
      }
    }
  };

  return (
    <Box sx={{ p: 4 }}>
      <Typography variant="h4" gutterBottom>
        Teams
      </Typography>
      <Button variant="contained" onClick={handleCreateTeam} sx={{ mb: 3 }}>Create New Team</Button>
      {loading ? (
        <CircularProgress sx={{ mt: 3 }} />
      ) : (
        <List sx={{ mt: 3 }}>
          {teams.map((team) => (
            <ListItem key={team.id}>
              <ListItemText
                primary={team.name}
                secondary={`Players: ${team.players.length}`}
              />
              <Button size="small" onClick={() => handleEditTeam(team)}>Edit</Button>
              <Button size="small" onClick={() => handleDeleteTeam(team)}>Delete</Button>
              <Button size="small" onClick={() => navigate(`/teams/${team.id}/players`)}>View Players</Button>
            </ListItem>
          ))}
        </List>
      )}
      <Dialog open={!!editingTeam} onClose={() => setEditingTeam(null)}>
        <DialogTitle>Edit Team</DialogTitle>
        <DialogContent>
          <Form 
            title="Edit Team Details" 
            description="Update team name, short name, and description." 
            onSubmit={(data) => { 
              // In a real app, data would be merged into editingTeam and saved 
              setEditingTeam({...editingTeam, ...data}); 
            }} 
            isLoading={false} 
          >
            {/* Input fields for name, shortName, description would go here, bound to editingTeam state */}
            <TextField autoFocus margin="dense" label="Team Name" fullWidth value={editingTeam?.name || ''} onChange={(e) => setEditingTeam({...editingTeam, name: e.target.value})} />
            <TextField margin="dense" label="Short Name" fullWidth value={editingTeam?.shortName || ''} onChange={(e) => setEditingTeam({...editingTeam, shortName: e.target.value})} />
            <TextField margin="dense" label="Description" fullWidth value={editingTeam?.description || ''} onChange={(e) => setEditingTeam({...editingTeam, description: e.target.value})} />
            <TextField margin="dense" label="Home Ground" fullWidth value={editingTeam?.homeGround || ''} onChange={(e) => setEditingTeam({...editingTeam, homeGround: e.target.value})} />
          </Form>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setEditingTeam(null)}>Cancel</Button>
          <Button onClick={handleSaveTeam}>Save</Button>
        </DialogActions>
      </Dialog>
      <Dialog open={!!deleteConfirm} onClose={() => setDeleteConfirm(null)}>
        <DialogTitle>Confirm Deletion</DialogTitle>
        <DialogContent>
          <p>Are you sure you want to delete the team: {deleteConfirm?.name}?</p>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteConfirm(null)}>Cancel</Button>
          <Button color="error" onClick={handleConfirmDelete}>Delete</Button>
        </DialogActions>
      </Dialog>
      <Typography variant="body2" sx={{ mt: 4 }}>
        {session.isGuest ? 'Managing local teams (IndexedDB mock).' : 'Managing shared teams via Eternivity SSO (MySQL mock).'}
      </Typography>
    </Box>
  );
};

export default Teams;
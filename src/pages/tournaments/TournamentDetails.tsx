// src/pages/tournaments/TournamentDetails.tsx
import React, { useState, useEffect } from 'react';
import { useParams } from 'react-router-dom';
import { Box, Typography, Button, CircularProgress, List, ListItem, ListItemText, Table, TableHead, TableRow, TableCell, TableBody, Stack } from '@mui/material';
import { dataService } from '../../services/dataService.ts';
import { Tournament, Team } from '../../types/data.ts';
import { leagueTable } from '../../services/cricketAnalytics';
import { downloadCsv, downloadJson, printScorecard } from '../../services/exportService';

const TournamentDetails: React.FC = () => {
  const { tournamentId } = useParams<{ tournamentId: string }>();
  const [tournament, setTournament] = useState<Tournament | null>(null);
  const [teams, setTeams] = useState<Team[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (tournamentId) {
      const loadTournamentData = async () => {
        try {
          // In a real scenario, we'd fetch tournament by ID. Using mock service for now.
          const allTournaments = await dataService.getTournaments();
          const foundTournament = allTournaments.find(t => t.id === tournamentId);
          setTournament(foundTournament || null);

          // Fetch all teams to link them
          const allTeams = await dataService.getTeams();
          setTeams(allTeams);
        } catch (error) {
          console.error("Failed to load tournament data:", error);
        } finally {
          setLoading(false);
        }
      };
      loadTournamentData();
    }
  }, [tournamentId]);

  if (loading) {
    return <CircularProgress sx={{ p: 4 }} />;
  }

  if (!tournament) {
    return <Typography sx={{ p: 4 }}>Tournament not found.</Typography>;
  }

  return (
    <Box sx={{ p: 4 }}>
      <Typography variant="h4" gutterBottom>{tournament.name}</Typography>
      <Typography variant="body1" mb={3}>{tournament.description}</Typography>
      
      <Button variant="outlined" sx={{ mb: 3 }}>Edit Tournament Details</Button>
      
      <Typography variant="h5" sx={{ mt: 4 }}>Participating Teams ({tournament.participatingTeamIds.length})</Typography>
      <Button variant="contained" sx={{ mb: 3 }}>Add/Remove Teams</Button>

      <List sx={{ mt: 2 }}>
        {teams.map((team) => (
          <ListItem key={team.id}>
            <ListItemText
              primary={team.name}
              secondary={`Short Name: ${team.shortName}`}
            />
            {/* Logic to add/remove team from tournament would go here */}
          </ListItem>
        ))}
      </List>
      <Typography variant="h5" sx={{ mt: 4 }}>Points table</Typography>
      <Stack direction="row" gap={1} sx={{ mb: 1 }}>
        <Button size="small" variant="outlined" onClick={printScorecard}>Print / PDF</Button>
        <Button size="small" variant="outlined" onClick={() => downloadCsv(`tournament-${tournamentId}-points.csv`, leagueTable(teams.map((team) => team.id), [], { win: 2, tie: 1, noResult: 1, loss: 0 }).map((row) => ({
          team: teams.find((team) => team.id === row.teamId)?.name || row.teamId,
          played: row.played,
          won: row.won,
          lost: row.lost,
          tied: row.tied,
          noResult: row.noResult,
          points: row.points,
          netRunRate: row.netRunRate,
        })))}>Export points CSV</Button>
        <Button size="small" variant="outlined" onClick={() => downloadJson(`tournament-${tournamentId}.json`, tournament)}>Export tournament JSON</Button>
      </Stack>
      <Table size="small">
        <TableHead><TableRow><TableCell>Team</TableCell><TableCell>P</TableCell><TableCell>W</TableCell><TableCell>L</TableCell><TableCell>T</TableCell><TableCell>NR</TableCell><TableCell>Pts</TableCell><TableCell>NRR</TableCell></TableRow></TableHead>
        <TableBody>{leagueTable(teams.map((team) => team.id), [], { win: 2, tie: 1, noResult: 1, loss: 0 }).map((row) => (
          <TableRow key={row.teamId}><TableCell>{teams.find((team) => team.id === row.teamId)?.name || row.teamId}</TableCell><TableCell>{row.played}</TableCell><TableCell>{row.won}</TableCell><TableCell>{row.lost}</TableCell><TableCell>{row.tied}</TableCell><TableCell>{row.noResult}</TableCell><TableCell>{row.points}</TableCell><TableCell>{row.netRunRate.toFixed(3)}</TableCell></TableRow>
        ))}</TableBody>
      </Table>
    </Box>
  );
};

export default TournamentDetails;
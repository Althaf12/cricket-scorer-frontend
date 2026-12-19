import React from 'react';
import { Box, Button, Divider, Grid, Paper, Stack, Table, TableBody, TableCell, TableHead, TableRow, Typography } from '@mui/material';
import { useParams } from 'react-router-dom';
import { useAuth } from '../../../context/AuthContext';
import { downloadJson, downloadTextAsPng, printScorecard } from '../../../services/exportService';

const batting = [
  { batter: 'Player A', dismissal: 'caught', runs: 45, balls: 32, fours: 5, sixes: 1 },
  { batter: 'Player B', dismissal: 'not out', runs: 28, balls: 21, fours: 3, sixes: 0 },
];

const bowling = [
  { bowler: 'Bowler X', overs: 4, maidens: 0, runs: 31, wickets: 1, wides: 1, noBalls: 0 },
];

const MatchDetails: React.FC = () => {
  const { matchId } = useParams();
  const { session } = useAuth();
  const match = { id: matchId, status: 'Completed', teams: ['Team A', 'Team B'], total: '123/2', overs: '12.4' };

  return (
    <Box sx={{ p: { xs: 2, md: 4 } }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" gap={2}>
        <Box>
          <Typography variant="h4">Match scorecard</Typography>
          <Typography color="text.secondary">{match.teams.join(' vs ')} · {match.status}</Typography>
        </Box>
        <Stack direction="row" flexWrap="wrap" gap={1}>
          <Button variant="outlined" onClick={() => downloadJson(`match-${matchId}.json`, match)}>JSON</Button>
          <Button variant="outlined" onClick={() => downloadTextAsPng(`match-${matchId}.png`, `${match.teams.join(' vs ')} ${match.total}`)}>Image</Button>
          <Button variant="contained" onClick={printScorecard}>Print/PDF</Button>
        </Stack>
      </Stack>

      <Paper sx={{ p: 3, my: 3 }}>
        <Typography variant="h5">{match.total}</Typography>
        <Typography>Overs {match.overs}</Typography>
      </Paper>

      <Typography variant="h6">Batting</Typography>
      <Table size="small">
        <TableHead><TableRow><TableCell>Batter</TableCell><TableCell>Dismissal</TableCell><TableCell>R</TableCell><TableCell>B</TableCell><TableCell>4s</TableCell><TableCell>6s</TableCell><TableCell>SR</TableCell></TableRow></TableHead>
        <TableBody>{batting.map((row) => (
          <TableRow key={row.batter}><TableCell>{row.batter}</TableCell><TableCell>{row.dismissal}</TableCell><TableCell>{row.runs}</TableCell><TableCell>{row.balls}</TableCell><TableCell>{row.fours}</TableCell><TableCell>{row.sixes}</TableCell><TableCell>{row.balls ? ((row.runs / row.balls) * 100).toFixed(1) : '0.0'}</TableCell></TableRow>
        ))}</TableBody>
      </Table>

      <Divider sx={{ my: 3 }} />
      <Typography variant="h6">Bowling</Typography>
      <Table size="small">
        <TableHead><TableRow><TableCell>Bowler</TableCell><TableCell>O</TableCell><TableCell>M</TableCell><TableCell>R</TableCell><TableCell>W</TableCell><TableCell>WD</TableCell><TableCell>NB</TableCell><TableCell>Econ</TableCell></TableRow></TableHead>
        <TableBody>{bowling.map((row) => (
          <TableRow key={row.bowler}><TableCell>{row.bowler}</TableCell><TableCell>{row.overs}</TableCell><TableCell>{row.maidens}</TableCell><TableCell>{row.runs}</TableCell><TableCell>{row.wickets}</TableCell><TableCell>{row.wides}</TableCell><TableCell>{row.noBalls}</TableCell><TableCell>{row.overs ? (row.runs / row.overs).toFixed(2) : '0.00'}</TableCell></TableRow>
        ))}</TableBody>
      </Table>

      <Typography sx={{ mt: 3 }} variant="body2" color="text.secondary">
        {session.isGuest ? 'Local match scorecard' : 'Shared match scorecard'}
      </Typography>
    </Box>
  );
};

export default MatchDetails;

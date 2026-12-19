import React, { useEffect, useRef, useState } from 'react';
import { Alert, Box, Button, Paper, Stack, TextField, Typography } from '@mui/material';
import { useParams } from 'react-router-dom';
import { acquireScorerLease, heartbeatScorerLease, releaseScorerLease, ScorerLease } from '../../../services/scorerLeaseClient';
import PendingDeliveryRecovery from './PendingDeliveryRecovery';

const SharedScorer: React.FC = () => {
  const { matchId } = useParams();
  const [credential, setCredential] = useState('');
  const [lease, setLease] = useState<ScorerLease | null>(null);
  const [error, setError] = useState<string | null>(null);
  const heartbeatRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (heartbeatRef.current !== null) window.clearInterval(heartbeatRef.current);
  }, []);

  const acquire = async () => {
    if (!matchId) return;
    setError(null);
    try {
      const acquired = await acquireScorerLease(matchId, credential || undefined);
      setLease(acquired);
      if (heartbeatRef.current !== null) window.clearInterval(heartbeatRef.current);
      heartbeatRef.current = window.setInterval(() => {
        heartbeatScorerLease(matchId, acquired.sessionId).catch((caught) =>
          setError(caught instanceof Error ? caught.message : 'Scorer lease lost'));
      }, Math.max(15000, (acquired.leaseSeconds * 1000) / 2));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to acquire scorer control');
    }
  };

  const release = async () => {
    if (!matchId || !lease) return;
    await releaseScorerLease(matchId, lease.sessionId).catch(() => undefined);
    if (heartbeatRef.current !== null) window.clearInterval(heartbeatRef.current);
    setLease(null);
  };

  return (
    <Box sx={{ p: { xs: 2, md: 4 } }}>
      <Typography variant="h4" gutterBottom>Shared match scorer</Typography>
      <Paper sx={{ p: 3, maxWidth: 640 }}>
        <TextField
          label="Guest scorer credential"
          type="password"
          value={credential}
          onChange={(event) => setCredential(event.target.value)}
          fullWidth
          sx={{ mb: 2 }}
          helperText="Required only for guest-created matches. Never include it in public links."
        />
        {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
        {lease
          ? <Alert severity="success" sx={{ mb: 2 }}>Active scorer lease: {lease.sessionId.slice(0, 8)}…</Alert>
          : <Alert severity="info" sx={{ mb: 2 }}>No active scorer control.</Alert>}
        <Stack direction="row" gap={1}>
          <Button variant="contained" onClick={acquire} disabled={!!lease}>Acquire control</Button>
          <Button variant="outlined" onClick={release} disabled={!lease}>Release control</Button>
        </Stack>
        <PendingDeliveryRecovery />
      </Paper>
    </Box>
  );
};

export default SharedScorer;

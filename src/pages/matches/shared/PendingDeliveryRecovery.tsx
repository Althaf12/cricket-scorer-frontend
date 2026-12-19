import React, { useEffect, useState } from 'react';
import { Alert, Box, Button, List, ListItem, ListItemText, Typography } from '@mui/material';
import { retryPending } from '../../../services/sharedScoringService';

const apiBase = (import.meta.env.VITE_API_BASE || 'http://localhost:8083').replace(/\/$/, '');

const PendingDeliveryRecovery: React.FC = () => {
  const [result, setResult] = useState<{ submitted: number; conflicts: number; pending: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const retry = async () => {
    setError(null);
    try {
      setResult(await retryPending(apiBase));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to reconcile pending deliveries');
    }
  };

  useEffect(() => {
    if (navigator.onLine) retry();
  }, []);

  return (
    <Box sx={{ p: 2 }}>
      <Typography variant="h6">Pending shared deliveries</Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        Pending actions are replayed only after connectivity returns. A server conflict stops automatic replay.
      </Typography>
      <Button variant="outlined" onClick={retry} disabled={!navigator.onLine}>Reconcile now</Button>
      {error && <Alert severity="error" sx={{ mt: 2 }}>{error}</Alert>}
      {result && (
        <List>
          <ListItem><ListItemText primary={`Submitted: ${result.submitted}`} /></ListItem>
          <ListItem><ListItemText primary={`Conflicts: ${result.conflicts}`} /></ListItem>
          <ListItem><ListItemText primary={`Pending: ${result.pending}`} /></ListItem>
        </List>
      )}
    </Box>
  );
};

export default PendingDeliveryRecovery;

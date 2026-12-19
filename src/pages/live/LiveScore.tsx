import React, { useEffect, useMemo, useState } from 'react';
import { Alert, Box, Button, CircularProgress, Paper, Stack, Typography } from '@mui/material';
import { useParams } from 'react-router-dom';
import QRCode from 'qrcode';
import { retryPending } from '../../services/sharedScoringService';

type MatchSummary = {
  id: string;
  teamAId: string;
  teamBId: string;
  status: string;
  matchFormat: string;
  venue?: string;
  matchDate?: string;
  matchResult?: string;
  version: number;
};

type Delivery = {
  eventId: string;
  sequenceNumber: number;
  overNumber: number;
  batterRuns: number;
  extraType: string;
  extraRuns: number;
  wicket: boolean;
  dismissalType?: string;
  commentary?: string;
};

const apiBase = (import.meta.env.VITE_API_BASE || 'http://localhost:8083').replace(/\/$/, '');

const LiveScore: React.FC = () => {
  const { publicToken } = useParams();
  const [summary, setSummary] = useState<MatchSummary | null>(null);
  const [deliveries, setDeliveries] = useState<Delivery[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [connected, setConnected] = useState(false);
  const [qrCode, setQrCode] = useState('');
  const [offlinePending, setOfflinePending] = useState(false);
  const [networkDown, setNetworkDown] = useState(!navigator.onLine);
  const [publicScorecard, setPublicScorecard] = useState<{
    runs: number;
    wickets: number;
    legalBalls: number;
    overs: number;
    extras: number;
  } | null>(null);

  const publicUrl = useMemo(() => `${window.location.origin}/live/${publicToken || ''}`, [publicToken]);

  useEffect(() => {
    if (!publicToken) return;

    const load = async () => {
      try {
        const [summaryResponse, deliveriesResponse, scorecardResponse] = await Promise.all([
          fetch(`${apiBase}/api/public/matches/${encodeURIComponent(publicToken)}/summary`, { credentials: 'include' }),
          fetch(`${apiBase}/api/public/matches/${encodeURIComponent(publicToken)}/deliveries`, { credentials: 'include' }),
          fetch(`${apiBase}/api/public/matches/${encodeURIComponent(publicToken)}/scorecard`, { credentials: 'include' }),
        ]);
        if (!summaryResponse.ok || !deliveriesResponse.ok || !scorecardResponse.ok) throw new Error('Unable to load public match.');
        setSummary(await summaryResponse.json());
        setDeliveries(await deliveriesResponse.json());
        setPublicScorecard(await scorecardResponse.json());
        setError(null);
      } catch (caught) {
        setError(caught instanceof Error ? caught.message : 'Unable to load public match.');
      } finally {
        setLoading(false);
      }
    };

    load();
    QRCode.toDataURL(publicUrl).then(setQrCode).catch(() => setQrCode(''));

    const events = new EventSource(`${apiBase}/api/public/matches/${encodeURIComponent(publicToken)}/stream`);
    events.onopen = () => setConnected(true);
    events.onerror = () => setConnected(false);
    events.addEventListener('score', (event) => {
      try {
        setDeliveries(JSON.parse((event as MessageEvent).data));
        fetch(`${apiBase}/api/public/matches/${encodeURIComponent(publicToken)}/scorecard`, { credentials: 'include' })
          .then((response) => response.ok ? response.json() : null)
          .then((scorecard) => { if (scorecard) setPublicScorecard(scorecard); })
          .catch(() => undefined);
        setConnected(true);
      } catch {
        // Browser reconnection remains active; refresh snapshot on the next open.
      }
    });

    const onOnline = () => {
      setNetworkDown(false);
      retryPending(apiBase).then((result) => setOfflinePending(result.pending > 0)).catch(() => setOfflinePending(true));
    };
    const onOffline = () => setNetworkDown(true);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      events.close();
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [publicToken, publicUrl]);

  const copyLink = async () => {
    await navigator.clipboard.writeText(publicUrl);
  };

  const nativeShare = async () => {
    if (navigator.share) {
      await navigator.share({ title: 'Eternivity live cricket score', url: publicUrl });
    }
  };

  if (loading) return <Box sx={{ p: 4, textAlign: 'center' }}><CircularProgress /></Box>;
  if (error) return <Alert severity="error">{error}</Alert>;

  const runs = publicScorecard?.runs ?? deliveries.reduce((total, delivery) => total + delivery.batterRuns + delivery.extraRuns, 0);
  const wickets = publicScorecard?.wickets ?? deliveries.filter((delivery) => delivery.wicket).length;
  const overs = publicScorecard?.overs ?? 0;

  return (
    <Box sx={{ p: { xs: 2, md: 4 }, maxWidth: 900, mx: 'auto' }}>
      <Stack direction={{ xs: 'column', sm: 'row' }} justifyContent="space-between" gap={2}>
        <Box>
          <Typography variant="h4">{summary?.teamAId || 'Team A'} vs {summary?.teamBId || 'Team B'}</Typography>
          <Typography color="text.secondary">{summary?.status} · {summary?.matchFormat} · {summary?.venue || ''}</Typography>
        </Box>
        <Alert severity={connected ? 'success' : 'warning'} sx={{ alignSelf: 'center' }}>
          {connected ? 'Live' : 'Reconnecting'}
        </Alert>
      </Stack>
      {networkDown && (
        <Alert severity="error" sx={{ my: 2 }}>
          Disconnected. Local scoring actions are preserved; automatic replay pauses until connectivity returns.
        </Alert>
      )}
      {offlinePending && <Alert severity="warning" sx={{ mb: 2 }}>Pending shared deliveries require reconciliation.</Alert>}

      <Paper sx={{ p: 3, my: 3, textAlign: 'center' }}>
        <Typography variant="h3">{runs}/{wickets}</Typography>
        <Typography>Overs: {overs}</Typography>
        {publicScorecard && <Typography>Extras: {publicScorecard.extras}</Typography>}
        {summary?.matchResult && <Typography sx={{ mt: 1 }}>{summary.matchResult}</Typography>}
      </Paper>

      <Stack direction={{ xs: 'column', sm: 'row' }} gap={1} mb={3}>
        <Button variant="outlined" onClick={copyLink}>Copy live link</Button>
        {typeof navigator.share === 'function' && <Button variant="outlined" onClick={nativeShare}>Share</Button>}
      </Stack>

      {qrCode && <Box mb={3}><img src={qrCode} alt="QR code for live match" width={180} height={180} /></Box>}

      <Paper sx={{ p: 2 }}>
        <Typography variant="h6" mb={2}>Ball-by-ball</Typography>
        {deliveries.length === 0 && <Typography color="text.secondary">No deliveries yet.</Typography>}
        {[...deliveries].reverse().slice(0, 30).map((delivery) => (
          <Typography key={delivery.eventId} sx={{ py: 0.5 }}>
            {delivery.overNumber}.{delivery.sequenceNumber}: {delivery.wicket ? `W - ${delivery.dismissalType || 'Wicket'}` : `${delivery.batterRuns}${delivery.extraType !== 'NONE' ? ` (${delivery.extraType}+${delivery.extraRuns})` : ''}`}
            {delivery.commentary ? ` - ${delivery.commentary}` : ''}
          </Typography>
        ))}
      </Paper>
    </Box>
  );
};

export default LiveScore;

const apiBase = (import.meta.env.VITE_API_BASE || 'http://localhost:8083').replace(/\/$/, '');

export interface ScorerLease {
  sessionId: string;
  leaseSeconds: number;
}

export async function acquireScorerLease(matchId: string, credential?: string): Promise<ScorerLease> {
  const headers: Record<string, string> = {};
  if (credential) headers['X-Scorer-Credential'] = credential;
  const response = await fetch(`${apiBase}/api/v1/matches/${matchId}/scorer/lease`, {
    method: 'POST',
    headers,
    credentials: 'include',
  });
  if (!response.ok) throw new Error(await response.text() || 'Unable to acquire scorer control');
  return response.json();
}

export async function heartbeatScorerLease(matchId: string, sessionId: string): Promise<void> {
  const response = await fetch(`${apiBase}/api/v1/matches/${matchId}/scorer/heartbeat?sessionId=${encodeURIComponent(sessionId)}`, {
    method: 'POST',
    credentials: 'include',
  });
  if (!response.ok) throw new Error(await response.text() || 'Scorer lease heartbeat failed');
}

export async function releaseScorerLease(matchId: string, sessionId: string): Promise<void> {
  await fetch(`${apiBase}/api/v1/matches/${matchId}/scorer/release?sessionId=${encodeURIComponent(sessionId)}`, {
    method: 'POST',
    credentials: 'include',
  });
}

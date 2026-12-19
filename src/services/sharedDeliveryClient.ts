const apiBase = (import.meta.env.VITE_API_BASE || 'http://localhost:8083').replace(/\/$/, '');

export interface DeliveryMutation {
  eventId: string;
  matchId: string;
  inningsId: string;
  expectedMatchVersion: number;
  sequenceNumber: number;
  overNumber: number;
  strikerId: string;
  nonStrikerId: string;
  bowlerId: string;
  batterRuns: number;
  extraType: string;
  extraRuns: number;
  penaltyRuns?: number;
  wicket?: boolean;
  dismissalType?: string;
  dismissedPlayerId?: string;
  fielderId?: string;
  commentary?: string;
  eventVersion?: number;
}

export async function submitSharedDelivery(
  matchId: string,
  sessionId: string,
  mutation: DeliveryMutation,
  guestCredential?: string,
) {
  const guestMatch = Boolean(guestCredential);
  const path = guestMatch
    ? `/api/guest/matches/${matchId}/deliveries`
    : `/api/v1/matches/${matchId}/deliveries`;
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Scorer-Session': sessionId,
  };
  if (guestCredential) headers['X-Scorer-Credential'] = guestCredential;

  const response = await fetch(`${apiBase}${path}`, {
    method: 'POST',
    credentials: 'include',
    headers,
    body: JSON.stringify(mutation),
  });
  if (response.ok) return response.json();
  const text = await response.text();
  throw new DeliveryConflictError(response.status, text || `Delivery rejected (${response.status})`);
}

export class DeliveryConflictError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'DeliveryConflictError';
  }
}

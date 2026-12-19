const apiBase = (import.meta.env.VITE_API_BASE || 'http://localhost:8083').replace(/\/$/, '');

async function request(path: string, init: RequestInit = {}) {
  const response = await fetch(`${apiBase}${path}`, {
    ...init,
    credentials: 'include',
    headers: { 'Content-Type': 'application/json', ...(init.headers || {}) },
  });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(body || `Request failed (${response.status})`);
  }
  if (response.status === 204) return null;
  return response.json();
}

export const remoteApiAdapter = {
  teams: {
    list: () => request('/api/v1/teams'),
    create: (body: unknown) => request('/api/v1/teams', { method: 'POST', body: JSON.stringify(body) }),
    update: (id: string, body: unknown) => request(`/api/v1/teams/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  },
  players: {
    list: () => request('/api/v1/players'),
    create: (body: unknown) => request('/api/v1/players', { method: 'POST', body: JSON.stringify(body) }),
  },
  tournaments: {
    list: () => request('/api/v1/tournaments'),
    create: (body: unknown) => request('/api/v1/tournaments', { method: 'POST', body: JSON.stringify(body) }),
  },
  matches: {
    list: () => request('/api/v1/matches'),
    create: (body: unknown) => request('/api/v1/matches', { method: 'POST', body: JSON.stringify(body) }),
  },
};

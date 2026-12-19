// src/services/authService.ts
import { User } from '../types/app';

const authBase = (import.meta.env.VITE_AUTH_BASE_URL || 'http://localhost:8080').replace(/\/$/, '');

async function readSession(): Promise<User | null> {
  const response = await fetch(`${authBase}/api/auth/me`, { credentials: 'include' });
  if (!response.ok) return null;
  const data = await response.json();
  return {
    userId: data.userId,
    username: data.username,
    email: data.email,
    services: data.services || {},
    profileImageUrl: data.profileImageUrl,
    hasPassword: data.hasPassword,
    authProviders: data.authProviders || [],
    mfaEnabled: data.mfaEnabled,
  };
}

export const authService = {
  GUEST_USER_ID: 'guest-user',
  login: async (): Promise<boolean> => {
    const loginUrl = `${import.meta.env.VITE_MAIN_SITE_URL || 'http://localhost:5173'}/login?redirect_uri=${encodeURIComponent(window.location.href)}`;
    window.location.assign(loginUrl);
    return true;
  },
  checkAuth: async (): Promise<{ user: User | null; isAuthChecked: boolean }> => ({
    user: await readSession(),
    isAuthChecked: true,
  }),
  refreshAuth: async (): Promise<boolean> => {
    const response = await fetch(`${authBase}/api/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    });
    return response.ok;
  },
  getCurrentUser: readSession,
  logout: async (): Promise<boolean> => {
    const response = await fetch(`${authBase}/api/auth/logout`, { method: 'POST', credentials: 'include' });
    return response.ok;
  },
};
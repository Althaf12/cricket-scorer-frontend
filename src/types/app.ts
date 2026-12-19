// src/types/app.ts
export interface User {
  userId: string;         // UUID from JWT sub
  username: string;
  email: string;
  services: Record<string, unknown>;  // {ExpenseTracker: {...}, PasswordVault: {...}}
  profileImageUrl?: string;
  hasPassword: boolean;   // false for Google-only accounts
  authProviders: string[]; // ['LOCAL', 'GOOGLE']
  mfaEnabled?: boolean;
}

export interface SessionData {
  user: User | null;
  isAuthChecked: boolean;
  isGuest: boolean; // session.userId === 'guest-user'
  // Other session state...
}
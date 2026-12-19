// src/context/AuthContext.tsx
import React, { createContext, useState, useContext, useEffect } from 'react';
import { authService } from '../services/authService';
import { SessionData, User } from '../types/app';

interface AuthContextType {
  session: SessionData;
  handleLogin: () => Promise<void>;
  handleLogout: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [session, setSession] = useState<SessionData>({
    user: null,
    isAuthChecked: false,
    isGuest: true, // Default to guest mode
  });

  useEffect(() => {
    // Initial check on load
    const checkAuth = async () => {
      const result = await authService.checkAuth();
      setSession(prev => ({
        ...prev,
        isAuthChecked: true,
        user: result.user,
        isGuest: result.user === null, // Simple check for guest mode foundation
      }));
    };
    checkAuth();
  }, []);

  const handleLogin = async () => {
    await authService.login();
  };

  const handleLogout = async () => {
    await authService.logout();
    setSession(prev => ({ ...prev, user: null, isGuest: true }));
  };

  const refreshSession = async () => {
    await authService.refreshAuth();
    // Re-check user status after refresh
    const result = await authService.checkAuth();
    setSession(prev => ({ ...prev, user: result.user, isAuthChecked: true, isGuest: result.user === null }));
  };

  return (
    <AuthContext.Provider value={{ session, handleLogin, handleLogout, refreshSession }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
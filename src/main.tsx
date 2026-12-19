import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.tsx';
import './styles.css'; // Global styles convention
import { ThemeProvider } from '@mui/material/styles';
import { createTheme } from '@mui/material/styles';
import { AuthProvider } from './context/AuthContext';

// Use existing theme conventions (light/dark)
const theme = createTheme({
  palette: {
    mode: 'light', // Default to light, theme context will handle switching
  },
  // Custom breakpoints/spacing from existing projects
  breakpoints: {
    xs: 0,
    sm: 640,
    md: 960,
    lg: 1280,
    xl: 1600,
  },
  spacing: 4.6875,
  borderRadius: 8.2,
});

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <AuthProvider>
      <ThemeProvider theme={theme}>
        <App />
      </ThemeProvider>
    </AuthProvider>
  </React.StrictMode>,
);

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => undefined);
  });
}
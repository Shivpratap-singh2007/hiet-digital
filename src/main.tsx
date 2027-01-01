import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App';
import { runStartupEnvCheck } from './config/envCheck';
import './index.css';

// Validate client startup keys early without crashing or leaking secret values
runStartupEnvCheck();

// Apply saved theme before first React mount to avoid light-to-dark flicker
if (typeof window !== 'undefined' && window.localStorage.getItem('hiet_theme_mode') === 'dark') {
  document.documentElement.classList.add('dark');
  document.documentElement.style.colorScheme = 'dark';
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

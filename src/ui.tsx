import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import SimpleApp from './components/SimpleApp';
import './styles/globals.css';
import './styles/controls.css';
import { ThemeMode } from './types';
import AppLayout from './components/AppLayout';
import { useTokensStore } from './store';

// Function to insert basic HTML when React fails
function insertBasicHTML() {
  const rootElement = document.getElementById('root');
  if (rootElement) {
    rootElement.innerHTML = `
      <div style="background: red; color: white; padding: 20px; text-align: center;">
        <h1>Chameleon</h1>
        <p>React failed to start</p>
      </div>
    `;
    console.log('Basic HTML inserted');
  }
}

// Main application component
const App = () => {
  // Theme mode
  const [theme, setTheme] = useState<ThemeMode>('light');
  const isDarkTheme = theme === 'dark';
  
  // Initialize token store and dark theme
  useEffect(() => {
    const tokenStore = useTokensStore.getState();
    if (tokenStore.actions && tokenStore.actions.initializeStore) {
      tokenStore.actions.initializeStore();
    }
  }, []);
  
  // Update body attribute for theme
  useEffect(() => {
    document.body.setAttribute('data-theme', theme);
  }, [theme]);
  
  // Theme toggle handler
  const handleThemeToggle = () => {
    setTheme(prevTheme => prevTheme === 'light' ? 'dark' : 'light');
  };
  
  return <SimpleApp />;
};

// Wait for DOM to load before rendering React
document.addEventListener('DOMContentLoaded', function() {
  try {
    console.log('DOM loaded, starting React');
    const rootElement = document.getElementById('root');
    if (!rootElement) {
      console.error('Root element not found');
      insertBasicHTML();
      return;
    }
    
    // Create root for React 18
    createRoot(rootElement).render(
      <React.StrictMode>
        <App />
      </React.StrictMode>
    );
    console.log('React initialized');

  } catch (error) {
    console.error('React initialization error:', error);
    // Insert basic HTML on error
    insertBasicHTML();
  }
});

// Handle potential errors
window.addEventListener('error', function(event) {
  console.error('Global error:', event.error);
}); 
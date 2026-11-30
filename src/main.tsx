import React from 'react';
import ReactDOM from 'react-dom/client';
import { HoloProvider } from './context/HoloContext';
import { App } from './App';
import './styles/globals.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <HoloProvider>
      <App />
    </HoloProvider>
  </React.StrictMode>
);

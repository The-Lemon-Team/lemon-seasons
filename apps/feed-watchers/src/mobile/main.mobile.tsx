import React from 'react';
import ReactDOM from 'react-dom/client';
import '@lemon/mobile-shell/styles/mobile-base.css';
import '../index.css';
import { MobileWatchersApp } from './MobileWatchersApp';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <MobileWatchersApp />
  </React.StrictMode>
);

import './lib/zodSettings.ts';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { AiConnect } from '@tensorpass/aiconnect';
import { AiConnectProvider } from '@tensorpass/aiconnect-react';
import '@tensorpass/aiconnect-react/styles.css';
import './styles/index.css';
import { App } from './App.tsx';
import { CONNECT_MESSAGES } from './features/support/connectMessages.ts';
import { openSignInAsTab } from './features/support/signInTab.ts';

openSignInAsTab();

// Without a site key the chat still works with AI Wallet or an OpenRouter account.
const client = new AiConnect({ siteKey: import.meta.env.VITE_TENSORPASS_SITE_KEY || undefined });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AiConnectProvider client={client} locale="en" messages={CONNECT_MESSAGES}>
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </AiConnectProvider>
  </StrictMode>,
);

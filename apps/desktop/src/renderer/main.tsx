import '@fontsource-variable/onest';
import './styles/global.css';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { ErrorBoundary } from './app/ErrorBoundary';
import { ApiRequestError } from './services/api/http';
import { Session } from './services/session/session';
import { SessionContext } from './services/session/SessionContext';

const root = document.getElementById('root');
if (!root) throw new Error('Elemento #root ausente.');

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // O servidor pode ser local, então tenta mesmo sem internet.
      networkMode: 'always',
      staleTime: 30_000,
      retry: (failures, error) =>
        failures < 2 && error instanceof ApiRequestError && error.code === 'NETWORK',
    },
    mutations: { networkMode: 'always' },
  },
});
const session = new Session(window.vortex);
void session.start();

createRoot(root).render(
  <StrictMode>
    <ErrorBoundary>
      <QueryClientProvider client={queryClient}>
        <SessionContext value={session}>
          <App />
        </SessionContext>
      </QueryClientProvider>
    </ErrorBoundary>
  </StrictMode>,
);

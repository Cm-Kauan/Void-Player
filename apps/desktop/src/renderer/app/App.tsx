import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';
import { Button } from '../components/Button';
import { NoticeProvider } from '../components/Notices';
import { VortexMark } from '../components/VortexMark';
import { AuthScreen } from '../features/auth/AuthScreen';
import { useSession, useSessionState } from '../services/session/SessionContext';
import { Workspace } from './Workspace';

function CurrentScreen() {
  const session = useSession();
  const state = useSessionState();
  const queryClient = useQueryClient();
  const isSignedOut = state.status === 'signed-out';

  // Nada de uma conta pode aparecer para a próxima.
  useEffect(() => {
    if (isSignedOut) queryClient.clear();
  }, [isSignedOut, queryClient]);

  switch (state.status) {
    case 'signed-in':
      return <Workspace key={state.user.id} user={state.user} />;
    case 'signed-out':
      return <AuthScreen expired={state.expired} />;
    case 'loading':
      return (
        <main role="status" className="grid flex-1 place-content-center text-muted">
          Abrindo o Vortex
        </main>
      );
    case 'unreachable':
      return (
        <main className="grid flex-1 place-content-center justify-items-center gap-5 text-center">
          <div role="alert">
            <h1 className="text-xl font-semibold">Servidor fora do ar</h1>
            <p className="mt-2 text-muted">Sua conta continua conectada neste computador.</p>
          </div>
          <Button variant="primary" onClick={() => session.start()}>
            Tentar de novo
          </Button>
        </main>
      );
  }
}

export function App() {
  return (
    <div className="flex h-full flex-col">
      <header className="drag-region flex h-10 shrink-0 items-center gap-2.5 px-5">
        <VortexMark size={18} strokeWidth={10} />
        <span className="font-semibold">Vortex</span>
      </header>
      <NoticeProvider>
        <CurrentScreen />
      </NoticeProvider>
    </div>
  );
}

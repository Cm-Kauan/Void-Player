import { useState } from 'react';
import { VortexMark } from '../components/VortexMark';
import { useConnection } from '../features/connection/useConnection';
import { FriendsView } from '../features/friends/FriendsView';
import { HomeView } from '../features/home/HomeView';
import { SettingsView } from '../features/settings/SettingsView';
import { Sidebar, type View } from './Sidebar';

export function App() {
  const [view, setView] = useState<View>('home');
  const connection = useConnection();

  return (
    <div className="flex h-full flex-col">
      <header className="drag-region flex h-10 shrink-0 items-center gap-2.5 px-5">
        <VortexMark size={18} strokeWidth={10} />
        <span className="font-semibold">Vortex</span>
      </header>
      <div className="flex min-h-0 flex-1">
        <Sidebar view={view} onNavigate={setView} connection={connection} />
        <main className="min-w-0 flex-1 overflow-y-auto rounded-tl-2xl border-t border-l border-line bg-panel">
          {view === 'home' && <HomeView />}
          {view === 'friends' && <FriendsView />}
          {view === 'settings' && <SettingsView connection={connection} />}
        </main>
      </div>
    </div>
  );
}

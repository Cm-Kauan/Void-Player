import type { Me, Room } from '@vortex/contracts';
import { useEffect, useRef, useState } from 'react';
import { useNotify } from '../components/Notices';
import { useConnection } from '../features/connection/useConnection';
import { useFriends } from '../features/friends/useFriends';
import { FriendsView } from '../features/friends/FriendsView';
import { HomeView } from '../features/home/HomeView';
import { ShareDialog } from '../features/media/ShareDialog';
import { SharingBar } from '../features/media/SharingBar';
import { InviteBanner } from '../features/room/InviteBanner';
import { RoomView } from '../features/room/RoomView';
import { useCurrentRoom } from '../features/room/useRoom';
import { SettingsView } from '../features/settings/SettingsView';
import { useRoomMedia } from '../services/media/useRoomMedia';
import { useRealtime } from '../services/realtime/useRealtime';
import { Sidebar, type View } from './Sidebar';

/** A área do app para quem entrou na conta. */
export function Workspace({ user }: { user: Me }) {
  const [selected, setSelected] = useState<View>('home');
  const [isChoosing, setChoosing] = useState(false);
  const notify = useNotify();
  const { connected } = useRealtime(({ roomName }) =>
    notify(`A sala ${roomName} foi encerrada pelo administrador.`),
  );
  const connection = useConnection(connected);
  const room: Room | null = useCurrentRoom().data ?? null;
  const friends = useFriends().data;
  const activeMedia = useRoomMedia(room?.id, notify);

  // Ao abrir o app com uma sala ativa, volta direto para ela.
  const roomId = room?.id;
  const openedRoom = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (roomId && openedRoom.current !== roomId) setSelected('room');
    openedRoom.current = roomId;
  }, [roomId]);

  const view = selected === 'room' && !room ? 'home' : selected;
  const openRoom = () => setSelected('room');

  return (
    <div className="flex min-h-0 flex-1">
      <Sidebar
        view={view}
        onNavigate={setSelected}
        connection={connection}
        user={user}
        room={room}
        friendRequests={friends?.incoming.length ?? 0}
        activeMedia={activeMedia}
        onShare={() => setChoosing(true)}
      />
      <main className="flex min-w-0 flex-1 flex-col overflow-hidden rounded-tl-2xl border-t border-l border-line bg-panel">
        {activeMedia && activeMedia.state.share === 'live' && <SharingBar active={activeMedia} />}
        <InviteBanner onEntered={openRoom} />
        <div className="min-h-0 flex-1 overflow-y-auto">
          {view === 'home' && <HomeView room={room} onOpenRoom={openRoom} />}
          {view === 'friends' && <FriendsView />}
          {view === 'room' && room && (
            <RoomView room={room} myId={user.id} connected={connected} activeMedia={activeMedia} />
          )}
          {view === 'settings' && <SettingsView connection={connection} user={user} />}
        </div>
      </main>
      {isChoosing && activeMedia && (
        <ShareDialog media={activeMedia.media} onClose={() => setChoosing(false)} />
      )}
    </div>
  );
}

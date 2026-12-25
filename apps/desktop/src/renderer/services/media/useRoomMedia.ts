import { mediaTokenSchema } from '@vortex/contracts';
import { useEffect, useEffectEvent, useState, useSyncExternalStore } from 'react';
import { parseLivekitUrl } from '../../../shared/livekit-url';
import { useSession } from '../session/SessionContext';
import { RoomMedia, type MediaState } from './room-media';

const url = parseLivekitUrl(import.meta.env.VITE_LIVEKIT_URL);

/** Guarda a mídia da sala atual e avisa o React quando ela ou o seu estado muda. */
class MediaSlot {
  #active: ActiveMedia | null = null;
  readonly #listeners = new Set<() => void>();

  readonly get = (): ActiveMedia | null => this.#active;

  readonly subscribe = (listener: () => void): (() => void) => {
    this.#listeners.add(listener);
    return () => this.#listeners.delete(listener);
  };

  /** Conecta e devolve a função que encerra tudo. */
  open(media: RoomMedia): () => void {
    const update = () => this.#set({ media, state: media.getState() });
    const unsubscribe = media.subscribe(update);
    update();
    void media.start();
    return () => {
      unsubscribe();
      this.#set(null);
      void media.stop();
    };
  }

  #set(active: ActiveMedia | null): void {
    this.#active = active;
    for (const listener of this.#listeners) listener();
  }
}

export interface ActiveMedia {
  media: RoomMedia;
  state: MediaState;
}

/** Mantém a mídia da sala atual enquanto a pessoa está nela, em qualquer tela do app. */
export function useRoomMedia(
  roomId: string | undefined,
  onNotice: (text: string) => void,
): ActiveMedia | null {
  const session = useSession();
  const [slot] = useState(() => new MediaSlot());
  const notice = useEffectEvent(onNotice);

  useEffect(() => {
    if (!roomId) return;
    const media = new RoomMedia({
      url,
      capture: window.vortex,
      onNotice: (text) => notice(text),
      requestToken: async () => {
        const path = `/rooms/${roomId}/media-token`;
        return (await session.request(path, mediaTokenSchema, { method: 'POST' })).token;
      },
    });
    return slot.open(media);
  }, [roomId, session, slot]);

  return useSyncExternalStore(slot.subscribe, slot.get);
}

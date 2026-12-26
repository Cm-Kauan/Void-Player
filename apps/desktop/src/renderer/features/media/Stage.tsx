import { Maximize, Minimize, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '../../components/Button';
import { VolumeSlider } from '../../components/VolumeSlider';
import type { RoomMedia, StreamInfo } from '../../services/media/room-media';

interface StageProps {
  media: RoomMedia;
  stream: StreamInfo;
  name: string;
  onClose: () => void;
}

/** Reproduz a transmissão de outra pessoa. */
export function Stage({ media, stream, name, onClose }: StageProps) {
  const container = useRef<HTMLElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [hasImage, setHasImage] = useState(false);
  const [isFullscreen, setFullscreen] = useState(false);
  const { userId, tracksKey, hasAudio, volume } = stream;

  // O som pode chegar depois da imagem, e uma reconexão troca as faixas: nesses casos, liga de novo.
  useEffect(() => {
    if (video.current) return media.watch(userId, video.current);
  }, [media, userId, tracksKey]);

  useEffect(() => {
    const update = () => setFullscreen(document.fullscreenElement !== null);
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, []);

  function toggleFullscreen(): void {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void container.current?.requestFullscreen();
  }

  const FullscreenIcon = isFullscreen ? Minimize : Maximize;
  const fullscreenLabel = isFullscreen ? 'Sair da tela cheia' : 'Tela cheia';
  return (
    <section
      ref={container}
      aria-label={`Transmissão de ${name}`}
      className="flex size-full min-h-0 flex-col bg-void"
    >
      <div className="relative min-h-0 flex-1">
        <video
          ref={video}
          autoPlay
          playsInline
          onPlaying={() => setHasImage(true)}
          onDoubleClick={toggleFullscreen}
          className="absolute inset-0 size-full object-contain"
        />
        {!hasImage && (
          <p role="status" className="absolute inset-0 grid place-items-center text-muted">
            Carregando a transmissão
          </p>
        )}
      </div>
      <div className="flex items-center gap-3 border-t border-line bg-panel px-4 py-2">
        <p className="min-w-0 flex-1 truncate font-medium">Tela de {name}</p>
        {hasAudio ? (
          <div className="w-32">
            <VolumeSlider
              label={`Volume da transmissão de ${name}`}
              value={volume}
              onChange={(value) => media.setStreamVolume(userId, value)}
            />
          </div>
        ) : (
          <span className="text-xs text-muted">Sem som do PC</span>
        )}
        <Button
          small
          aria-label={fullscreenLabel}
          title={fullscreenLabel}
          onClick={toggleFullscreen}
        >
          <FullscreenIcon aria-hidden size={16} />
        </Button>
        {!isFullscreen && (
          <Button small aria-label="Parar de assistir" title="Parar de assistir" onClick={onClose}>
            <X aria-hidden size={16} />
          </Button>
        )}
      </div>
    </section>
  );
}

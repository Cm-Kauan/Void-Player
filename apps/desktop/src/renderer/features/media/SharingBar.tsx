import { useEffect, useState } from 'react';
import { Button } from '../../components/Button';
import { summarize, type ShareSample, type ShareStats } from '../../services/media/share-stats';
import type { RoomMedia } from '../../services/media/room-media';
import type { ActiveMedia } from '../../services/media/useRoomMedia';

const READ_EVERY_MS = 2_000;
const mbpsFormat = new Intl.NumberFormat('pt-BR', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

function useShareStats(media: RoomMedia): ShareStats | null {
  const [stats, setStats] = useState<ShareStats | null>(null);
  useEffect(() => {
    let previous: ShareSample | null = null;
    let isActive = true;
    const read = async () => {
      const sample = await media.readShareSample().catch(() => null);
      if (!isActive) return;
      if (sample) setStats(previous && summarize(previous, sample));
      previous = sample;
    };
    const timer = setInterval(() => void read(), READ_EVERY_MS);
    return () => {
      isActive = false;
      clearInterval(timer);
    };
  }, [media]);
  return stats;
}

function describe(stats: ShareStats): string {
  const parts = [
    `${stats.width}×${stats.height}`,
    `${stats.fps} FPS`,
    `${mbpsFormat.format(stats.mbps)} Mbps`,
  ];
  if (stats.hardware !== null) parts.push(stats.hardware ? 'placa de vídeo' : 'processador');
  if (stats.limitedBy === 'cpu') parts.push('reduzida: o PC está no limite');
  if (stats.limitedBy === 'bandwidth') parts.push('reduzida: a internet está no limite');
  return parts.join(', ');
}

/** Aviso fixo em todas as telas do app enquanto a tela está sendo transmitida. */
export function SharingBar({ active: { media, state } }: { active: ActiveMedia }) {
  const stats = useShareStats(media);
  return (
    <section
      aria-label="Transmissão em andamento"
      className="flex shrink-0 items-center gap-3 border-b border-bad/40 bg-bad/15 px-6 py-2.5"
    >
      <span aria-hidden className="size-2.5 shrink-0 animate-pulse rounded-full bg-bad" />
      <div className="min-w-0 flex-1 leading-tight">
        <p role="status" className="truncate font-semibold">
          Você está transmitindo sua tela{state.sharesAudio && ' e o som do PC'}
        </p>
        <p className="mt-0.5 truncate text-xs text-muted tabular-nums">
          {stats ? describe(stats) : 'Nenhuma imagem sendo enviada agora'}
        </p>
      </div>
      {state.sharesAudio && (
        <Button small onClick={() => media.stopSharingAudio()}>
          Desligar som
        </Button>
      )}
      <Button small variant="danger" onClick={() => media.stopSharing()}>
        Parar
      </Button>
    </section>
  );
}

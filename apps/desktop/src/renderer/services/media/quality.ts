import { VideoPreset, type TrackPublishOptions } from 'livekit-client';

export interface Quality {
  label: string;
  height: 720 | 1080;
  fps: 30 | 60;
  /** Bitrate usado quando a pessoa não escolhe um. */
  mbps: number;
  /** Deixa o WebRTC equilibrar resolução e fluidez. Nas demais, a fluidez tem prioridade. */
  adaptive?: boolean;
}

export const qualities = {
  auto: {
    label: 'Automática (até 1080p a 60 FPS)',
    height: 1080,
    fps: 60,
    mbps: 8,
    adaptive: true,
  },
  '1080p60': { label: '1080p a 60 FPS', height: 1080, fps: 60, mbps: 8 },
  '1080p30': { label: '1080p a 30 FPS', height: 1080, fps: 30, mbps: 5 },
  '720p60': { label: '720p a 60 FPS', height: 720, fps: 60, mbps: 5 },
  '720p30': { label: '720p a 30 FPS', height: 720, fps: 30, mbps: 3 },
} satisfies Record<string, Quality>;
export type QualityId = keyof typeof qualities;

export const bitrates = [3, 5, 8, 12, 16] as const;

export interface ShareOptions {
  sourceId: string;
  audio: boolean;
  quality: QualityId;
  /** Em Mbps. Nulo usa o valor da qualidade. */
  mbps: number | null;
}

export function captureConstraints(id: QualityId): MediaTrackConstraints {
  const { height, fps } = qualities[id];
  return {
    width: { max: (height * 16) / 9 },
    height: { max: height },
    frameRate: { ideal: fps, max: fps },
  };
}

/**
 * Publica duas versões: a escolhida e uma com metade do tamanho, para conexões fracas e telas
 * pequenas. H.264 é o codec que quase toda placa de vídeo codifica.
 */
export function videoPublishOptions(id: QualityId, mbps: number | null): TrackPublishOptions {
  const quality: Quality = qualities[id];
  const { height, fps, adaptive } = quality;
  const maxBitrate = (mbps ?? quality.mbps) * 1_000_000;
  const half = height / 2;
  return {
    videoCodec: 'h264',
    simulcast: true,
    screenShareEncoding: { maxBitrate, maxFramerate: fps },
    screenShareSimulcastLayers: [
      new VideoPreset((half * 16) / 9, half, Math.min(2_500_000, maxBitrate / 3), fps),
    ],
    degradationPreference: adaptive ? 'balanced' : 'maintain-framerate',
  };
}

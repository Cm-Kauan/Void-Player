/** O que o WebRTC mede da transmissão em andamento. */
export interface ShareStats {
  width: number;
  height: number;
  fps: number;
  mbps: number;
  /** Nulo quando o Chromium não informa. */
  hardware: boolean | null;
  limitedBy: 'cpu' | 'bandwidth' | null;
}

/** Campos que o Chromium expõe e os tipos do TypeScript não listam por completo. */
type Stat = Record<string, unknown> & { type: string };

export interface ShareSample {
  timestamp: number;
  bytes: number;
  best: Stat | undefined;
}

const numberOf = (stat: Stat, key: string): number => {
  const value = stat[key];
  return typeof value === 'number' ? value : 0;
};

export function readSample(report: Iterable<unknown>): ShareSample {
  const layers = [...(report as Iterable<Stat>)].filter(
    ({ type, kind }) => type === 'outbound-rtp' && kind === 'video',
  );
  // Sem espectadores, o LiveKit pausa a codificação e nenhuma camada tem quadros por segundo.
  const active = layers.filter((layer) => numberOf(layer, 'framesPerSecond') > 0);
  return {
    timestamp: Math.max(0, ...layers.map((layer) => numberOf(layer, 'timestamp'))),
    bytes: layers.reduce((sum, layer) => sum + numberOf(layer, 'bytesSent'), 0),
    best: active.sort((a, b) => numberOf(b, 'frameHeight') - numberOf(a, 'frameHeight'))[0],
  };
}

/** Compara duas leituras. Nulo quando nada está sendo enviado. */
export function summarize(previous: ShareSample, current: ShareSample): ShareStats | null {
  const seconds = (current.timestamp - previous.timestamp) / 1000;
  const { best } = current;
  if (!best || seconds <= 0) return null;
  const { powerEfficientEncoder, qualityLimitationReason } = best;
  return {
    width: numberOf(best, 'frameWidth'),
    height: numberOf(best, 'frameHeight'),
    fps: Math.round(numberOf(best, 'framesPerSecond')),
    mbps: Math.max(0, ((current.bytes - previous.bytes) * 8) / seconds / 1e6),
    hardware: typeof powerEfficientEncoder === 'boolean' ? powerEfficientEncoder : null,
    limitedBy:
      qualityLimitationReason === 'cpu' || qualityLimitationReason === 'bandwidth'
        ? qualityLimitationReason
        : null,
  };
}

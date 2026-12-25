export const wait = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

export const describeError = (error: unknown) =>
  error instanceof Error ? `${error.name}: ${error.message}` : String(error);

export function stopStream(stream: MediaStream): void {
  for (const track of stream.getTracks()) track.stop();
}

export function captureVideo(): Promise<MediaStream> {
  return navigator.mediaDevices.getDisplayMedia({
    audio: false,
    video: {
      width: { max: 1920 },
      height: { max: 1080 },
      frameRate: { ideal: 60, max: 60 },
    },
  });
}

/** Captura o áudio do sistema. `restrictOwnAudio` ainda não está nos tipos do TypeScript. */
export async function captureSystemAudio(restrictOwnAudio: boolean): Promise<MediaStream> {
  const audio = {
    echoCancellation: false,
    noiseSuppression: false,
    autoGainControl: false,
    restrictOwnAudio,
  };
  const stream = await navigator.mediaDevices.getDisplayMedia({ audio, video: true });
  if (stream.getAudioTracks().length > 0) return stream;
  stopStream(stream);
  throw new Error('O sistema não entregou áudio.');
}

export function median(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

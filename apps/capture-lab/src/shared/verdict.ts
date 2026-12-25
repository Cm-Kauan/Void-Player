/** Medidas de um stream de áudio, em dBFS. O tom de teste só toca na fase "on". */
export interface AudioMeasurement {
  toneOffDb: number;
  toneOnDb: number;
  /** Volume geral com o tom desligado: música ou jogo de fora do app. */
  externalDb: number;
}

export type AudioRun = { ok: true; measurement: AudioMeasurement } | { ok: false; error: string };

export type AudioVerdict =
  'no-echo' | 'echo' | 'silent' | 'needs-external-sound' | 'control-failed' | 'capture-failed';

const TONE_RISE_DB = 12;
const EXTERNAL_FLOOR_DB = -60;

export const heardTone = (m: AudioMeasurement) => m.toneOnDb - m.toneOffDb >= TONE_RISE_DB;
export const heardExternal = (m: AudioMeasurement) => m.externalDb > EXTERNAL_FLOOR_DB;

/**
 * `control` captura tudo e precisa ouvir o tom: prova que a detecção funciona.
 * `restricted` deve perder o tom sem perder o som externo.
 */
export function judgeAudio(control: AudioRun, restricted: AudioRun): AudioVerdict {
  if (!restricted.ok) return 'capture-failed';
  if (heardTone(restricted.measurement)) return 'echo';
  if (!control.ok || !heardTone(control.measurement)) return 'control-failed';
  if (heardExternal(restricted.measurement)) return 'no-echo';
  return heardExternal(control.measurement) ? 'silent' : 'needs-external-sound';
}

export interface VideoMeasurement {
  codec: string;
  encoder: string;
  powerEfficient: boolean | null;
  width: number;
  height: number;
  /** Largura antes da codificação. Se `width` for menor, o WebRTC reduziu a imagem. */
  sourceWidth: number;
  capturedFps: number;
  encodedFps: number;
  receivedFps: number;
  encodeMsPerFrame: number;
  mbps: number;
  /** Rede local na própria máquina: não representa a latência pela internet. */
  jitterBufferMs: number;
  limitation: string;
  cpuCores: number;
  memoryMb: number;
}

export type EncoderKind = 'gpu' | 'cpu' | 'unknown';

export function encoderKind(encoder: string, powerEfficient: boolean | null): EncoderKind {
  if (powerEfficient === true) return 'gpu';
  if (/mediafoundation|d3d12|nvenc|amf|quicksync|vaapi/i.test(encoder)) return 'gpu';
  if (/openh264|libvpx|libaom/i.test(encoder)) return 'cpu';
  return 'unknown';
}

export type VideoVerdict = 'smooth' | 'downscaled' | 'low-capture' | 'low-encode';

export function judgeVideo(m: VideoMeasurement): VideoVerdict {
  // Codecs de GPU arredondam a largura em alguns pixels, daí a folga.
  const isDownscaled = m.width < m.sourceWidth * 0.95;
  if (m.encodedFps >= 55) return isDownscaled ? 'downscaled' : 'smooth';
  // Se a captura já entrega poucos quadros, a culpa não é do codificador.
  return m.capturedFps < 55 ? 'low-capture' : 'low-encode';
}

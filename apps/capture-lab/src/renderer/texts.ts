import {
  encoderKind,
  judgeVideo,
  type AudioVerdict,
  type EncoderKind,
  type VideoVerdict,
} from '../shared/verdict';
import type { CodecResult } from './video-test';

export type Tone = 'good' | 'warn' | 'bad';

export const audioTexts: Record<AudioVerdict, { tone: Tone; text: string }> = {
  'no-echo': {
    tone: 'good',
    text: 'Sem eco. O som do PC foi captado e o do Vortex ficou de fora.',
  },
  echo: { tone: 'bad', text: 'Há eco. O som do próprio app voltou na captura.' },
  silent: { tone: 'bad', text: 'A captura sem eco veio muda: perdeu também o som do PC.' },
  'needs-external-sound': {
    tone: 'warn',
    text: 'Faltou som externo. Toque uma música em outro programa e repita.',
  },
  'control-failed': {
    tone: 'warn',
    text: 'Inconclusivo: nem a captura completa ouviu o tom. Confira se o PC tem saída de som ativa e repita.',
  },
  'capture-failed': { tone: 'bad', text: 'O Windows não entregou o áudio do sistema.' },
};

const videoTexts: Record<VideoVerdict, { tone: Tone; text: string }> = {
  smooth: { tone: 'good', text: 'fluido' },
  downscaled: { tone: 'warn', text: 'só manteve os quadros reduzindo a resolução' },
  'low-capture': { tone: 'warn', text: 'a captura entregou poucos quadros' },
  'low-encode': { tone: 'bad', text: 'o codificador não acompanhou' },
};

const encoderTexts: Record<EncoderKind, string> = {
  gpu: 'placa de vídeo',
  cpu: 'processador',
  unknown: 'codificador não identificado',
};

export function describeCodec(result: CodecResult): { tone: Tone; title: string; text: string } {
  if (result.status === 'unsupported') {
    return { tone: 'warn', title: result.codec, text: 'Não disponível neste PC.' };
  }
  if (result.status === 'failed') {
    return { tone: 'bad', title: result.codec, text: `Falhou. ${result.error}` };
  }
  const m = result.measurement;
  const { tone, text } = videoTexts[judgeVideo(m)];
  return {
    tone,
    title: `${m.codec}, ${encoderTexts[encoderKind(m.encoder, m.powerEfficient)]}`,
    text: `${m.width}×${m.height}, ${m.encodedFps} FPS (captura a ${m.capturedFps}), ${m.mbps} Mbps: ${text}.`,
  };
}

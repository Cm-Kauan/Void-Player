import { describe, expect, it } from 'vitest';
import {
  encoderKind,
  judgeAudio,
  judgeVideo,
  type AudioRun,
  type VideoMeasurement,
} from '../src/shared/verdict';

const run = (toneOffDb: number, toneOnDb: number, externalDb: number): AudioRun => ({
  ok: true,
  measurement: { toneOffDb, toneOnDb, externalDb },
});
const control = run(-90, -20, -25);
const failed: AudioRun = { ok: false, error: 'x' };

describe('judgeAudio', () => {
  it.each([
    ['no-echo', control, run(-90, -90, -25)],
    ['echo', control, run(-90, -20, -25)],
    ['silent', control, run(-120, -120, -120)],
    ['needs-external-sound', run(-120, -20, -120), run(-120, -120, -120)],
    ['control-failed', run(-120, -120, -120), run(-120, -120, -120)],
    ['control-failed', failed, run(-90, -90, -25)],
    ['capture-failed', control, failed],
  ] as const)('%s', (verdict, controlRun, restricted) => {
    expect(judgeAudio(controlRun, restricted)).toBe(verdict);
  });

  it('aponta eco mesmo se o controle falhar', () => {
    expect(judgeAudio(failed, run(-90, -20, -25))).toBe('echo');
  });
});

describe('vídeo', () => {
  const video = (capturedFps: number, encodedFps: number, width = 1920) =>
    ({ capturedFps, encodedFps, width, sourceWidth: 1920 }) as VideoMeasurement;

  it('separa captura lenta de codificador lento', () => {
    expect(judgeVideo(video(60, 59))).toBe('smooth');
    expect(judgeVideo(video(60, 59, 960))).toBe('downscaled');
    expect(judgeVideo(video(30, 30))).toBe('low-capture');
    expect(judgeVideo(video(60, 35))).toBe('low-encode');
  });

  it('não chuta quem codificou quando faltam dados', () => {
    expect(encoderKind('MediaFoundationVideoEncodeAccelerator', null)).toBe('gpu');
    expect(encoderKind('OpenH264', false)).toBe('cpu');
    expect(encoderKind('desconhecido', null)).toBe('unknown');
  });
});

import { describe, expect, it } from 'vitest';
import { videoPublishOptions } from '../src/renderer/services/media/quality';
import { readSample, summarize } from '../src/renderer/services/media/share-stats';

const layer = (values: object) => ({ type: 'outbound-rtp', kind: 'video', ...values });

describe('estatísticas da transmissão', () => {
  it('soma o envio das camadas e descreve a maior em uso', () => {
    const before = readSample([
      layer({ timestamp: 1000, bytesSent: 0 }),
      layer({ timestamp: 1000, bytesSent: 0 }),
    ]);
    const after = readSample([
      { type: 'candidate-pair' },
      layer({ timestamp: 3000, bytesSent: 250_000, frameHeight: 540, framesPerSecond: 60 }),
      layer({
        timestamp: 3000,
        bytesSent: 1_750_000,
        frameWidth: 1920,
        frameHeight: 1080,
        framesPerSecond: 59.6,
        powerEfficientEncoder: true,
        qualityLimitationReason: 'bandwidth',
      }),
    ]);
    expect(summarize(before, after)).toEqual({
      width: 1920,
      height: 1080,
      fps: 60,
      mbps: 8,
      hardware: true,
      limitedBy: 'bandwidth',
    });
  });

  it('não inventa números quando nada é enviado ou o dado falta', () => {
    const idle = readSample([layer({ timestamp: 1000, bytesSent: 10, frameHeight: 1080 })]);
    expect(summarize(idle, { ...idle, timestamp: 3000 })).toBeNull();
    const active = readSample([layer({ timestamp: 3000, bytesSent: 10, framesPerSecond: 30 })]);
    expect(summarize(idle, active)).toMatchObject({ hardware: null, limitedBy: null });
  });
});

it('o limite escolhido vale para a versão principal, com outra menor abaixo', () => {
  const options = videoPublishOptions('1080p60', 3);
  expect(options.screenShareEncoding).toEqual({ maxBitrate: 3_000_000, maxFramerate: 60 });
  const [small] = options.screenShareSimulcastLayers ?? [];
  expect(small).toMatchObject({ width: 960, height: 540 });
  expect(small?.encoding.maxBitrate).toBe(1_000_000);
});

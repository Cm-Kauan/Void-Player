import type { AudioMeasurement, AudioRun } from '../shared/verdict';
import { captureSystemAudio, describeError, median, stopStream, wait } from './capture';

const TONE_HZ = 997;
const CYCLES = 6;
const SILENCE_DB = -120;

const toDb = (amplitude: number) => Math.max(SILENCE_DB, 20 * Math.log10(amplitude || 1e-9));

interface Probe {
  read(): { toneDb: number; overallDb: number };
}

function createProbe(context: AudioContext, stream: MediaStream): Probe {
  const analyser = new AnalyserNode(context, { fftSize: 8192, smoothingTimeConstant: 0 });
  context.createMediaStreamSource(new MediaStream(stream.getAudioTracks())).connect(analyser);
  const spectrum = new Float32Array(analyser.frequencyBinCount);
  const wave = new Float32Array(analyser.fftSize);
  const bin = Math.round((TONE_HZ * analyser.fftSize) / context.sampleRate);
  return {
    read() {
      analyser.getFloatFrequencyData(spectrum);
      analyser.getFloatTimeDomainData(wave);
      const toneDb = Math.max(SILENCE_DB, ...spectrum.slice(bin - 2, bin + 3));
      const power = wave.reduce((sum, sample) => sum + sample * sample, 0) / wave.length;
      return { toneDb, overallDb: toDb(Math.sqrt(power)) };
    },
  };
}

class Samples {
  readonly toneOff: number[] = [];
  readonly toneOn: number[] = [];
  readonly external: number[] = [];

  summarize(): AudioMeasurement {
    return {
      toneOffDb: Math.round(median(this.toneOff)),
      toneOnDb: Math.round(median(this.toneOn)),
      externalDb: Math.round(median(this.external)),
    };
  }
}

/**
 * Toca um tom pulsado pelo próprio app, como se fosse a voz de um amigo, e verifica
 * se ele volta em cada captura. As duas abrem juntas para ouvir exatamente o mesmo som.
 */
export async function runAudioTest(): Promise<{ control: AudioRun; restricted: AudioRun }> {
  const [control, restricted] = await Promise.allSettled([
    captureSystemAudio(false),
    captureSystemAudio(true),
  ]);
  const context = new AudioContext();
  try {
    await context.resume();
    const gain = new GainNode(context, { gain: 0 });
    const tone = new OscillatorNode(context, { frequency: TONE_HZ });
    tone.connect(gain).connect(context.destination);
    tone.start();

    const runs = [control, restricted].map((result) =>
      result.status === 'fulfilled'
        ? { probe: createProbe(context, result.value), samples: new Samples() }
        : { error: describeError(result.reason) },
    );

    for (let cycle = 0; cycle < CYCLES; cycle += 1) {
      for (const isOn of [false, true]) {
        gain.gain.setTargetAtTime(isOn ? 0.25 : 0, context.currentTime, 0.01);
        // Espera a latência da captura e a janela de análise antes de ler.
        await wait(700);
        for (const run of runs) {
          if (!run.probe) continue;
          const { toneDb, overallDb } = run.probe.read();
          if (isOn) run.samples.toneOn.push(toneDb);
          else {
            run.samples.toneOff.push(toneDb);
            run.samples.external.push(overallDb);
          }
        }
      }
    }

    const [controlRun, restrictedRun] = runs.map((run): AudioRun =>
      run.probe
        ? { ok: true, measurement: run.samples.summarize() }
        : { ok: false, error: run.error },
    );
    if (!controlRun || !restrictedRun) throw new Error('Medição incompleta.');
    return { control: controlRun, restricted: restrictedRun };
  } finally {
    await context.close();
    for (const result of [control, restricted]) {
      if (result.status === 'fulfilled') stopStream(result.value);
    }
  }
}

import type { VideoMeasurement } from '../shared/verdict';
import { describeError, wait } from './capture';

export const TARGET_BITRATE = 8_000_000;
const CODECS = ['H264', 'H265', 'AV1', 'VP8'];
const WARMUP_MS = 4_000;
const MEASURE_MS = 8_000;

export type CodecResult =
  | { status: 'measured'; measurement: VideoMeasurement }
  | { status: 'unsupported'; codec: string }
  | { status: 'failed'; codec: string; error: string };

/** Campos que o Chromium expõe e os tipos do TypeScript não listam por completo. */
type Stat = Record<string, number | string | boolean | undefined> & { type: string };

const round = (value: number, digits = 1) => Number(value.toFixed(digits));

function findStat(report: RTCStatsReport, type: string): Stat {
  for (const stat of report.values() as Iterable<Stat>) {
    if (stat.type === type && (stat.kind === undefined || stat.kind === 'video')) return stat;
  }
  throw new Error(`Estatística ausente: ${type}`);
}

const numberOf = (stat: Stat, key: string) => (typeof stat[key] === 'number' ? stat[key] : 0);

function findCodecs(name: string): RTCRtpCodec[] {
  const codecs = RTCRtpSender.getCapabilities('video')?.codecs ?? [];
  return codecs.filter(({ mimeType }) => mimeType.toUpperCase() === `VIDEO/${name}`);
}

/**
 * O WebRTC começa com cerca de 300 kbps e sobe aos poucos, reduzindo a imagem enquanto isso.
 * Partir da banda-alvo mede o codificador, e não essa subida.
 */
function withStartBitrate(sdp: string): string {
  const kbps = TARGET_BITRATE / 1000;
  const extra = `x-google-start-bitrate=${kbps};x-google-max-bitrate=${kbps}`;
  const withFmtp = new Set(Array.from(sdp.matchAll(/^a=fmtp:(\d+) /gm), ([, id]) => id));
  return sdp
    .replace(/^(a=fmtp:\d+ (?!apt=).*?)(\r?)$/gm, `$1;${extra}$2`)
    .replace(/^a=rtpmap:(\d+) VP8\/90000(\r?)$/gm, (line: string, id: string, cr: string) =>
      withFmtp.has(id) ? line : `${line}\na=fmtp:${id} ${extra}${cr}`,
    );
}

async function connect(from: RTCPeerConnection, to: RTCPeerConnection): Promise<void> {
  // Tudo acontece dentro deste PC: nenhum servidor STUN ou TURN é usado.
  from.onicecandidate = ({ candidate }) => void to.addIceCandidate(candidate ?? undefined);
  to.onicecandidate = ({ candidate }) => void from.addIceCandidate(candidate ?? undefined);
  await from.setLocalDescription();
  if (from.localDescription) await to.setRemoteDescription(from.localDescription);
  await to.setLocalDescription();
  if (to.localDescription) {
    const { type, sdp } = to.localDescription;
    await from.setRemoteDescription({ type, sdp: withStartBitrate(sdp) });
  }
}

async function snapshot(sender: RTCPeerConnection, receiver: RTCPeerConnection) {
  const [sent, received, usage] = await Promise.all([
    sender.getStats(),
    receiver.getStats(),
    window.lab.getUsage(),
  ]);
  return {
    source: findStat(sent, 'media-source'),
    outbound: findStat(sent, 'outbound-rtp'),
    inbound: findStat(received, 'inbound-rtp'),
    usage,
  };
}

async function measureCodec(track: MediaStreamTrack, codec: string): Promise<CodecResult> {
  const preferences = findCodecs(codec);
  if (preferences.length === 0) return { status: 'unsupported', codec };

  const sender = new RTCPeerConnection();
  const receiver = new RTCPeerConnection();
  const player = document.createElement('video');
  player.muted = true;
  try {
    receiver.ontrack = ({ track: remote }) => {
      player.srcObject = new MediaStream([remote]);
      void player.play().catch(() => undefined);
    };
    const transceiver = sender.addTransceiver(track, {
      direction: 'sendonly',
      sendEncodings: [{ maxBitrate: TARGET_BITRATE, maxFramerate: 60 }],
    });
    transceiver.setCodecPreferences(preferences);
    const parameters = transceiver.sender.getParameters();
    parameters.degradationPreference = 'maintain-framerate';
    await transceiver.sender.setParameters(parameters);
    await connect(sender, receiver);

    await wait(WARMUP_MS);
    const before = await snapshot(sender, receiver);
    await wait(MEASURE_MS);
    const after = await snapshot(sender, receiver);

    const delta = (kind: 'source' | 'outbound' | 'inbound', key: string) =>
      numberOf(after[kind], key) - numberOf(before[kind], key);
    const elapsed =
      (numberOf(after.outbound, 'timestamp') - numberOf(before.outbound, 'timestamp')) / 1000;
    const encodedFrames = delta('outbound', 'framesEncoded');
    if (encodedFrames === 0) throw new Error('Nenhum quadro foi codificado.');
    const { powerEfficientEncoder, encoderImplementation, qualityLimitationReason } =
      after.outbound;

    return {
      status: 'measured',
      measurement: {
        codec,
        encoder: String(encoderImplementation ?? 'desconhecido'),
        powerEfficient: typeof powerEfficientEncoder === 'boolean' ? powerEfficientEncoder : null,
        width: numberOf(after.outbound, 'frameWidth'),
        height: numberOf(after.outbound, 'frameHeight'),
        sourceWidth: numberOf(after.source, 'width'),
        capturedFps: round(delta('source', 'frames') / elapsed),
        encodedFps: round(encodedFrames / elapsed),
        receivedFps: round(delta('inbound', 'framesDecoded') / elapsed),
        encodeMsPerFrame: round((delta('outbound', 'totalEncodeTime') * 1000) / encodedFrames, 2),
        mbps: round((delta('outbound', 'bytesSent') * 8) / elapsed / 1e6, 2),
        jitterBufferMs: round(
          (delta('inbound', 'jitterBufferDelay') * 1000) /
            Math.max(1, delta('inbound', 'jitterBufferEmittedCount')),
        ),
        limitation: String(qualityLimitationReason ?? 'desconhecida'),
        cpuCores: round((after.usage.cpuSeconds - before.usage.cpuSeconds) / elapsed, 2),
        memoryMb: after.usage.memoryMb,
      },
    };
  } catch (error) {
    return { status: 'failed', codec, error: describeError(error) };
  } finally {
    player.srcObject = null;
    sender.close();
    receiver.close();
  }
}

/** Lê o brilho médio (0 a 255) da captura para detectar tela preta. */
async function readBrightness(track: MediaStreamTrack): Promise<number> {
  const video = document.createElement('video');
  video.muted = true;
  video.srcObject = new MediaStream([track]);
  await Promise.race([video.play(), wait(3_000)]);
  const canvas = new OffscreenCanvas(64, 36);
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context || video.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) {
    throw new Error('A captura não entregou nenhuma imagem.');
  }
  context.drawImage(video, 0, 0, canvas.width, canvas.height);
  video.srcObject = null;
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  let sum = 0;
  for (let i = 0; i < data.length; i += 4) {
    sum += ((data[i] ?? 0) + (data[i + 1] ?? 0) + (data[i + 2] ?? 0)) / 3;
  }
  return round(sum / (data.length / 4));
}

export interface VideoTestResult {
  brightness: number;
  codecs: CodecResult[];
}

export async function runVideoTest(
  stream: MediaStream,
  onProgress: (codec: string, index: number, total: number) => void,
): Promise<VideoTestResult> {
  const [track] = stream.getVideoTracks();
  if (!track) throw new Error('A captura não tem vídeo.');
  // Prioriza fluidez, como um jogo exige.
  track.contentHint = 'motion';

  const codecs: CodecResult[] = [];
  const brightness = await readBrightness(track);
  for (const [index, codec] of CODECS.entries()) {
    if (track.readyState === 'ended') throw new Error('A captura foi encerrada durante o teste.');
    onProgress(codec, index + 1, CODECS.length);
    codecs.push(await measureCodec(track, codec));
  }
  return { brightness, codecs };
}

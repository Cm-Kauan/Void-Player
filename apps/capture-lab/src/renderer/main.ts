import type { SourceKind, SystemInfo } from '../shared/lab';
import { encoderKind, judgeAudio, judgeVideo, type AudioRun } from '../shared/verdict';
import { runAudioTest } from './audio-test';
import { captureVideo, describeError, stopStream, wait } from './capture';
import { audioTexts, describeCodec, type Tone } from './texts';
import { runVideoTest, TARGET_BITRATE, type VideoTestResult } from './video-test';

const BLACK_BRIGHTNESS = 2;

function element<T extends HTMLElement>(id: string, type: new () => T): T {
  const found = document.getElementById(id);
  if (!(found instanceof type)) throw new Error(`Elemento ausente: ${id}`);
  return found;
}

const live = element('live', HTMLParagraphElement);
const sourceList = element('sources', HTMLDivElement);
const refresh = element('refresh', HTMLButtonElement);
const videoButton = element('run-video', HTMLButtonElement);
const audioButton = element('run-audio', HTMLButtonElement);
const videoResult = element('video-result', HTMLDivElement);
const audioResult = element('audio-result', HTMLDivElement);
const copyButton = element('copy', HTMLButtonElement);
const saveButton = element('save', HTMLButtonElement);
const reportStatus = element('report-status', HTMLSpanElement);
const reportView = element('report', HTMLPreElement);

interface Report {
  createdAt: string;
  system: SystemInfo | null;
  video: (VideoTestResult & { source: SourceKind; targetMbps: number; verdicts: string[] })[];
  audio: { verdict: string; control: AudioRun; restricted: AudioRun }[];
  errors: string[];
}

const report: Report = {
  createdAt: new Date().toISOString(),
  system: null,
  video: [],
  audio: [],
  errors: [],
};
let selectedKind: SourceKind | undefined;
let busy = false;

function updateControls(): void {
  const canRun = selectedKind !== undefined && !busy;
  videoButton.disabled = !canRun;
  audioButton.disabled = !canRun;
  refresh.disabled = busy;
  for (const button of sourceList.querySelectorAll('button')) button.disabled = busy;
  const hasReport = report.video.length + report.audio.length + report.errors.length > 0;
  copyButton.disabled = !hasReport;
  saveButton.disabled = !hasReport;
  reportView.hidden = !hasReport;
  reportView.textContent = JSON.stringify(report, null, 2);
}

function showLive(text: string | null): void {
  live.hidden = text === null;
  live.textContent = text;
}

function addResult(target: HTMLElement, tone: Tone, title: string, text: string): void {
  const row = document.createElement('div');
  const strong = document.createElement('strong');
  row.className = 'result';
  strong.dataset.tone = tone;
  strong.textContent = title;
  row.append(strong, document.createElement('br'), text);
  target.append(row);
}

async function loadSources(): Promise<void> {
  selectedKind = undefined;
  try {
    const sources = await window.lab.listSources();
    sourceList.replaceChildren(
      ...sources.map((source) => {
        const button = document.createElement('button');
        const image = document.createElement('img');
        const label = document.createElement('span');
        button.type = 'button';
        button.setAttribute('role', 'radio');
        button.setAttribute('aria-checked', 'false');
        button.title = source.name;
        image.alt = '';
        if (source.thumbnail) image.src = source.thumbnail;
        label.textContent = source.kind === 'screen' ? `Monitor: ${source.name}` : source.name;
        button.append(image, label);
        button.addEventListener('click', () => {
          void window.lab.selectSource(source.id).then(() => {
            for (const other of sourceList.children) other.setAttribute('aria-checked', 'false');
            button.setAttribute('aria-checked', 'true');
            selectedKind = source.kind;
            updateControls();
          });
        });
        return button;
      }),
    );
    if (sources.length === 0) sourceList.textContent = 'Nenhum monitor ou janela encontrado.';
  } catch (error) {
    sourceList.textContent = `Não foi possível listar as janelas. ${describeError(error)}`;
  }
  updateControls();
}

/** Impede testes simultâneos e registra qualquer falha no relatório. */
async function runTest(
  name: string,
  target: HTMLElement,
  test: () => Promise<void>,
): Promise<void> {
  if (busy) return;
  busy = true;
  target.replaceChildren();
  updateControls();
  try {
    await test();
  } catch (error) {
    const message = describeError(error);
    report.errors.push(`${name}: ${message}`);
    addResult(target, 'bad', 'O teste não terminou', message);
  } finally {
    busy = false;
    showLive(null);
    updateControls();
  }
}

async function testVideo(): Promise<void> {
  const source = selectedKind;
  if (!source) return;
  const stream = await captureVideo();
  try {
    for (let seconds = 8; seconds > 0; seconds -= 1) {
      showLive(`Capturando sua tela. Volte ao jogo: começa em ${seconds} s`);
      await wait(1_000);
    }
    const result = await runVideoTest(stream, (codec, index, total) =>
      showLive(`Capturando sua tela. Medindo ${codec} (${index} de ${total})`),
    );
    if (result.brightness < BLACK_BRIGHTNESS) {
      addResult(
        videoResult,
        'bad',
        'Imagem preta',
        'O jogo não apareceu na captura. Use "janela sem bordas" ou capture o monitor inteiro.',
      );
    }
    for (const codec of result.codecs) {
      const { tone, title, text } = describeCodec(codec);
      addResult(videoResult, tone, title, text);
    }
    const verdicts = result.codecs.map((codec) => {
      if (codec.status !== 'measured') return `${codec.codec}: ${codec.status}`;
      const m = codec.measurement;
      return `${m.codec}: ${judgeVideo(m)}, ${encoderKind(m.encoder, m.powerEfficient)}`;
    });
    report.video.push({ source, targetMbps: TARGET_BITRATE / 1e6, verdicts, ...result });
  } finally {
    stopStream(stream);
  }
}

async function testAudio(): Promise<void> {
  showLive('Capturando o som do PC. Você vai ouvir bipes');
  const { control, restricted } = await runAudioTest();
  const verdict = judgeAudio(control, restricted);
  const { tone, text } = audioTexts[verdict];
  const detail = restricted.ok ? '' : ` ${restricted.error}`;
  addResult(audioResult, tone, 'Áudio do sistema', text + detail);
  report.audio.push({ verdict, control, restricted });
}

refresh.addEventListener('click', () => void loadSources());
videoButton.addEventListener('click', () => void runTest('video', videoResult, testVideo));
audioButton.addEventListener('click', () => void runTest('audio', audioResult, testAudio));
copyButton.addEventListener('click', () => {
  void window.lab.copyReport(JSON.stringify(report, null, 2)).then(
    () => (reportStatus.textContent = 'Copiado.'),
    () => (reportStatus.textContent = 'Não foi possível copiar.'),
  );
});
saveButton.addEventListener('click', () => {
  void window.lab.saveReport(JSON.stringify(report, null, 2)).then(
    (saved) => (reportStatus.textContent = saved ? 'Salvo.' : ''),
    () => (reportStatus.textContent = 'Não foi possível salvar.'),
  );
});

window.lab.getSystemInfo().then(
  (system) => {
    report.system = system;
    updateControls();
  },
  (error: unknown) => {
    report.errors.push(`sistema: ${describeError(error)}`);
    updateControls();
  },
);
void loadSources();

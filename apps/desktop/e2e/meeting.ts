import { expect, type Page } from '@playwright/test';
import type { LaunchOptions } from './launch';
import { signUp, type Person } from './people';

/** Microfone de teste do Chromium, que apita sozinho: as máquinas de CI não têm um de verdade. */
export const FAKE_MIC = ['--use-fake-device-for-media-stream'];

/** Abre os apps de Ana e Bia na mesma sala, com a mídia conectada. */
export async function meet(
  options: { ana?: LaunchOptions; bia?: LaunchOptions } = {},
): Promise<[Person, Person]> {
  const people = await Promise.all([
    signUp('Ana', options.ana ?? { args: FAKE_MIC }),
    signUp('Bia', options.bia ?? { args: FAKE_MIC }),
  ]);
  const [ana, bia] = people;
  for (const { page } of people) await recordPlayers(page);

  await ana.page.getByRole('button', { name: 'Criar sala' }).click();
  await ana.page.getByLabel('Nome da sala').fill('Sala');
  await ana.page.getByRole('dialog').getByRole('button', { name: 'Criar sala' }).click();
  await ana.page.getByRole('button', { name: /Copiar código/ }).click();
  const code = await ana.app.evaluate(({ clipboard }) => clipboard.readText());
  await bia.page.getByRole('button', { name: 'Entrar com código' }).click();
  await bia.page.getByLabel('Código da sala').fill(code);
  await bia.page.getByRole('button', { name: 'Entrar na sala' }).click();
  for (const { page } of people) await expect(page.getByText('Voz conectada')).toBeVisible();
  return people;
}

/** As vozes tocam em elementos fora da página; guarda referência a eles para medir o som. */
const recordPlayers = (page: Page) =>
  page.evaluate(() => {
    const players = new Set<HTMLMediaElement>();
    Object.assign(window, { players });
    const { play } = HTMLMediaElement.prototype;
    HTMLMediaElement.prototype.play = function (this: HTMLMediaElement) {
      players.add(this);
      return play.call(this);
    };
  });

/**
 * Maior volume ouvido em cerca de 1,5 s nos sons recebidos, já com o ajuste da pessoa.
 * Com `ignoreVolume`, mede o que chegou mesmo que ela tenha zerado o volume.
 */
export const heardLevel = (page: Page, { ignoreVolume = false } = {}) =>
  page.evaluate(async (ignoreVolume) => {
    const { players } = window as unknown as { players: Set<HTMLMediaElement> };
    const context = new AudioContext();
    let peak = 0;
    const probes = [...players]
      .filter(({ srcObject }) => (srcObject as MediaStream | null)?.getAudioTracks().length)
      .map((player) => {
        const analyser = new AnalyserNode(context);
        context.createMediaStreamSource(player.srcObject as MediaStream).connect(analyser);
        return { player, analyser, wave: new Float32Array(analyser.fftSize) };
      });
    for (let i = 0; i < 50; i += 1) {
      await new Promise((resolve) => setTimeout(resolve, 30));
      for (const { player, analyser, wave } of probes) {
        analyser.getFloatTimeDomainData(wave);
        const volume = ignoreVolume ? 1 : player.volume;
        peak = Math.max(peak, volume * Math.max(...wave.map(Math.abs)));
      }
    }
    await context.close();
    return peak;
  }, ignoreVolume);

/** Abre ou reaproveita uma janela de teste na tela da pessoa. */
const showWindow = (person: Person, title: string, html: string, color = '#000000') =>
  person.app.evaluate(
    ({ BrowserWindow }, page) => {
      const target =
        BrowserWindow.getAllWindows().find((window) => window.getTitle() === page.title) ??
        new BrowserWindow({
          title: page.title,
          width: 900,
          height: 300,
          center: true,
          alwaysOnTop: true,
        });
      target.setBackgroundColor(page.color);
      // Sem o charset, a página seria lida como Latin-1 e o título sairia trocado.
      return target.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(page.html)}`);
    },
    { title, html, color },
  );

/** Janela lisa, para reconhecer a imagem do outro lado. */
export const paint = (person: Person, color: string) =>
  showWindow(
    person,
    'Alvo do teste',
    `<title>Alvo do teste</title><body style="background:${color}">`,
    color,
  );

/** Cor do centro do vídeo que a pessoa está vendo. */
export const seenColor = (page: Page) =>
  page.locator('video').evaluate((element) => {
    const video = element as HTMLVideoElement;
    const canvas = new OffscreenCanvas(1, 1);
    const context = canvas.getContext('2d');
    if (!context || !video.videoWidth) return 'sem imagem';
    const { videoWidth: width, videoHeight: height } = video;
    context.drawImage(video, width / 2 - 10, height / 2 - 10, 20, 20, 0, 0, 1, 1);
    const [red = 0, green = 0, blue = 0] = context.getImageData(0, 0, 1, 1).data;
    if (red > 180 && green < 90 && blue > 180) return 'magenta';
    if (red < 90 && green > 180 && blue < 90) return 'verde';
    return `rgb(${red}, ${green}, ${blue})`;
  });

/** Bits do relógio: a hora em milissegundos volta a zero a cada 65 s. */
const CLOCK_BITS = 16;

/**
 * Janela que mostra, a cada quadro, a hora atual em faixas pretas e brancas, entre uma faixa
 * vermelha e uma azul. Como os dois apps estão no mesmo computador, quem assiste compara a hora
 * da imagem com a própria e obtém o atraso de tela a tela.
 */
export const showClock = (person: Person) =>
  showWindow(
    person,
    'Relógio do teste',
    `<title>Relógio do teste</title>
<style>html,body{margin:0;height:100%;overflow:hidden;background:#000}canvas{display:block}</style>
<canvas></canvas>
<script>
const canvas = document.querySelector('canvas');
const context = canvas.getContext('2d');
const bits = ${CLOCK_BITS};
function draw() {
  canvas.width = innerWidth;
  canvas.height = innerHeight;
  const unit = innerWidth / (bits + 2);
  const time = Date.now() % 2 ** bits;
  context.fillStyle = '#ff0000';
  context.fillRect(0, 0, unit, innerHeight);
  for (let bit = 0; bit < bits; bit += 1) {
    context.fillStyle = (time >> (bits - 1 - bit)) & 1 ? '#ffffff' : '#000000';
    context.fillRect(Math.floor((bit + 1) * unit), 0, Math.ceil(unit), innerHeight);
  }
  context.fillStyle = '#0000ff';
  context.fillRect(Math.floor((bits + 1) * unit), 0, Math.ceil(unit), innerHeight);
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);
</script>`,
  );

export interface Latency {
  frames: number;
  median: number;
  p95: number;
}

/**
 * Lê o relógio de `showClock` em cada quadro que chega ao vídeo, durante `seconds`.
 * Quadros que não dão para ler, como os de uma imagem ainda borrada, ficam de fora.
 */
export async function measureLatency(page: Page, seconds: number): Promise<Latency> {
  const delays = await page.locator('video').evaluate(
    (element, { seconds, bits }) => {
      const video = element as HTMLVideoElement;
      const canvas = new OffscreenCanvas(1, 1);
      const context = canvas.getContext('2d', { willReadFrequently: true });
      type Mark = 'red' | 'blue' | 0 | 1 | null;
      const markOf = (red = 0, green = 0, blue = 0): Mark => {
        if (red > 150 && green < 110 && blue < 110) return 'red';
        if (blue > 150 && red < 110 && green < 110) return 'blue';
        if (red > 150 && green > 150 && blue > 150) return 1;
        if (red < 100 && green < 100 && blue < 100) return 0;
        return null;
      };
      const read = (): number | null => {
        const { videoWidth: width, videoHeight: height } = video;
        if (!context || !width) return null;
        canvas.width = width;
        context.drawImage(video, 0, Math.floor(height / 2), width, 1, 0, 0, width, 1);
        const row = context.getImageData(0, 0, width, 1).data;
        const at = (x: number) => markOf(row[x * 4], row[x * 4 + 1], row[x * 4 + 2]);
        let x = 0;
        while (x < width && at(x) !== 'red') x += 1;
        const redStart = x;
        while (x < width && at(x) === 'red') x += 1;
        const start = x;
        while (x < width && at(x) !== 'blue') x += 1;
        if (x >= width) return null;
        const unit = (x - start) / bits;
        // A faixa vermelha tem a largura de um bit; outra medida indica que não é o relógio.
        if (unit < 3 || Math.abs(start - redStart - unit) > unit / 2) return null;
        let value = 0;
        for (let bit = 0; bit < bits; bit += 1) {
          const mark = at(Math.round(start + (bit + 0.5) * unit));
          if (mark !== 0 && mark !== 1) return null;
          value = value * 2 + mark;
        }
        return value;
      };
      return new Promise<number[]>((resolve) => {
        const found: number[] = [];
        const end = performance.now() + seconds * 1000;
        const onFrame = () => {
          const shown = read();
          if (shown !== null) {
            const period = 2 ** bits;
            const delay = (((Date.now() - shown) % period) + period) % period;
            // Mais que 5 s é leitura errada, e não atraso.
            if (delay < 5_000) found.push(delay);
          }
          if (performance.now() < end) video.requestVideoFrameCallback(onFrame);
          else resolve(found);
        };
        video.requestVideoFrameCallback(onFrame);
      });
    },
    { seconds, bits: CLOCK_BITS },
  );
  const sorted = delays.sort((a, b) => a - b);
  const at = (share: number) =>
    sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))];
  return { frames: sorted.length, median: at(0.5) ?? NaN, p95: at(0.95) ?? NaN };
}

export async function share(
  person: Person,
  kind: 'Monitores' | 'Janelas',
  name?: string,
  audio = false,
): Promise<void> {
  const { page } = person;
  await page.getByRole('button', { name: 'Transmitir tela' }).click();
  const group = page.getByRole('group', { name: kind });
  await (name ? group.getByText(name) : group.locator('label').first()).click();
  if (audio) await page.getByLabel('Enviar o som do PC').check();
  await page.getByRole('button', { name: 'Transmitir', exact: true }).click();
}

export const sharingBar = (page: Page) =>
  page.getByRole('region', { name: 'Transmissão em andamento' });
export const stage = (page: Page, name = 'Ana') =>
  page.getByRole('region', { name: `Transmissão de ${name}` });
export const windowTitles = (person: Person) =>
  person.app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()
      .map((window) => window.getTitle())
      .join('|'),
  );

/** Mostra uma medição. No GitHub, ela também vira um aviso no resumo da execução. */
export function report(title: string, text: string): void {
  const os = { linux: 'Linux', win32: 'Windows', darwin: 'macOS' }[process.platform as string];
  console.log(process.env.GITHUB_ACTIONS ? `::notice title=${title} (${os})::${text}` : text);
}

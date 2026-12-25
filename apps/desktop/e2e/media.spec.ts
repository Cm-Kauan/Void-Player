import { spawn, type ChildProcess } from 'node:child_process';
import { expect, test, type Page } from '@playwright/test';
import { launchApp } from './launch';
import { participants, PASSWORD, signUp, type Person } from './people';
import { startServer, stopServer } from './server';

/** Microfone de teste do Chromium, que apita sozinho: as máquinas de CI não têm um de verdade. */
const FAKE_MIC = ['--use-fake-device-for-media-stream'];

let server: ChildProcess;
let ana: Person;
let bia: Person;

/** Abre os dois apps na mesma sala, com a mídia conectada. */
async function meet(anaArgs: string[]): Promise<void> {
  [ana, bia] = await Promise.all([signUp('Ana', anaArgs), signUp('Bia', FAKE_MIC)]);
  for (const { page } of [ana, bia]) await recordPlayers(page);

  await ana.page.getByRole('button', { name: 'Criar sala' }).click();
  await ana.page.getByLabel('Nome da sala').fill('Sala');
  await ana.page.getByRole('dialog').getByRole('button', { name: 'Criar sala' }).click();
  await ana.page.getByRole('button', { name: /Copiar código/ }).click();
  const code = await ana.app.evaluate(({ clipboard }) => clipboard.readText());
  await bia.page.getByRole('button', { name: 'Entrar com código' }).click();
  await bia.page.getByLabel('Código da sala').fill(code);
  await bia.page.getByRole('button', { name: 'Entrar na sala' }).click();
  for (const { page } of [ana, bia]) await expect(page.getByText('Voz conectada')).toBeVisible();
}

test.beforeEach(async () => {
  server = await startServer();
});

test.afterEach(async () => {
  await Promise.all([ana, bia].map((person) => person.close()));
  await stopServer(server);
});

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

/** Maior volume ouvido em cerca de 1,5 s nas vozes recebidas, já com o ajuste da pessoa. */
const heardLevel = (page: Page) =>
  page.evaluate(async () => {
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
        peak = Math.max(peak, player.volume * Math.max(...wave.map(Math.abs)));
      }
    }
    await context.close();
    return peak;
  });

/** Janela lisa na tela de Ana, para reconhecer a imagem do outro lado. */
const paint = (person: Person, color: string) =>
  person.app.evaluate(({ BrowserWindow }, value) => {
    const title = 'Alvo do teste';
    const target =
      BrowserWindow.getAllWindows().find((window) => window.getTitle() === title) ??
      new BrowserWindow({ title, width: 600, height: 400, center: true, alwaysOnTop: true });
    target.setBackgroundColor(value);
    const html = `<title>${title}</title><body style="background:${value}">`;
    return target.loadURL(`data:text/html,${encodeURIComponent(html)}`);
  }, color);

/** Cor do centro do vídeo que a pessoa está vendo. */
const seenColor = (page: Page) =>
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

async function share(kind: 'Monitores' | 'Janelas', name?: string, audio = false): Promise<void> {
  await ana.page.getByRole('button', { name: 'Transmitir tela' }).click();
  const group = ana.page.getByRole('group', { name: kind });
  await (name ? group.getByText(name) : group.locator('label').first()).click();
  if (audio) await ana.page.getByLabel('Enviar o som do PC').check();
  await ana.page.getByRole('button', { name: 'Transmitir', exact: true }).click();
}

const sharingBar = () => ana.page.getByRole('region', { name: 'Transmissão em andamento' });
const stage = () => bia.page.getByRole('region', { name: 'Transmissão de Ana' });
const anaTitle = () =>
  ana.app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()
      .map((window) => window.getTitle())
      .join('|'),
  );

test('transmite a tela real, com aviso, tela cheia e fim nos dois lados', async () => {
  await meet(FAKE_MIC);
  await paint(ana, '#ff00ff');
  await share('Monitores');
  await expect(sharingBar()).toContainText('Você está transmitindo sua tela');
  expect(await anaTitle()).toContain('Transmitindo sua tela');
  await expect.poll(() => seenColor(bia.page), { timeout: 15_000 }).toBe('magenta');

  await paint(ana, '#00ff00');
  await expect.poll(() => seenColor(bia.page)).toBe('verde');
  await expect(sharingBar()).toContainText(/\d+×\d+, \d+ FPS, [\d,]+ Mbps/);

  await stage().getByRole('button', { name: 'Tela cheia' }).click();
  await expect(stage().getByRole('button', { name: 'Sair da tela cheia' })).toBeVisible();
  await stage().getByRole('button', { name: 'Sair da tela cheia' }).click();

  // O aviso acompanha quem transmite em qualquer tela do app.
  await ana.page.getByRole('navigation').getByRole('button', { name: 'Amigos' }).click();
  await expect(sharingBar()).toBeVisible();
  await sharingBar().getByRole('button', { name: 'Parar' }).click();
  await expect(sharingBar()).toBeHidden();
  await expect(stage()).toBeHidden();
  expect(await anaTitle()).not.toContain('Transmitindo');
});

test('fechar a janela transmitida encerra a transmissão', async () => {
  await meet(FAKE_MIC);
  await paint(ana, '#ff00ff');
  await share('Janelas', 'Alvo do teste');
  await expect.poll(() => seenColor(bia.page), { timeout: 15_000 }).toBe('magenta');
  await ana.app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()
      .find((window) => window.getTitle() === 'Alvo do teste')
      ?.destroy(),
  );
  await expect(ana.page.getByText('A transmissão terminou')).toBeVisible();
  await expect(sharingBar()).toBeHidden();
  await expect(stage()).toBeHidden();
});

test('voz começa desligada, chega ao outro lado e obedece ao volume', async () => {
  await meet(FAKE_MIC);
  const voices = participants(bia.page);
  await expect(voices.getByRole('img', { name: 'Microfone desligado' })).toHaveCount(2);
  expect(await heardLevel(bia.page)).toBe(0);

  await ana.page.getByRole('button', { name: 'Ligar microfone' }).click();
  await expect(voices.getByRole('img', { name: 'Microfone ligado' })).toHaveCount(1);
  await expect.poll(() => heardLevel(bia.page)).toBeGreaterThan(0.01);

  await bia.page.getByLabel('Volume da voz de Ana').fill('0');
  expect(await heardLevel(bia.page)).toBe(0);
  await bia.page.getByLabel('Volume da voz de Ana').fill('50');
  expect(await heardLevel(bia.page)).toBeGreaterThan(0.005);

  await ana.page.getByRole('button', { name: 'Desligar microfone' }).click();
  await expect(voices.getByRole('img', { name: 'Microfone desligado' })).toHaveCount(2);
});

test('sair da sala corta voz e transmissão na hora', async () => {
  await meet(FAKE_MIC);
  await paint(ana, '#ff00ff');
  await ana.page.getByRole('button', { name: 'Ligar microfone' }).click();
  await share('Monitores');
  await expect.poll(() => seenColor(bia.page), { timeout: 15_000 }).toBe('magenta');
  await ana.page.getByRole('button', { name: 'Sair', exact: true }).click();
  await expect(stage()).toBeHidden();
  await expect(sharingBar()).toBeHidden();
  await expect(ana.page.getByText('Voz conectada')).toBeHidden();
  expect(await anaTitle()).not.toContain('Transmitindo');
});

/** Toca um tom fora do app, como um jogo faria. */
function playTone(): ChildProcess {
  const rate = 48_000;
  const samples = Int16Array.from({ length: rate * 40 }, (_, i) =>
    Math.round(9_000 * Math.sin((i * 2 * Math.PI * 700) / rate)),
  );
  const player = spawn('paplay', ['--raw', `--rate=${rate}`, '--channels=1', '--format=s16le'], {
    stdio: ['pipe', 'ignore', 'inherit'],
  });
  player.stdin?.on('error', () => undefined);
  player.stdin?.end(Buffer.from(samples.buffer));
  return player;
}

test('o som do PC chega a quem assiste, só quando é ligado', async () => {
  test.skip(process.platform !== 'linux', 'O Windows da CI não tem saída de som.');
  // O microfone de teste do Chromium também silencia o som do sistema, então Ana não o usa.
  await meet([]);
  const tone = playTone();
  try {
    await share('Monitores');
    await expect(stage()).toContainText('Sem som do PC');
    await sharingBar().getByRole('button', { name: 'Parar' }).click();
    await expect(stage()).toBeHidden();

    await share('Monitores', undefined, true);
    await expect(sharingBar()).toContainText('e o som do PC');
    await expect.poll(() => heardLevel(bia.page), { timeout: 15_000 }).toBeGreaterThan(0.05);
    await bia.page.getByLabel('Volume da transmissão de Ana').fill('0');
    expect(await heardLevel(bia.page)).toBe(0);
    await sharingBar().getByRole('button', { name: 'Desligar som' }).click();
    await expect(stage()).toContainText('Sem som do PC');
    await expect(sharingBar()).toBeVisible();
  } finally {
    tone.kill();
  }
});

test('a mesma conta em outro computador assume a voz, sem disputa', async () => {
  await meet(FAKE_MIC);
  const other = await launchApp(undefined, FAKE_MIC);
  try {
    await other.page.getByLabel('E-mail').fill(`${ana.username}@example.com`);
    await other.page.getByLabel('Senha').fill(PASSWORD);
    await other.page.getByRole('button', { name: 'Entrar' }).click();
    await expect(other.page.getByText('Voz conectada')).toBeVisible();
    await expect(ana.page.getByText('Em uso em outro computador')).toBeVisible();
    await ana.page.getByRole('button', { name: 'Usar aqui' }).click();
    await expect(ana.page.getByText('Voz conectada')).toBeVisible();
    await expect(other.page.getByText('Em uso em outro computador')).toBeVisible();
  } finally {
    await other.close();
  }
});

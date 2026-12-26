import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { launchApp } from './launch';
import {
  FAKE_MIC,
  heardLevel,
  measureLatency,
  meet,
  paint,
  report,
  seenColor,
  share,
  sharingBar,
  showClock,
  stage,
  windowTitles,
} from './meeting';
import { participants, PASSWORD, type Person } from './people';
import { startServer, stopServer } from './server';

let server: ChildProcess;
let ana: Person;
let bia: Person;

test.beforeEach(async () => {
  server = await startServer();
});

test.afterEach(async () => {
  await Promise.all([ana, bia].map((person) => person.close()));
  await stopServer(server);
});

test('transmite a tela real, com aviso, tela cheia e fim nos dois lados', async () => {
  [ana, bia] = await meet();
  await paint(ana, '#ff00ff');
  await share(ana, 'Monitores');
  await expect(sharingBar(ana.page)).toContainText('Você está transmitindo sua tela');
  expect(await windowTitles(ana)).toContain('Transmitindo sua tela');
  await expect.poll(() => seenColor(bia.page), { timeout: 15_000 }).toBe('magenta');

  await paint(ana, '#00ff00');
  await expect.poll(() => seenColor(bia.page)).toBe('verde');
  await expect(sharingBar(ana.page)).toContainText(/\d+×\d+, \d+ FPS, [\d,]+ Mbps/);

  await stage(bia.page).getByRole('button', { name: 'Tela cheia' }).click();
  await expect(stage(bia.page).getByRole('button', { name: 'Sair da tela cheia' })).toBeVisible();
  await stage(bia.page).getByRole('button', { name: 'Sair da tela cheia' }).click();

  // O aviso acompanha quem transmite em qualquer tela do app.
  await ana.page.getByRole('navigation').getByRole('button', { name: 'Amigos' }).click();
  await expect(sharingBar(ana.page)).toBeVisible();
  await sharingBar(ana.page).getByRole('button', { name: 'Parar' }).click();
  await expect(sharingBar(ana.page)).toBeHidden();
  await expect(stage(bia.page)).toBeHidden();
  expect(await windowTitles(ana)).not.toContain('Transmitindo');
});

test('a imagem chega com menos de 300 ms de atraso, de tela a tela', async () => {
  [ana, bia] = await meet();
  await showClock(ana);
  await share(ana, 'Janelas', 'Relógio do teste');
  await expect(stage(bia.page)).toBeVisible();
  // Espera a imagem firmar: a primeira transmissão começa leve e sobe aos poucos.
  await expect
    .poll(async () => (await measureLatency(bia.page, 1)).frames, { timeout: 20_000 })
    .toBeGreaterThan(10);
  const latency = await measureLatency(bia.page, 10);
  await test.info().attach('latencia.json', { body: JSON.stringify(latency, null, 2) });
  report(
    'Atraso de tela a tela',
    `Mediana de ${latency.median} ms e 95% abaixo de ${latency.p95} ms, em ${latency.frames} quadros.`,
  );
  expect(latency.frames).toBeGreaterThan(100);
  expect(latency.median).toBeLessThan(300);
});

test('fechar a janela transmitida encerra a transmissão', async () => {
  [ana, bia] = await meet();
  await paint(ana, '#ff00ff');
  await share(ana, 'Janelas', 'Alvo do teste');
  await expect.poll(() => seenColor(bia.page), { timeout: 15_000 }).toBe('magenta');
  await ana.app.evaluate(({ BrowserWindow }) =>
    BrowserWindow.getAllWindows()
      .find((window) => window.getTitle() === 'Alvo do teste')
      ?.destroy(),
  );
  await expect(ana.page.getByText('A transmissão terminou')).toBeVisible();
  await expect(sharingBar(ana.page)).toBeHidden();
  await expect(stage(bia.page)).toBeHidden();
});

test('voz começa desligada, chega ao outro lado e obedece ao volume', async () => {
  [ana, bia] = await meet();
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
  [ana, bia] = await meet();
  await paint(ana, '#ff00ff');
  await ana.page.getByRole('button', { name: 'Ligar microfone' }).click();
  await share(ana, 'Monitores');
  await expect.poll(() => seenColor(bia.page), { timeout: 15_000 }).toBe('magenta');
  await ana.page.getByRole('button', { name: 'Sair', exact: true }).click();
  await expect(stage(bia.page)).toBeHidden();
  await expect(sharingBar(ana.page)).toBeHidden();
  await expect(ana.page.getByText('Voz conectada')).toBeHidden();
  expect(await windowTitles(ana)).not.toContain('Transmitindo');
});

const TONE_RATE = 48_000;

/** Toca um tom fora do app, como um jogo faria. */
async function playTone(): Promise<{ stop: () => Promise<void> }> {
  const samples = Int16Array.from({ length: TONE_RATE * 40 }, (_, i) =>
    Math.round(5_000 * Math.sin((i * 2 * Math.PI * 700) / TONE_RATE)),
  );
  const data = Buffer.from(samples.buffer);
  if (process.platform === 'win32') return playOnWindows(data);
  const args = ['--raw', `--rate=${TONE_RATE}`, '--channels=1', '--format=s16le'];
  const player = spawn('paplay', args, { stdio: ['pipe', 'ignore', 'inherit'] });
  player.stdin.on('error', () => undefined);
  player.stdin.end(data);
  return { stop: () => endProcess(player) };
}

/** O Windows só toca arquivos prontos, então o tom vira um WAV temporário. */
async function playOnWindows(data: Buffer): Promise<{ stop: () => Promise<void> }> {
  const header = Buffer.alloc(44);
  header.write('RIFF', 0);
  header.writeUInt32LE(36 + data.length, 4);
  header.write('WAVEfmt ', 8);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20); // PCM
  header.writeUInt16LE(1, 22); // mono
  header.writeUInt32LE(TONE_RATE, 24);
  header.writeUInt32LE(TONE_RATE * 2, 28);
  header.writeUInt16LE(2, 32);
  header.writeUInt16LE(16, 34);
  header.write('data', 36);
  header.writeUInt32LE(data.length, 40);
  const folder = await mkdtemp(path.join(tmpdir(), 'vortex-tom-'));
  const file = path.join(folder, 'tom.wav');
  await writeFile(file, Buffer.concat([header, data]));
  const command = '(New-Object System.Media.SoundPlayer $env:VORTEX_TONE).PlaySync()';
  const player = spawn('powershell', ['-NoProfile', '-Command', command], {
    stdio: ['ignore', 'ignore', 'inherit'],
    env: { ...process.env, VORTEX_TONE: file },
  });
  return {
    stop: async () => {
      await endProcess(player);
      await rm(folder, { recursive: true, force: true, maxRetries: 5 });
    },
  };
}

async function endProcess(child: ChildProcess): Promise<void> {
  if (child.exitCode !== null || child.signalCode !== null) return;
  const exited = once(child, 'exit');
  child.kill();
  await exited;
}

const isWindowsCi = process.platform === 'win32' && Boolean(process.env.CI);

test('o som do PC chega a quem assiste, só quando é ligado', async () => {
  test.skip(isWindowsCi, 'O Windows da CI não tem saída de som.');
  // O microfone de teste do Chromium também silencia o som do sistema, então Ana não o usa.
  [ana, bia] = await meet({ ana: {} });
  const tone = await playTone();
  try {
    await share(ana, 'Monitores');
    await expect(stage(bia.page)).toContainText('Sem som do PC');
    await sharingBar(ana.page).getByRole('button', { name: 'Parar' }).click();
    await expect(stage(bia.page)).toBeHidden();

    await share(ana, 'Monitores', undefined, true);
    await expect(sharingBar(ana.page)).toContainText('e o som do PC');
    await expect.poll(() => heardLevel(bia.page), { timeout: 15_000 }).toBeGreaterThan(0.05);
    await bia.page.getByLabel('Volume da transmissão de Ana').fill('0');
    expect(await heardLevel(bia.page)).toBe(0);
    await sharingBar(ana.page).getByRole('button', { name: 'Desligar som' }).click();
    await expect(stage(bia.page)).toContainText('Sem som do PC');
    await expect(sharingBar(ana.page)).toBeVisible();
  } finally {
    await tone.stop();
  }
});

test('quem assiste não ouve a própria voz de volta no som do PC', async () => {
  test.skip(process.platform !== 'win32', 'Só o Windows separa o som do próprio app.');
  test.skip(isWindowsCi, 'O Windows da CI não tem saída de som.');
  [ana, bia] = await meet({ ana: {} });
  await bia.page.getByRole('button', { name: 'Ligar microfone' }).click();
  await expect.poll(() => heardLevel(ana.page)).toBeGreaterThan(0.01);
  const voice = await heardLevel(ana.page);

  /** Transmite com o som do PC e mede o que volta para Bia. */
  const shareAndListen = async () => {
    await share(ana, 'Monitores', undefined, true);
    await expect(sharingBar(ana.page)).toContainText('e o som do PC');
    // Os dois apps dividem a mesma caixa de som: sem isto, o som da transmissão daria voltas.
    await bia.page.getByLabel('Volume da transmissão de Ana').fill('0');
    await bia.page.waitForTimeout(1_500);
    const levels: number[] = [];
    for (let i = 0; i < 3; i += 1) {
      levels.push(await heardLevel(bia.page, { ignoreVolume: true }));
    }
    await sharingBar(ana.page).getByRole('button', { name: 'Parar' }).click();
    await expect(stage(bia.page)).toBeHidden();
    return Math.max(...levels);
  };

  // Controle: sem a proteção do app, a voz precisa voltar. Prova que o teste percebe o eco.
  await ana.page.evaluate(() => {
    const media = navigator.mediaDevices;
    const capture = media.getDisplayMedia.bind(media);
    media.getDisplayMedia = (options) => {
      media.getDisplayMedia = capture;
      const audio: object = { ...(options?.audio as object), restrictOwnAudio: false };
      return capture({ ...options, audio });
    };
  });
  const unprotected = await shareAndListen();
  const protectedLevel = await shareAndListen();
  const inDb = (level: number) => Math.round(20 * Math.log10(Math.max(level, 1e-6) / voice));
  report(
    'Eco no som do PC',
    `Em relação à voz: ${inDb(unprotected)} dB sem a proteção e ${inDb(protectedLevel)} dB com ela.`,
  );
  expect(unprotected).toBeGreaterThan(voice / 2);
  // Se falhar, veja antes se outro programa está tocando som neste PC.
  expect(protectedLevel).toBeLessThan(voice / 4);
  expect(await heardLevel(ana.page)).toBeGreaterThan(0.01);
});

test('a mesma conta em outro computador assume a voz, sem disputa', async () => {
  [ana, bia] = await meet();
  const other = await launchApp({ args: FAKE_MIC });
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

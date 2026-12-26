import { mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { launchApp, removeProfile, type LaunchedApp } from './launch';

let vortex: LaunchedApp;
test.beforeAll(async () => {
  vortex = await launchApp();
});
test.afterAll(() => vortex.close());

test('abre pela origem própria, sem acesso a Node', async () => {
  const { page } = vortex;
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(page.url()).toBe('app://vortex/index.html');
  const bridge = [
    'getAppInfo',
    'copyText',
    'loadSession',
    'saveSession',
    'clearSession',
    'listCaptureSources',
    'chooseCaptureSource',
    'captureEnded',
  ];
  const globals = await page.evaluate(() => ({
    require: typeof Reflect.get(globalThis, 'require'),
    process: typeof Reflect.get(globalThis, 'process'),
    bridge: Object.keys(window.vortex),
  }));
  expect(globals).toEqual({ require: 'undefined', process: 'undefined', bridge });
});

test('carrega sem violar a política de conteúdo', async () => {
  const { page } = vortex;
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) errors.push(message.text());
  });
  await page.reload();
  await page.evaluate(() => document.fonts.ready);
  await expect(page.getByRole('button', { name: 'Entrar' })).toBeVisible();
  expect(errors).toEqual([]);
});

test('valida o formulário e avisa que o servidor está fora do ar', async () => {
  const { page } = vortex;
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByText('Informe um e-mail válido.')).toBeVisible();
  await expect(page.getByLabel('E-mail')).toBeFocused();
  await page.getByLabel('E-mail').fill('ana@example.com');
  await page.getByLabel('Senha').fill('uma-senha-bem-longa');
  await page.getByRole('button', { name: 'Entrar' }).click();
  await expect(page.getByRole('alert')).toContainText('Não foi possível falar com o servidor.');
});

test('obtém a versão real do processo main', async () => {
  const { app, page } = vortex;
  const version = await app.evaluate(({ app: electronApp }) => electronApp.getVersion());
  expect((await page.evaluate(() => window.vortex.getAppInfo())).version).toBe(version);
});

test('guarda a sessão criptografada, ou não guarda se o sistema não tiver cofre', async () => {
  const profile = await mkdtemp(path.join(tmpdir(), 'vortex-session-'));
  const token = 'token-de-teste-legivel';
  try {
    const first = await launchApp({ profile });
    try {
      // A chave precisa chegar ao disco sem depender de um login.
      if (process.platform === 'win32') {
        await expect(async () => {
          const localState = await readFile(path.join(profile, 'Local State'), 'utf8');
          expect(localState).toContain('encrypted_key');
        }).toPass({ timeout: 20_000 });
      }
      await first.page.evaluate((value) => window.vortex.saveSession(value), token);
    } finally {
      await first.close();
    }

    const second = await launchApp({ profile });
    try {
      const restored = await second.page.evaluate(() => window.vortex.loadSession());
      if (process.platform === 'win32') {
        expect(restored).toBe(token);
        const file = await readFile(path.join(profile, 'session.bin'));
        expect(file.includes(token)).toBe(false);
        await second.page.evaluate(() => window.vortex.clearSession());
        expect(await second.page.evaluate(() => window.vortex.loadSession())).toBeNull();
      } else {
        // O Linux dos testes não tem cofre de senhas.
        expect(restored).toBeNull();
      }
    } finally {
      await second.close();
    }
  } finally {
    await removeProfile(profile);
  }
});

test('nega câmera, captura sem escolha, janelas novas e navegação externa', async () => {
  const { app, page } = vortex;
  const denied = await page.evaluate(async () => {
    const nameOf = (error: unknown) => (error instanceof Error ? error.name : 'desconhecido');
    const media = navigator.mediaDevices;
    return {
      camera: await media.getUserMedia({ video: true }).then(() => 'liberado', nameOf),
      both: await media.getUserMedia({ audio: true, video: true }).then(() => 'liberado', nameOf),
      location: (await navigator.permissions.query({ name: 'geolocation' })).state,
      cameraState: (await navigator.permissions.query({ name: 'camera' })).state,
      microphoneState: (await navigator.permissions.query({ name: 'microphone' })).state,
      screen: await media.getDisplayMedia().then(() => 'liberado', nameOf),
      popup: window.open('https://example.com') === null,
    };
  });
  expect(denied.camera).not.toBe('liberado');
  expect(denied.both).not.toBe('liberado');
  expect(denied.location).toBe('denied');
  expect(denied.cameraState).toBe('denied');
  expect(denied.microphoneState).toBe('granted');
  expect(denied.screen).not.toBe('liberado');
  expect(denied.popup).toBe(true);

  await page.evaluate(() => {
    window.location.href = 'https://example.com';
  });
  await page.waitForTimeout(300);
  expect(page.url()).toBe('app://vortex/index.html');
  expect(app.windows()).toHaveLength(1);
});

test('cada escolha de tela vale para uma única captura e liga o aviso', async () => {
  const { app, page } = vortex;
  const title = () =>
    app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0]?.getTitle());
  const result = await page.evaluate(async () => {
    const capture = () =>
      navigator.mediaDevices.getDisplayMedia().then(
        (stream) =>
          stream
            .getTracks()
            .map((track) => track.kind)
            .join(),
        () => 'negado',
      );
    const [source] = await window.vortex.listCaptureSources();
    const unknown = await window.vortex
      .chooseCaptureSource({ sourceId: 'screen:999:0', audio: false })
      .then(
        () => 'aceito',
        () => 'recusado',
      );
    if (!source) return { unknown, attempts: [] };
    await window.vortex.chooseCaptureSource({ sourceId: source.id, audio: false });
    return { unknown, attempts: [await capture(), await capture()] };
  });
  expect(result).toEqual({ unknown: 'recusado', attempts: ['video', 'negado'] });
  expect(await title()).toContain('Transmitindo');
  await page.evaluate(() => window.vortex.captureEnded());
  expect(await title()).toBe('Vortex');
});

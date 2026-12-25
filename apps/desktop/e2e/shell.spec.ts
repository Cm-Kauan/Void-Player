import { expect, test } from '@playwright/test';
import { launchApp, type LaunchedApp } from './launch';

let vortex: LaunchedApp;
test.beforeAll(async () => {
  vortex = await launchApp();
});
test.afterAll(() => vortex.close());

test('abre pela origem própria, sem acesso a Node', async () => {
  const { page } = vortex;
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(page.url()).toBe('app://vortex/index.html');
  const globals = await page.evaluate(() => ({
    require: typeof Reflect.get(globalThis, 'require'),
    process: typeof Reflect.get(globalThis, 'process'),
    bridge: Object.keys(window.vortex),
  }));
  expect(globals).toEqual({ require: 'undefined', process: 'undefined', bridge: ['getAppInfo'] });
});

test('carrega sem violar a política de conteúdo', async () => {
  const { page } = vortex;
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.text().includes('Content Security Policy')) errors.push(message.text());
  });
  await page.reload();
  await page.evaluate(() => document.fonts.ready);
  await expect(page.getByRole('status')).toContainText('Sem conexão');
  expect(errors).toEqual([]);
});

test('avisa que o servidor está fora do ar', async () => {
  await expect(vortex.page.getByRole('status')).toContainText('Sem conexão');
});

test('mostra a versão real obtida do processo main', async () => {
  const { app, page } = vortex;
  const version = await app.evaluate(({ app: electronApp }) => electronApp.getVersion());
  await page.getByRole('button', { name: 'Configurações' }).click();
  await expect(page.getByText(version, { exact: true })).toBeVisible();
});

test('nega captura, microfone, janelas novas e navegação externa', async () => {
  const { app, page } = vortex;
  const denied = await page.evaluate(async () => {
    const nameOf = (error: unknown) => (error instanceof Error ? error.name : 'desconhecido');
    const media = navigator.mediaDevices;
    return {
      microphone: await media.getUserMedia({ audio: true }).then(() => 'liberado', nameOf),
      screen: await media.getDisplayMedia().then(() => 'liberado', nameOf),
      popup: window.open('https://example.com') === null,
    };
  });
  expect(denied.microphone).not.toBe('liberado');
  expect(denied.screen).not.toBe('liberado');
  expect(denied.popup).toBe(true);

  await page.evaluate(() => {
    window.location.href = 'https://example.com';
  });
  await page.waitForTimeout(300);
  expect(page.url()).toBe('app://vortex/index.html');
  expect(app.windows()).toHaveLength(1);
});

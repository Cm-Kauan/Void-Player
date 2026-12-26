import { execFile, spawn } from 'node:child_process';
import { once } from 'node:events';
import { access, mkdtemp, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { chromium, expect, test } from '@playwright/test';
import { removeProfile } from './launch';

const run = promisify(execFile);
const root = path.resolve(import.meta.dirname, '..');
const release = path.join(root, 'release');

const readVersion = async (): Promise<string> =>
  JSON.parse(await readFile(path.join(root, 'package.json'), 'utf8')).version;

const exists = (file: string) =>
  access(file).then(
    () => true,
    () => false,
  );

/** O app empacotado recusa o depurador do Node, então o teste entra pelo do Chromium. */
async function checkApp(executable: string): Promise<void> {
  const profile = await mkdtemp(path.join(tmpdir(), 'vortex-pacote-'));
  const app = spawn(executable, [`--user-data-dir=${profile}`, '--remote-debugging-port=0'], {
    stdio: 'ignore',
    // Sem a proteção do pacote, esta variável abriria um Node no lugar do app.
    env: { ...process.env, ELECTRON_RUN_AS_NODE: '1' },
  });
  try {
    let port = '';
    await expect(async () => {
      port =
        (await readFile(path.join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0] ?? '';
      expect(port).toMatch(/^\d+$/);
    }).toPass({ timeout: 20_000 });
    const browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`);
    const context = browser.contexts()[0];
    if (!context) throw new Error('O app não abriu nenhuma janela.');
    const page = context.pages()[0] ?? (await context.waitForEvent('page'));
    await expect(page.getByRole('heading', { name: 'Entre no Vortex' })).toBeVisible();
    expect(page.url()).toBe('app://vortex/index.html');
    const info = await page.evaluate(() => window.vortex.getAppInfo());
    expect(info.version).toBe(await readVersion());
    await browser.close();
  } finally {
    if (app.exitCode === null && app.signalCode === null) {
      const exited = once(app, 'exit');
      app.kill();
      await exited;
    }
    await removeProfile(profile);
  }
}

test.skip(process.platform !== 'win32', 'O pacote é só para Windows.');

test('o app empacotado abre, com as proteções ativas', async () => {
  await checkApp(path.join(release, 'win-unpacked', 'Vortex.exe'));
});

test('instala sem administrador, abre e desinstala', async () => {
  test.skip(!process.env.CI, 'Mexe nos programas instalados: só roda na CI.');
  test.setTimeout(180_000);
  const { LOCALAPPDATA = '', APPDATA = '' } = process.env;
  const folder = path.join(LOCALAPPDATA, 'Programs', 'vortex');
  const executable = path.join(folder, 'Vortex.exe');
  const shortcut = path.join(APPDATA, 'Microsoft/Windows/Start Menu/Programs/Vortex.lnk');

  await run(path.join(release, `Vortex-Instalador-${await readVersion()}.exe`), ['/S']);
  expect(await exists(executable)).toBe(true);
  expect(await exists(shortcut)).toBe(true);
  await checkApp(executable);

  // O desinstalador continua em uma cópia de si mesmo, depois de este processo terminar.
  await run(path.join(folder, 'Uninstall Vortex.exe'), ['/S']);
  await expect.poll(() => exists(executable), { timeout: 60_000 }).toBe(false);
  await expect.poll(() => exists(shortcut), { timeout: 60_000 }).toBe(false);
});

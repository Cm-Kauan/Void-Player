import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { _electron as electron, type ElectronApplication, type Page } from '@playwright/test';

export interface LaunchedApp {
  app: ElectronApplication;
  page: Page;
  close: () => Promise<void>;
}

/** Abre o app compilado com um perfil descartável. */
export async function launchApp(): Promise<LaunchedApp> {
  const profile = await mkdtemp(path.join(tmpdir(), 'vortex-e2e-'));
  const args = [path.resolve(import.meta.dirname, '..'), `--user-data-dir=${profile}`];
  // O sandbox do Chromium no Linux não funciona como root nem em runners de CI. No Windows, fica ativo.
  if (process.platform === 'linux') args.push('--no-sandbox');
  const app = await electron.launch({ args });
  const page = await app.firstWindow();
  return {
    app,
    page,
    close: async () => {
      await app.close();
      await rm(profile, { recursive: true, force: true, maxRetries: 5 });
    },
  };
}

import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { _electron as electron, type ElectronApplication, type Page } from '@playwright/test';

export interface LaunchedApp {
  app: ElectronApplication;
  page: Page;
  close: () => Promise<void>;
}

/** Apaga o perfil temporário. Uma falha aqui não pode esconder o resultado do teste. */
export async function removeProfile(profile: string): Promise<void> {
  // No Windows, o Chromium pode segurar arquivos por instantes depois de fechar.
  await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }).catch(
    (error: unknown) => console.warn('Perfil temporário não apagado:', error),
  );
}

export interface LaunchOptions {
  /** Perfil a reaproveitar. Sem ele, o app usa um perfil novo e o apaga ao fechar. */
  profile?: string;
  args?: string[];
  /** Outro executável no lugar do Electron, como o de `network.ts`. */
  executablePath?: string;
}

/** Abre o app compilado. */
export async function launchApp(options: LaunchOptions = {}): Promise<LaunchedApp> {
  const keepProfile = options.profile;
  const profile = keepProfile ?? (await mkdtemp(path.join(tmpdir(), 'vortex-e2e-')));
  const args = [
    path.resolve(import.meta.dirname, '..'),
    `--user-data-dir=${profile}`,
    ...(options.args ?? []),
  ];
  // O sandbox do Chromium no Linux não funciona como root nem em runners de CI. No Windows, fica ativo.
  if (process.platform === 'linux') args.push('--no-sandbox');
  const { executablePath } = options;
  const app = await electron.launch({ args, ...(executablePath && { executablePath }) });
  const page = await app.firstWindow();
  return {
    app,
    page,
    close: async () => {
      await app.close();
      if (!keepProfile) await removeProfile(profile);
    },
  };
}

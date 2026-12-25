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

/** Abre o app compilado. Sem `keepProfile`, usa um perfil novo e o apaga ao fechar. */
export async function launchApp(
  keepProfile?: string,
  extraArgs: string[] = [],
): Promise<LaunchedApp> {
  const profile = keepProfile ?? (await mkdtemp(path.join(tmpdir(), 'vortex-e2e-')));
  const args = [
    path.resolve(import.meta.dirname, '..'),
    `--user-data-dir=${profile}`,
    ...extraArgs,
  ];
  // O sandbox do Chromium no Linux não funciona como root nem em runners de CI. No Windows, fica ativo.
  if (process.platform === 'linux') args.push('--no-sandbox');
  const app = await electron.launch({ args });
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

import { readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { app, safeStorage } from 'electron';

const sessionFile = () => path.join(app.getPath('userData'), 'session.bin');

/** No Windows usa a DPAPI, ligada à conta do usuário. */
async function canEncrypt(): Promise<boolean> {
  // Sem um cofre no Linux, o Electron "criptografa" com uma senha fixa. Melhor não guardar.
  if (process.platform === 'linux' && safeStorage.getSelectedStorageBackend() === 'basic_text') {
    return false;
  }
  return safeStorage.isAsyncEncryptionAvailable();
}

/**
 * Cria a chave de criptografia logo ao abrir o app. No Windows, o Chromium leva cerca de 10 s
 * para gravá-la em disco; criada só no login, um fechamento rápido perderia a chave e a sessão.
 */
export async function prepareEncryption(): Promise<void> {
  if (await canEncrypt()) await safeStorage.encryptStringAsync('vortex');
}

/** Guarda o token criptografado. Sem criptografia, a sessão dura até fechar o app. */
export async function saveSession(refreshToken: string): Promise<void> {
  if (!(await canEncrypt())) return;
  await writeFile(sessionFile(), await safeStorage.encryptStringAsync(refreshToken), {
    mode: 0o600,
  });
}

export async function loadSession(): Promise<string | null> {
  try {
    if (!(await canEncrypt())) return null;
    const { result } = await safeStorage.decryptStringAsync(await readFile(sessionFile()));
    return result;
  } catch (error) {
    // Sem arquivo, ninguém entrou ainda. Corrompido ou de outra conta do Windows: basta entrar de novo.
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      console.warn('A sessão guardada não pôde ser lida:', error);
    }
    return null;
  }
}

export const clearSession = (): Promise<void> => rm(sessionFile(), { force: true });

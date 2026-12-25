import path from 'node:path';
import { BrowserWindow } from 'electron';

const TITLE_BAR_HEIGHT = 40;

export function createMainWindow(url: string): BrowserWindow {
  const window = new BrowserWindow({
    title: 'Vortex',
    width: 1280,
    height: 800,
    minWidth: 880,
    minHeight: 560,
    show: false,
    backgroundColor: '#0b0d14',
    // Mantém os botões nativos do Windows, inclusive os layouts de encaixe do Windows 11.
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: '#0b0d14', symbolColor: '#a3a9bd', height: TITLE_BAR_HEIGHT },
    webPreferences: {
      preload: path.join(import.meta.dirname, '../preload/index.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      // O corretor do Chromium baixa dicionários de um servidor do Google. Reavaliar com o chat.
      spellcheck: false,
    },
  });
  window.removeMenu();
  window.once('ready-to-show', () => window.show());
  window.loadURL(url).catch((error: unknown) => {
    console.error('Falha ao carregar a interface:', error);
    window.show();
  });
  return window;
}

import { writeFile } from 'node:fs/promises';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  app,
  BrowserWindow,
  clipboard,
  desktopCapturer,
  dialog,
  ipcMain,
  session,
  type DesktopCapturerSource,
} from 'electron';
import { labChannels, type CaptureSource } from '../shared/lab';
import { readSystemInfo, readUsage } from './system-info';

const devServerUrl = app.isPackaged ? undefined : process.env.ELECTRON_RENDERER_URL;
const startUrl =
  devServerUrl ?? pathToFileURL(path.join(import.meta.dirname, '../renderer/index.html')).href;

let sources: DesktopCapturerSource[] = [];
let selected: DesktopCapturerSource | undefined;

async function listSources(window: BrowserWindow): Promise<CaptureSource[]> {
  const ownId = window.getMediaSourceId();
  const thumbnailSize = { width: 320, height: 180 };
  // Em separado: se a listagem de janelas falhar, os monitores continuam disponíveis.
  const screens = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize });
  const windows = await desktopCapturer
    .getSources({ types: ['window'], thumbnailSize })
    .catch(() => []);
  sources = [...screens, ...windows].filter((source) => source.id !== ownId);
  selected = undefined;
  return sources.map((source) => ({
    id: source.id,
    name: source.name,
    kind: source.id.startsWith('screen:') ? 'screen' : 'window',
    thumbnail: source.thumbnail.isEmpty() ? '' : source.thumbnail.toDataURL(),
  }));
}

function registerIpc(window: BrowserWindow): void {
  const handle = (channel: string, handler: (arg: unknown) => unknown): void => {
    ipcMain.handle(channel, (event, arg: unknown) => {
      if (event.senderFrame !== window.webContents.mainFrame) throw new Error('Não autorizado.');
      return handler(arg);
    });
  };

  handle(labChannels.listSources, () => listSources(window));
  handle(labChannels.selectSource, (id) => {
    selected = sources.find((source) => source.id === id);
    if (!selected) throw new Error('Fonte não encontrada. Atualize a lista.');
  });
  handle(labChannels.getSystemInfo, readSystemInfo);
  handle(labChannels.getUsage, readUsage);
  handle(labChannels.copyReport, (text) => clipboard.writeText(String(text)));
  handle(labChannels.saveReport, async (text) => {
    const { canceled, filePath } = await dialog.showSaveDialog(window, {
      defaultPath: 'vortex-relatorio.json',
      filters: [{ name: 'JSON', extensions: ['json'] }],
    });
    if (canceled || !filePath) return false;
    await writeFile(filePath, String(text), 'utf8');
    return true;
  });
}

function start(): void {
  const window = new BrowserWindow({
    title: 'Vortex: teste de captura',
    width: 1000,
    height: 820,
    minWidth: 720,
    minHeight: 560,
    backgroundColor: '#0b0d14',
    webPreferences: {
      preload: path.join(import.meta.dirname, '../preload/index.cjs'),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      spellcheck: false,
      // Durante o teste, o jogo cobre esta janela.
      backgroundThrottling: false,
    },
  });
  window.removeMenu();

  const own = window.webContents;
  own.setWindowOpenHandler(() => ({ action: 'deny' }));
  own.on('will-navigate', (event) => event.preventDefault());
  session.defaultSession.setPermissionCheckHandler(
    (contents, permission) => contents === own && (permission as string) === 'display-capture',
  );
  session.defaultSession.setPermissionRequestHandler((contents, permission, callback) =>
    callback(contents === own && permission === 'display-capture'),
  );
  // Só entrega a fonte que a pessoa escolheu na tela.
  session.defaultSession.setDisplayMediaRequestHandler((request, callback) => {
    if (!selected) return callback({});
    callback({
      ...(request.videoRequested && { video: selected }),
      ...(request.audioRequested && { audio: 'loopback' }),
    });
  });

  // Evita que o Chromium baixe dicionários: este app não deve usar a rede.
  session.defaultSession.setSpellCheckerLanguages([]);

  registerIpc(window);
  void window.loadURL(startUrl);
}

// O Windows pausa janelas cobertas por outra em tela cheia, o que falsearia a medição.
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.on('window-all-closed', () => app.quit());
void app.whenReady().then(start);

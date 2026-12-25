import { desktopCapturer, session, type BrowserWindow, type DesktopCapturerSource } from 'electron';
import type { CaptureChoice, CaptureSource } from '../../shared/ipc';
import type { SharingIndicator } from './sharing-indicator';

const thumbnailSize = { width: 320, height: 180 };

/**
 * Entrega a captura só depois que a pessoa escolhe uma tela ou janela.
 * Cada escolha vale para uma única captura.
 */
export class ScreenCapture {
  #sources: DesktopCapturerSource[] = [];
  #choice: { source: DesktopCapturerSource; audio: boolean } | undefined;

  constructor(
    private readonly window: BrowserWindow,
    private readonly indicator: SharingIndicator,
  ) {
    session.defaultSession.setDisplayMediaRequestHandler((request, callback) => {
      const choice = this.#choice;
      this.#choice = undefined;
      const isOwnPage = request.frame === window.webContents.mainFrame;
      if (!isOwnPage || !choice || !request.videoRequested) return callback({});
      // O aviso liga aqui, no main, para que nenhuma captura aconteça sem ele.
      this.indicator.start();
      callback({
        video: choice.source,
        ...(choice.audio && request.audioRequested && { audio: 'loopback' }),
      });
    });
  }

  async listSources(): Promise<CaptureSource[]> {
    const ownId = this.window.getMediaSourceId();
    // Em separado: se a listagem de janelas falhar, os monitores continuam disponíveis.
    const screens = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize });
    const windows = await desktopCapturer
      .getSources({ types: ['window'], thumbnailSize })
      .catch(() => []);
    this.#choice = undefined;
    this.#sources = [...screens, ...windows].filter(({ id }) => id !== ownId);
    return this.#sources.map(({ id, name, thumbnail }, index) => ({
      id,
      // O Electron nomeia os monitores em inglês, e eles vêm primeiro na lista.
      name: index < screens.length ? `Monitor ${index + 1}` : name,
      kind: index < screens.length ? 'screen' : 'window',
      thumbnail: thumbnail.isEmpty() ? '' : thumbnail.toDataURL(),
    }));
  }

  choose({ sourceId, audio }: CaptureChoice): void {
    const source = this.#sources.find(({ id }) => id === sourceId);
    if (!source) throw new Error('Fonte de captura desconhecida.');
    this.#choice = { source, audio };
  }
}

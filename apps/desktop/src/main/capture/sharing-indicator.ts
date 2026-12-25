import { nativeImage, type BrowserWindow, type NativeImage } from 'electron';

const TITLE = 'Vortex';
const SIZE = 16;

/** Círculo vermelho para o ícone na barra de tarefas. */
function createDot(): NativeImage {
  const pixels = Buffer.alloc(SIZE * SIZE * 4);
  const center = (SIZE - 1) / 2;
  for (let y = 0; y < SIZE; y += 1) {
    for (let x = 0; x < SIZE; x += 1) {
      // Ordem dos canais: azul, verde, vermelho e opacidade.
      if (Math.hypot(x - center, y - center) < SIZE / 2 - 1) {
        pixels.set([0x55, 0x45, 0xf0, 0xff], (y * SIZE + x) * 4);
      }
    }
  }
  return nativeImage.createFromBitmap(pixels, { width: SIZE, height: SIZE });
}

/** Mostra fora do app que há uma transmissão, já que o jogo costuma cobrir a janela. */
export class SharingIndicator {
  constructor(private readonly window: BrowserWindow) {
    // Se a página recarregar ou cair, a captura dela já terminou.
    window.webContents.on('did-start-loading', () => this.stop());
    window.webContents.on('render-process-gone', () => this.stop());
  }

  start(): void {
    this.window.setTitle(`Transmitindo sua tela - ${TITLE}`);
    if (process.platform === 'win32') this.window.setOverlayIcon(createDot(), 'Transmitindo');
    // Coberta pelo jogo, a janela seria pausada e a transmissão, prejudicada.
    this.window.webContents.setBackgroundThrottling(false);
  }

  stop(): void {
    if (this.window.isDestroyed()) return;
    this.window.setTitle(TITLE);
    if (process.platform === 'win32') this.window.setOverlayIcon(null, '');
    this.window.webContents.setBackgroundThrottling(true);
  }
}

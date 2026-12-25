import clsx from 'clsx';
import { Mic, MicOff, MonitorUp, MonitorX } from 'lucide-react';
import type { ActiveMedia } from '../../services/media/useRoomMedia';

const connectionText = {
  connecting: 'Conectando voz',
  connected: 'Voz conectada',
  reconnecting: 'Reconectando voz',
  replaced: 'Em uso em outro computador',
};

const buttonClass =
  'flex flex-1 items-center justify-center rounded-lg border py-2.5 transition-colors disabled:cursor-not-allowed disabled:opacity-50';

interface MediaControlsProps {
  active: ActiveMedia;
  onShare: () => void;
}

/** Microfone e transmissão, ao alcance em qualquer tela enquanto a pessoa está na sala. */
export function MediaControls({ active: { media, state }, onShare }: MediaControlsProps) {
  const isConnected = state.connection === 'connected';
  const micOn = state.mic === 'on';
  const sharing = state.share !== 'off';
  return (
    <section aria-label="Voz e transmissão" className="flex flex-col gap-2 px-1">
      <p role="status" className={clsx('text-xs', isConnected ? 'text-ok' : 'text-warn')}>
        {connectionText[state.connection]}
      </p>
      {state.connection === 'replaced' ? (
        <button
          type="button"
          onClick={() => media.start()}
          className={clsx(buttonClass, 'border-line bg-raised font-medium hover:bg-line')}
        >
          Usar aqui
        </button>
      ) : (
        <div className="flex gap-2">
          <button
            type="button"
            aria-pressed={micOn}
            aria-label={micOn ? 'Desligar microfone' : 'Ligar microfone'}
            title={micOn ? 'Desligar microfone' : 'Ligar microfone'}
            disabled={!isConnected || state.mic === 'starting'}
            onClick={() => media.setMicrophone(!micOn)}
            className={clsx(
              buttonClass,
              micOn ? 'border-ok/50 bg-ok/15 text-ok' : 'border-line bg-raised hover:bg-line',
            )}
          >
            {micOn ? <Mic aria-hidden size={18} /> : <MicOff aria-hidden size={18} />}
          </button>
          <button
            type="button"
            aria-label={sharing ? 'Parar transmissão' : 'Transmitir tela'}
            title={sharing ? 'Parar transmissão' : 'Transmitir tela'}
            disabled={!isConnected || state.share === 'starting'}
            onClick={() => (sharing ? media.stopSharing() : onShare())}
            className={clsx(
              buttonClass,
              sharing ? 'border-bad/50 bg-bad/15 text-bad' : 'border-line bg-raised hover:bg-line',
            )}
          >
            {sharing ? <MonitorX aria-hidden size={18} /> : <MonitorUp aria-hidden size={18} />}
          </button>
        </div>
      )}
    </section>
  );
}

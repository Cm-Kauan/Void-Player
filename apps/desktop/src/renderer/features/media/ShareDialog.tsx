import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { AppWindow, Monitor } from 'lucide-react';
import { useId, useState } from 'react';
import type { CaptureSource } from '../../../shared/ipc';
import { Button } from '../../components/Button';
import { Dialog } from '../../components/Dialog';
import { FormError } from '../../components/TextField';
import { bitrates, qualities, type QualityId } from '../../services/media/quality';
import type { RoomMedia } from '../../services/media/room-media';

const qualityEntries = Object.entries(qualities) as [QualityId, { label: string }][];
const selectClass =
  'mt-1.5 block w-full rounded-lg border border-line bg-void px-3 py-2.5 text-ink';

interface SourceGridProps {
  title: string;
  sources: CaptureSource[];
  selected: string | null;
  onSelect: (id: string) => void;
}

function SourceGrid({ title, sources, selected, onSelect }: SourceGridProps) {
  if (sources.length === 0) return null;
  return (
    <fieldset className="mb-4">
      <legend className="mb-2 font-semibold">{title}</legend>
      <div className="grid grid-cols-3 gap-3">
        {sources.map(({ id, name, kind, thumbnail }) => {
          const Icon = kind === 'screen' ? Monitor : AppWindow;
          return (
            <label
              key={id}
              className={clsx(
                'min-w-0 rounded-lg border p-1.5 has-focus-visible:outline-2 has-focus-visible:outline-azure',
                selected === id ? 'border-azure bg-azure/10' : 'border-line hover:bg-raised',
              )}
            >
              <input
                type="radio"
                name="source"
                className="sr-only"
                checked={selected === id}
                onChange={() => onSelect(id)}
              />
              <span className="grid aspect-video place-items-center overflow-hidden rounded bg-void text-muted">
                {thumbnail ? (
                  <img src={thumbnail} alt="" className="size-full object-contain" />
                ) : (
                  <Icon aria-hidden size={24} />
                )}
              </span>
              <span className="mt-1.5 block truncate px-0.5 text-xs">{name}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

/** Escolha explícita do que será transmitido. Nada é capturado antes de "Transmitir". */
export function ShareDialog({ media, onClose }: { media: RoomMedia; onClose: () => void }) {
  const audioHintId = useId();
  const [sourceId, setSourceId] = useState<string | null>(null);
  const [quality, setQuality] = useState<QualityId>('auto');
  const [mbps, setMbps] = useState<number | null>(null);
  const [audio, setAudio] = useState(false);
  const [pending, setPending] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  const { data, isError, isFetching, refetch } = useQuery({
    queryKey: ['capture-sources'],
    queryFn: () => window.vortex.listCaptureSources(),
    gcTime: 0,
    staleTime: Infinity,
  });
  const selected = data?.some(({ id }) => id === sourceId) ? sourceId : null;
  const ofKind = (kind: CaptureSource['kind']) =>
    data?.filter((source) => source.kind === kind) ?? [];

  async function share(): Promise<void> {
    if (!selected) return;
    setPending(true);
    setFailure(null);
    try {
      await media.startSharing({ sourceId: selected, audio, quality, mbps });
      onClose();
    } catch (error) {
      setFailure(error instanceof Error ? error.message : 'Não foi possível transmitir.');
      setPending(false);
    }
  }

  return (
    <Dialog wide title="Transmitir tela" onClose={onClose}>
      <div className="mb-3 flex items-center justify-between gap-4">
        <p className="text-muted">A sala verá tudo o que aparecer no que você escolher.</p>
        <Button small disabled={isFetching} onClick={() => refetch()}>
          Atualizar
        </Button>
      </div>
      <div className="max-h-60 overflow-y-auto pr-1">
        {!data && !isError && (
          <p role="status" className="text-muted">
            Procurando telas e janelas
          </p>
        )}
        {(isError || data?.length === 0) && (
          <p role="alert" className="text-bad">
            O sistema não informou nenhuma tela ou janela.
          </p>
        )}
        <SourceGrid
          title="Monitores"
          sources={ofKind('screen')}
          selected={selected}
          onSelect={setSourceId}
        />
        <SourceGrid
          title="Janelas"
          sources={ofKind('window')}
          selected={selected}
          onSelect={setSourceId}
        />
      </div>

      <div className="mt-4 grid grid-cols-2 gap-4">
        <label className="font-medium">
          Qualidade
          <select
            value={quality}
            onChange={(event) => setQuality(event.target.value as QualityId)}
            className={selectClass}
          >
            {qualityEntries.map(([id, { label }]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label className="font-medium">
          Limite de envio
          <select
            value={mbps ?? ''}
            onChange={(event) => setMbps(Number(event.target.value) || null)}
            className={selectClass}
          >
            <option value="">Automático ({qualities[quality].mbps} Mbps)</option>
            {bitrates.map((value) => (
              <option key={value} value={value}>
                {value} Mbps
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="mt-4 flex items-start gap-3">
        <input
          type="checkbox"
          checked={audio}
          aria-describedby={audioHintId}
          onChange={(event) => setAudio(event.target.checked)}
          className="mt-0.5 size-4 accent-azure"
        />
        <span className="font-medium">Enviar o som do PC</span>
      </label>
      <p id={audioHintId} className="mt-1 ml-7 text-xs leading-relaxed text-muted">
        Envia tudo o que o PC toca. Em alguns computadores, principalmente com Windows 10, seus
        amigos podem ouvir a própria voz de volta. Se acontecer, desligue o som da transmissão.
      </p>
      <div className="mt-4 empty:hidden">
        <FormError message={failure} />
      </div>
      <div className="mt-5 flex justify-end gap-3">
        <Button onClick={onClose}>Cancelar</Button>
        <Button variant="primary" disabled={!selected || pending} onClick={share}>
          {pending ? 'Iniciando' : 'Transmitir'}
        </Button>
      </div>
    </Dialog>
  );
}

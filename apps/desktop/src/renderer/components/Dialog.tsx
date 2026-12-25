import clsx from 'clsx';
import { X } from 'lucide-react';
import { useEffect, useId, useRef, type ReactNode } from 'react';

interface DialogProps {
  title: string;
  onClose: () => void;
  wide?: boolean;
  children: ReactNode;
}

/** Janela modal nativa: o navegador cuida do foco, da tecla Esc e do fundo inerte. */
export function Dialog({ title, onClose, wide = false, children }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    const dialog = ref.current;
    dialog?.showModal();
    return () => dialog?.close();
  }, []);

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onCancel={(event) => {
        event.preventDefault();
        onClose();
      }}
      className={clsx(
        'm-auto w-full rounded-2xl border border-line bg-panel p-6 text-ink backdrop:bg-void/70',
        wide ? 'max-w-2xl' : 'max-w-md',
      )}
    >
      <div className="mb-5 flex items-start justify-between gap-4">
        <h2 id={titleId} className="text-lg font-semibold">
          {title}
        </h2>
        <button
          type="button"
          aria-label="Fechar"
          onClick={onClose}
          className="-m-1.5 rounded-lg p-1.5 text-muted hover:bg-raised hover:text-ink"
        >
          <X size={18} />
        </button>
      </div>
      {children}
    </dialog>
  );
}

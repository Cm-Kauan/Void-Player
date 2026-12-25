import { X } from 'lucide-react';
import { createContext, useCallback, useContext, useState, type ReactNode } from 'react';

interface Notice {
  id: number;
  text: string;
}

const NoticeContext = createContext<(text: string) => void>(() => undefined);

/** Devolve a função que mostra um aviso curto no canto da janela. */
export const useNotify = () => useContext(NoticeContext);

const VISIBLE_MS = 7_000;
let nextId = 0;

export function NoticeProvider({ children }: { children: ReactNode }) {
  const [notices, setNotices] = useState<Notice[]>([]);
  const dismiss = useCallback(
    (id: number) => setNotices((current) => current.filter((notice) => notice.id !== id)),
    [],
  );
  const notify = useCallback(
    (text: string) => {
      const id = (nextId += 1);
      setNotices((current) => [...current.slice(-2), { id, text }]);
      setTimeout(() => dismiss(id), VISIBLE_MS);
    },
    [dismiss],
  );

  return (
    <NoticeContext value={notify}>
      {children}
      <div aria-live="polite" className="fixed right-5 bottom-5 z-10 flex w-80 flex-col gap-2">
        {notices.map(({ id, text }) => (
          <div
            key={id}
            className="flex items-start gap-3 rounded-xl border border-line bg-raised p-4 shadow-lg shadow-void/60"
          >
            <p className="flex-1 leading-snug">{text}</p>
            <button
              type="button"
              aria-label="Dispensar aviso"
              onClick={() => dismiss(id)}
              className="text-muted hover:text-ink"
            >
              <X size={16} />
            </button>
          </div>
        ))}
      </div>
    </NoticeContext>
  );
}

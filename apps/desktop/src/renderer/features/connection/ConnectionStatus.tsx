import clsx from 'clsx';
import { RotateCw } from 'lucide-react';
import type { Connection, ConnectionState } from './useConnection';

export const connectionText: Record<ConnectionState, { label: string; hint: string }> = {
  connecting: { label: 'Conectando', hint: 'Procurando o servidor' },
  online: { label: 'Conectado', hint: 'Servidor respondendo' },
  reconnecting: { label: 'Reconectando', hint: 'Aguardando avisos ao vivo' },
  degraded: { label: 'Instável', hint: 'Banco de dados fora do ar' },
  offline: { label: 'Sem conexão', hint: 'Servidor fora do ar' },
};

const dotColor: Record<ConnectionState, string> = {
  connecting: 'bg-muted animate-pulse',
  online: 'bg-ok',
  reconnecting: 'bg-warn animate-pulse',
  degraded: 'bg-warn',
  offline: 'bg-bad',
};

export function ConnectionStatus({ connection }: { connection: Connection }) {
  const { state, isChecking, retry } = connection;
  const { label, hint } = connectionText[state];
  const canRetry = state === 'offline' || state === 'degraded';

  return (
    <div className="flex items-center gap-3 rounded-xl bg-raised px-3 py-2.5">
      <span aria-hidden className={clsx('size-2 shrink-0 rounded-full', dotColor[state])} />
      <div role="status" className="min-w-0 flex-1 leading-tight">
        <p className="font-medium">{label}</p>
        <p className="mt-0.5 truncate text-xs text-muted">{hint}</p>
      </div>
      {canRetry && (
        <button
          type="button"
          onClick={retry}
          disabled={isChecking}
          aria-label="Tentar conectar novamente"
          className="rounded-lg p-1.5 text-muted transition-colors hover:bg-line hover:text-ink"
        >
          <RotateCw size={16} className={clsx(isChecking && 'animate-spin')} />
        </button>
      )}
    </div>
  );
}

import { messageOf } from '../services/api/http';
import { Button } from './Button';

export function Loading() {
  return (
    <p role="status" className="animate-pulse text-muted">
      Carregando
    </p>
  );
}

export function LoadFailure({ error, onRetry }: { error: unknown; onRetry: () => unknown }) {
  return (
    <div role="alert" className="flex flex-wrap items-center gap-4">
      <p className="text-bad">{messageOf(error)}</p>
      <Button small onClick={() => onRetry()}>
        Tentar de novo
      </Button>
    </div>
  );
}

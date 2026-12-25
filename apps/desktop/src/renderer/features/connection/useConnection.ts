import type { Readiness } from '@vortex/contracts';
import { useQuery } from '@tanstack/react-query';
import { fetchReadiness } from '../../services/api/health';

export type ConnectionState = 'connecting' | 'online' | 'degraded' | 'offline';

export interface Connection {
  state: ConnectionState;
  readiness: Readiness | undefined;
  isChecking: boolean;
  retry: () => void;
}

export function useConnection(): Connection {
  const query = useQuery({
    queryKey: ['readiness'],
    queryFn: ({ signal }) => fetchReadiness(signal),
    retry: false,
    // O servidor pode ser local, então verifica mesmo sem internet.
    networkMode: 'always',
    refetchInterval: (current) => (current.state.status === 'error' ? 5_000 : 20_000),
  });

  let state: ConnectionState = 'connecting';
  if (query.isError) state = 'offline';
  else if (query.data) state = query.data.status === 'ready' ? 'online' : 'degraded';

  return {
    state,
    // Depois de uma queda, o último resultado bom já não vale.
    readiness: query.isError ? undefined : query.data,
    isChecking: query.isFetching,
    retry: () => void query.refetch(),
  };
}

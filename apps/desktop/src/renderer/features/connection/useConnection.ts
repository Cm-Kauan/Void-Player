import type { Readiness } from '@vortex/contracts';
import { useQuery } from '@tanstack/react-query';
import { fetchReadiness } from '../../services/api/health';

export type ConnectionState = 'connecting' | 'online' | 'reconnecting' | 'degraded' | 'offline';

export interface Connection {
  state: ConnectionState;
  readiness: Readiness | undefined;
  isChecking: boolean;
  retry: () => void;
}

/** Junta a saúde do servidor com o estado da conexão em tempo real. */
export function useConnection(realtimeConnected: boolean): Connection {
  const query = useQuery({
    queryKey: ['readiness'],
    queryFn: ({ signal }) => fetchReadiness(signal),
    retry: false,
    refetchInterval: (current) => (current.state.status === 'error' ? 5_000 : 20_000),
  });

  let state: ConnectionState = 'connecting';
  if (query.isError) state = 'offline';
  else if (query.data?.status === 'degraded') state = 'degraded';
  else if (query.data) state = realtimeConnected ? 'online' : 'reconnecting';

  return {
    state,
    // Depois de uma queda, o último resultado bom já não vale.
    readiness: query.isError ? undefined : query.data,
    isChecking: query.isFetching,
    retry: () => void query.refetch(),
  };
}

import { useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { apiOrigin } from '../../services/api/health';
import { connectionText } from '../connection/ConnectionStatus';
import type { Connection } from '../connection/useConnection';

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-6 border-b border-line py-3 last:border-0">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right break-all select-text">{children}</dd>
    </div>
  );
}

const databaseText = { up: 'Respondendo', down: 'Fora do ar' };

export function SettingsView({ connection }: { connection: Connection }) {
  const info = useQuery({
    queryKey: ['app-info'],
    queryFn: () => window.vortex.getAppInfo(),
    staleTime: Infinity,
    networkMode: 'always',
  });
  const infoValue = (value: string | undefined) =>
    value ?? (info.isError ? 'Não foi possível ler' : 'Carregando');
  const { readiness, state } = connection;

  return (
    <div className="max-w-2xl p-8">
      <h1 className="text-2xl font-semibold tracking-tight">Configurações</h1>

      <h2 className="mt-8 mb-2 text-base font-semibold">Servidor</h2>
      <dl>
        <Row label="Endereço">{apiOrigin}</Row>
        <Row label="Conexão">{connectionText[state].label}</Row>
        <Row label="Banco de dados">
          {readiness ? databaseText[readiness.checks.database] : 'Desconhecido'}
        </Row>
        <Row label="Versão do servidor">{readiness?.version ?? 'Desconhecida'}</Row>
      </dl>

      <h2 className="mt-8 mb-2 text-base font-semibold">Aplicativo</h2>
      <dl>
        <Row label="Versão">{infoValue(info.data?.version)}</Row>
        <Row label="Electron">{infoValue(info.data?.electron)}</Row>
        <Row label="Chromium">{infoValue(info.data?.chromium)}</Row>
        <Row label="Sistema">{infoValue(info.data?.platform)}</Row>
      </dl>
    </div>
  );
}

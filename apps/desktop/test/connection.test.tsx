// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { ConnectionStatus } from '../src/renderer/features/connection/ConnectionStatus';
import { useConnection } from '../src/renderer/features/connection/useConnection';

function Harness() {
  return <ConnectionStatus connection={useConnection(true)} />;
}

function renderWith(fetchMock: typeof fetch) {
  vi.stubGlobal('fetch', fetchMock);
  render(
    <QueryClientProvider client={new QueryClient()}>
      <Harness />
    </QueryClientProvider>,
  );
}

const reply = (status: number, body: unknown) => Promise.resolve(Response.json(body, { status }));
const ready = { status: 'ready', version: '1', checks: { database: 'up' } };
const degraded = { status: 'degraded', version: '1', checks: { database: 'down' } };

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it('começa conectando e passa a conectado', async () => {
  renderWith(() => reply(200, ready));
  expect(screen.getByText('Conectando')).toBeTruthy();
  expect(await screen.findByText('Conectado')).toBeTruthy();
});

it('diferencia banco fora do ar de servidor fora do ar', async () => {
  renderWith(() => reply(503, degraded));
  expect(await screen.findByText('Banco de dados fora do ar')).toBeTruthy();
});

it('trata corpo inesperado como falha', async () => {
  renderWith(() => reply(200, { ok: true }));
  expect(await screen.findByText('Sem conexão')).toBeTruthy();
});

it('reconecta ao tentar de novo', async () => {
  const fetchMock = vi
    .fn<typeof fetch>()
    .mockRejectedValueOnce(new TypeError('Failed to fetch'))
    .mockImplementation(() => reply(200, ready));
  renderWith(fetchMock);
  fireEvent.click(await screen.findByRole('button', { name: 'Tentar conectar novamente' }));
  expect(await screen.findByText('Conectado')).toBeTruthy();
});

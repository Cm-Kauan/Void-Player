import { connect } from 'node:net';

/** Os testes assumem o controle da porta da API. Uma instância esquecida daria resultado falso. */
export default async function requireFreePort(): Promise<void> {
  const inUse = await new Promise<boolean>((resolve) => {
    const socket = connect({ host: 'localhost', port: 3333 });
    socket.once('connect', () => {
      socket.destroy();
      resolve(true);
    });
    socket.once('error', () => resolve(false));
  });
  if (inUse) throw new Error('A porta 3333 está em uso. Feche a API antes de rodar os testes.');
}

import type { ChildProcess } from 'node:child_process';
import { setTimeout as sleep } from 'node:timers/promises';
import { expect, test } from '@playwright/test';
import { FAKE_MIC, heardLevel, meet, paint, seenColor, share, sharingBar, stage } from './meeting';
import { canCutNetwork, NetworkSwitch } from './network';
import { chat, participants, say, type Person } from './people';
import { startServer, stopServer } from './server';

let server: ChildProcess;
let people: Person[] = [];
let link: NetworkSwitch;

test.skip(!canCutNetwork(), 'Corta a rede com o firewall do Linux e exige sudo, como na CI.');
test.setTimeout(150_000);

test.beforeEach(async () => {
  server = await startServer();
  link = await NetworkSwitch.create();
});

test.afterEach(async () => {
  link.restore();
  await Promise.all(people.map((person) => person.close()));
  people = [];
  await link.dispose();
  await stopServer(server);
});

/** Ana transmite a janela e fala; Bia assiste e ouve. Só a rede de `offline` pode cair. */
async function startCall(offline: 'ana' | 'bia'): Promise<[Person, Person]> {
  const own = { args: FAKE_MIC, executablePath: link.executablePath };
  people = await meet(offline === 'ana' ? { ana: own } : { bia: own });
  const [ana, bia] = people as [Person, Person];
  await ana.page.getByRole('button', { name: 'Ligar microfone' }).click();
  await paint(ana, '#ff00ff');
  await share(ana, 'Janelas', 'Alvo do teste');
  await expect.poll(() => seenColor(bia.page), { timeout: 15_000 }).toBe('magenta');
  await expect.poll(() => heardLevel(bia.page)).toBeGreaterThan(0.01);
  return [ana, bia];
}

/** Corta a rede e confere que o firewall está mesmo descartando o que o app envia. */
async function cut(): Promise<void> {
  link.cut();
  await expect
    .poll(() => link.droppedPackets().sent, { message: 'O firewall não barrou o que o app envia.' })
    .toBeGreaterThan(0);
  await expect
    .poll(() => link.droppedPackets().received, {
      message: 'O firewall não barrou o que chega ao app.',
    })
    .toBeGreaterThan(0);
}

/** Corta a rede até o app perceber, e devolve alguns segundos depois. */
async function dropNetwork(person: Person): Promise<void> {
  await cut();
  await expect(person.page.getByText('Reconectando voz')).toBeVisible({ timeout: 45_000 });
  await sleep(5_000);
  link.restore();
  await expect(person.page.getByText('Voz conectada')).toBeVisible({ timeout: 45_000 });
}

/** Imagem, som e chat voltam a funcionar nos dois sentidos, sem ninguém clicar em nada. */
async function expectRecovered(ana: Person, bia: Person): Promise<void> {
  await expect(sharingBar(ana.page)).toContainText('Você está transmitindo sua tela');
  await paint(ana, '#00ff00');
  await expect.poll(() => seenColor(bia.page), { timeout: 30_000 }).toBe('verde');
  await expect.poll(() => heardLevel(bia.page), { timeout: 15_000 }).toBeGreaterThan(0.01);
  await say(bia.page, 'voltou?');
  await expect(chat(ana.page)).toContainText('voltou?', { timeout: 30_000 });
  for (const { page } of [ana, bia]) {
    await expect(participants(page).getByText('Reconectando')).toHaveCount(0, { timeout: 60_000 });
  }
}

test('quem transmite perde a rede e a transmissão volta sozinha', async () => {
  const [ana, bia] = await startCall('ana');
  await dropNetwork(ana);
  await expect(ana.page.getByText('A conexão caiu e a transmissão foi encerrada')).toHaveCount(0);
  await expectRecovered(ana, bia);
});

test('quem assiste perde a rede e volta a ver, ouvir e ler o chat', async () => {
  const [ana, bia] = await startCall('bia');
  await cut();
  await expect(bia.page.getByText('Reconectando voz')).toBeVisible({ timeout: 45_000 });
  // A mensagem enviada durante a queda precisa chegar quando a rede volta.
  await say(ana.page, 'durante a queda');
  await sleep(5_000);
  link.restore();
  await expect(bia.page.getByText('Voz conectada')).toBeVisible({ timeout: 45_000 });
  await expect(chat(bia.page)).toContainText('durante a queda', { timeout: 30_000 });
  await expect(stage(bia.page)).toBeVisible();
  await expectRecovered(ana, bia);
});

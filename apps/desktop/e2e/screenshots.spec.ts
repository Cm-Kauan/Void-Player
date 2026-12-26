import { randomInt } from 'node:crypto';
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { FAKE_MIC, share, stage } from './meeting';
import { navigate, say, signUp, type Person } from './people';
import { startServer, stopServer } from './server';

/**
 * Refaz as imagens do README com o app real, contas fictícias e um banco de desenvolvimento.
 * Só a página do app é fotografada, e a transmissão mostra uma janela de demonstração:
 * nada da tela de quem roda o comando aparece.
 */
const folder = path.resolve(import.meta.dirname, '../../../docs/images');
const photo = (page: Page, name: string) =>
  page.screenshot({ path: path.join(folder, `${name}.png`), animations: 'disabled' });

const DEMO = 'Demonstração';
const demoScene = `<title>${DEMO}</title><style>body{margin:0;overflow:hidden}canvas{display:block}</style>
<canvas width="1280" height="720"></canvas><script>
const c = document.querySelector('canvas').getContext('2d');
function draw(now) {
  const t = now / 1000;
  const sky = c.createLinearGradient(0, 0, 0, 430);
  sky.addColorStop(0, '#120b3a'); sky.addColorStop(0.6, '#5b2a86'); sky.addColorStop(1, '#ff7a7a');
  c.fillStyle = sky; c.fillRect(0, 0, 1280, 430);
  c.fillStyle = '#ffd36e'; c.beginPath(); c.arc(640, 390, 130, Math.PI, 0); c.fill();
  c.fillStyle = '#1d1147';
  for (let i = 0; i < 9; i += 1) {
    const x = i * 180 - 120, h = 90 + ((i * 53) % 110);
    c.beginPath(); c.moveTo(x, 430); c.lineTo(x + 140, 430 - h); c.lineTo(x + 280, 430); c.fill();
  }
  c.fillStyle = '#0d0a26'; c.fillRect(0, 430, 1280, 290);
  c.strokeStyle = '#5b8cff'; c.lineWidth = 2;
  for (let i = -14; i <= 14; i += 1) {
    c.beginPath(); c.moveTo(640 + i * 40, 430); c.lineTo(640 + i * 260, 720); c.stroke();
  }
  for (let i = 0; i < 12; i += 1) {
    const y = 430 + 290 * ((i + (t % 1)) / 12) ** 2;
    c.beginPath(); c.moveTo(0, y); c.lineTo(1280, y); c.stroke();
  }
  const x = 640 + Math.sin(t) * 120;
  c.fillStyle = '#9a6bff';
  c.beginPath(); c.moveTo(x, 560); c.lineTo(x + 70, 650); c.lineTo(x, 625); c.lineTo(x - 70, 650); c.fill();
  requestAnimationFrame(draw);
}
requestAnimationFrame(draw);
</script>`;

test('imagens do README', async () => {
  test.setTimeout(120_000);
  await mkdir(folder, { recursive: true });
  const server = await startServer();
  let people: Person[] = [];
  try {
    const join = (name: string) =>
      signUp(name, { args: FAKE_MIC }, `${name.toLowerCase()}_${randomInt(100, 1000)}`);
    people = await Promise.all([join('Ana'), join('Bia')]);
    const [ana, bia] = people as [Person, Person];
    for (const { app } of people) {
      await app.evaluate(({ BrowserWindow }) =>
        BrowserWindow.getAllWindows()[0]?.setContentSize(1280, 760),
      );
    }

    await navigate(ana.page, 'Amigos');
    await ana.page.getByLabel('Adicionar pelo nome de usuário').fill(bia.username);
    await ana.page.getByRole('button', { name: 'Enviar pedido' }).click();
    await navigate(bia.page, /Amigos/);
    await bia.page.getByRole('button', { name: 'Aceitar' }).click();
    await navigate(bia.page, 'Início');
    await expect(bia.page.getByText(`@${ana.username}`)).toBeVisible();
    await photo(bia.page, 'inicio');

    await navigate(ana.page, 'Início');
    await ana.page.getByRole('button', { name: 'Criar sala' }).click();
    const dialog = ana.page.getByRole('dialog');
    await dialog.getByLabel('Nome da sala').fill('Noite de jogos');
    await dialog.getByRole('button', { name: 'Criar sala' }).click();
    await ana.page.getByRole('button', { name: 'Convidar' }).click();
    await dialog.getByRole('listitem').getByRole('button', { name: 'Convidar' }).click();
    await dialog.getByRole('button', { name: 'Fechar' }).click();
    await bia.page.getByRole('list', { name: 'Convites' }).getByText('Entrar').click();
    for (const { page } of people) await expect(page.getByText('Voz conectada')).toBeVisible();

    await ana.app.evaluate(
      ({ BrowserWindow }, { title, html }) =>
        new BrowserWindow({
          title,
          width: 1280,
          height: 720,
          frame: false,
          alwaysOnTop: true,
        }).loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(html)}`),
      { title: DEMO, html: demoScene },
    );
    await share(ana, 'Janelas', DEMO);
    await ana.page.getByRole('button', { name: 'Ligar microfone' }).click();
    await say(ana.page, 'Bora? Já estou transmitindo');
    await say(bia.page, 'Chegou lisinho aqui');
    await say(ana.page, 'Vou tentar a última fase');
    await expect(stage(bia.page)).toBeVisible();
    await expect(bia.page.getByRole('log')).toContainText('última fase');
    // A imagem começa leve e ganha nitidez aos poucos.
    await expect
      .poll(() => bia.page.locator('video').evaluate((v: HTMLVideoElement) => v.videoWidth), {
        timeout: 20_000,
      })
      .toBeGreaterThanOrEqual(960);
    await bia.page.waitForTimeout(5_000);
    await photo(bia.page, 'sala');
  } finally {
    await Promise.all(people.map((person) => person.close()));
    await stopServer(server);
  }
});

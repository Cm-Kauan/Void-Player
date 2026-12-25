import type { ChildProcess } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { expect, test, type Page } from '@playwright/test';
import { launchApp, type LaunchedApp } from './launch';
import { startServer, stopServer } from './server';

const PASSWORD = 'uma-senha-bem-longa';

let server: ChildProcess;
let apps: LaunchedApp[] = [];

test.beforeEach(async () => {
  server = await startServer();
});
test.afterEach(async () => {
  await Promise.all(apps.map((app) => app.close()));
  apps = [];
  await stopServer(server);
});

/** Abre um app próprio e cria uma conta pela interface. */
async function signUp(displayName: string) {
  const app = await launchApp();
  apps.push(app);
  const { page } = app;
  const username = `t${randomBytes(6).toString('hex')}`;
  await page.getByRole('button', { name: 'Criar conta' }).click();
  await page.getByLabel('Como quer ser chamado').fill(displayName);
  await page.getByLabel('Nome de usuário').fill(username);
  await page.getByLabel('E-mail').fill(`${username}@example.com`);
  await page.getByLabel('Senha').fill(PASSWORD);
  await page.getByRole('button', { name: 'Criar conta' }).click();
  await expect(connection(page)).toContainText('Conectado');
  return { page, username };
}

const connection = (page: Page) => page.getByRole('complementary').getByRole('status').first();
const navigate = (page: Page, name: string | RegExp) =>
  page.getByRole('navigation').getByRole('button', { name }).click();
const participants = (page: Page) => page.getByRole('complementary', { name: 'Participantes' });
const chat = (page: Page) => page.getByRole('log');

async function say(page: Page, text: string): Promise<void> {
  await page.getByLabel('Mensagem', { exact: true }).fill(text);
  await page.keyboard.press('Enter');
}

test('dois amigos se adicionam, dividem uma sala e conversam', async () => {
  const [ana, bia] = await Promise.all([signUp('Ana'), signUp('Bia')]);

  await test.step('amizade', async () => {
    await navigate(ana.page, 'Amigos');
    await ana.page.getByLabel('Adicionar pelo nome de usuário').fill(bia.username);
    await ana.page.getByRole('button', { name: 'Enviar pedido' }).click();
    await expect(ana.page.getByRole('region', { name: 'Pedidos enviados' })).toContainText('Bia');
    await navigate(bia.page, /Amigos/);
    await bia.page.getByRole('button', { name: 'Aceitar' }).click();
    await expect(ana.page.getByRole('region', { name: 'Seus amigos' })).toContainText('online');
  });

  await test.step('convite e entrada', async () => {
    await navigate(ana.page, 'Início');
    await ana.page.getByRole('button', { name: 'Criar sala' }).click();
    const dialog = ana.page.getByRole('dialog');
    await dialog.getByLabel('Nome da sala').fill('Noite de jogos');
    await dialog.getByRole('button', { name: 'Criar sala' }).click();
    await ana.page.getByRole('button', { name: 'Convidar' }).click();
    await dialog.getByRole('listitem').getByRole('button', { name: 'Convidar' }).click();
    await expect(dialog).toContainText('Convidado');
    await dialog.getByRole('button', { name: 'Fechar' }).click();

    await bia.page.getByRole('list', { name: 'Convites' }).getByText('Entrar').click();
    for (const { page } of [ana, bia]) {
      await expect(participants(page)).toContainText('Na sala (2)');
      await expect(participants(page).getByRole('img', { name: 'Administrador' })).toHaveCount(1);
    }
  });

  await test.step('chat nos dois sentidos', async () => {
    await say(ana.page, 'oi, <b>Bia</b>');
    await expect(chat(bia.page)).toContainText('oi, <b>Bia</b>');
    await say(bia.page, 'cheguei');
    await expect(chat(ana.page)).toContainText('cheguei');
    await expect(chat(ana.page).getByRole('article')).toHaveCount(2);
  });

  await test.step('só o administrador encerra, e a outra pessoa é avisada', async () => {
    await expect(bia.page.getByRole('button', { name: 'Encerrar sala' })).toHaveCount(0);
    await ana.page.getByRole('button', { name: 'Encerrar sala' }).click();
    await ana.page.getByRole('button', { name: 'Encerrar para todos' }).click();
    await expect(bia.page.getByText('A sala Noite de jogos foi encerrada')).toBeVisible();
    for (const { page } of [ana, bia]) {
      await expect(page.getByRole('button', { name: 'Criar sala' })).toBeVisible();
      await expect(page.getByRole('region', { name: 'Salas recentes' })).toContainText('Encerrada');
    }
  });
});

test('entra por código, sobrevive à queda do servidor e sai da conta', async () => {
  const [ana, bia] = await Promise.all([signUp('Ana'), signUp('Bia')]);
  await ana.page.getByRole('button', { name: 'Criar sala' }).click();
  await ana.page.getByLabel('Nome da sala').fill('Sala');
  await ana.page.getByRole('dialog').getByRole('button', { name: 'Criar sala' }).click();
  await ana.page.getByRole('button', { name: /Copiar código/ }).click();
  const app = apps[0]?.page === ana.page ? apps[0] : apps[1];
  const code = await app?.app.evaluate(({ clipboard }) => clipboard.readText());
  expect(code).toMatch(/^\w{4}-\w{4}$/);

  await bia.page.getByRole('button', { name: 'Entrar com código' }).click();
  await bia.page.getByLabel('Código da sala').fill('ZZZZ-ZZZZ');
  await bia.page.getByRole('button', { name: 'Entrar na sala' }).click();
  await expect(bia.page.getByRole('alert')).toContainText('Sala não encontrada');
  await bia.page.getByLabel('Código da sala').fill(code?.toLowerCase() ?? '');
  await bia.page.getByRole('button', { name: 'Entrar na sala' }).click();
  await expect(participants(ana.page)).toContainText('Bia');

  await test.step('queda e retorno do servidor', async () => {
    await stopServer(server);
    await expect(ana.page.getByText('Conexão perdida')).toBeVisible();
    await say(ana.page, 'antes');
    await expect(ana.page.getByRole('alert')).toContainText('Mensagem não enviada');
    server = await startServer();
    await expect(ana.page.getByText('Conexão perdida')).toBeHidden({ timeout: 15_000 });
    await expect(participants(ana.page).getByText('Reconectando')).toHaveCount(0, {
      timeout: 15_000,
    });
    // O texto que não foi enviado continua no campo.
    await ana.page.getByRole('button', { name: 'Enviar' }).click();
    await expect(chat(bia.page)).toContainText('antes');
  });

  await test.step('sair da conta tira da sala os dados da pessoa', async () => {
    await navigate(bia.page, 'Configurações');
    await expect(bia.page.getByText('Respondendo', { exact: true })).toBeVisible();
    await bia.page.getByRole('button', { name: 'Sair da conta' }).click();
    await expect(bia.page.getByRole('heading', { name: 'Entre no Vortex' })).toBeVisible();
    await expect(participants(ana.page)).toContainText('Reconectando');
  });
});

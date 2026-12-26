import { randomBytes } from 'node:crypto';
import { expect, type Page } from '@playwright/test';
import { launchApp, type LaunchedApp, type LaunchOptions } from './launch';

export const PASSWORD = 'uma-senha-bem-longa';

export interface Person extends LaunchedApp {
  username: string;
}

/** Abre um app próprio e cria uma conta pela interface. */
export async function signUp(
  displayName: string,
  options?: LaunchOptions,
  username = `t${randomBytes(6).toString('hex')}`,
): Promise<Person> {
  const app = await launchApp(options);
  const { page } = app;
  await page.getByRole('button', { name: 'Criar conta' }).click();
  await page.getByLabel('Como quer ser chamado').fill(displayName);
  await page.getByLabel('Nome de usuário').fill(username);
  await page.getByLabel('E-mail').fill(`${username}@example.com`);
  await page.getByLabel('Senha').fill(PASSWORD);
  await page.getByRole('button', { name: 'Criar conta' }).click();
  await expect(connection(page)).toContainText('Conectado');
  return { ...app, username };
}

export const connection = (page: Page) =>
  page.getByRole('complementary').getByRole('status').first();
export const navigate = (page: Page, name: string | RegExp) =>
  page.getByRole('navigation').getByRole('button', { name }).click();
export const participants = (page: Page) =>
  page.getByRole('complementary', { name: 'Participantes' });
export const chat = (page: Page) => page.getByRole('log');

export async function say(page: Page, text: string): Promise<void> {
  await page.getByLabel('Mensagem', { exact: true }).fill(text);
  await page.keyboard.press('Enter');
}

import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { _electron as electron, expect, test } from '@playwright/test';

const root = path.resolve(import.meta.dirname, '..');
// Na CI do Windows, testa o executável empacotado em vez do código compilado.
const executablePath = process.env.LAB_EXECUTABLE;

test('mede vídeo e áudio reais e gera um relatório sem dados pessoais', async () => {
  const args = executablePath ? [] : [root];
  if (process.platform === 'linux') args.push('--no-sandbox');
  const app = await electron.launch({ args, ...(executablePath && { executablePath }) });
  try {
    const page = await app.firstWindow();
    const videoButton = page.getByRole('button', { name: 'Testar vídeo' });
    const audioButton = page.getByRole('button', { name: 'Testar áudio' });
    await expect(videoButton).toBeDisabled();

    await page
      .getByRole('radio', { name: /^Monitor/ })
      .first()
      .click();
    await videoButton.click();
    await expect(page.locator('#live')).toContainText('Capturando sua tela');
    await expect(videoButton).toBeEnabled({ timeout: 90_000 });
    await expect(page.locator('#live')).toBeHidden();

    await audioButton.click();
    await expect(audioButton).toBeEnabled({ timeout: 30_000 });
    await page.screenshot({ path: path.join(root, 'test-results/lab.png'), fullPage: true });

    const text = (await page.locator('#report').textContent()) ?? '';
    await mkdir(path.join(root, 'test-results'), { recursive: true });
    await writeFile(path.join(root, 'test-results/report.json'), text);
    const report = JSON.parse(text);

    expect(report.system.electron).toBe('45.8.2');
    const measured = report.video[0].codecs.filter(
      (codec: { status: string }) => codec.status === 'measured',
    );
    expect(measured.length).toBeGreaterThan(0);
    expect(measured[0].measurement.encodedFps).toBeGreaterThan(0);
    // Máquinas de CI podem não ter placa de som: exige um veredito, não um resultado.
    expect(report.audio).toHaveLength(1);
    expect(text).not.toMatch(/thumbnail|"name"/);
  } finally {
    await app.close();
  }
});

import type { ChildProcess } from 'node:child_process';
import { writeFile } from 'node:fs/promises';
import { setTimeout as sleep } from 'node:timers/promises';
import { expect, test } from '@playwright/test';
import { measureLatency, meet, report, share, showClock, stage, type Latency } from './meeting';
import type { Person } from './people';
import { startServer, stopServer } from './server';

/** Duração em minutos. A CI comum roda poucos minutos; a verificação longa, 120. */
const MINUTES = Number(process.env.VORTEX_SOAK_MINUTES ?? 3);
const SAMPLE_EVERY_MS = Math.min(30_000, (MINUTES * 60_000) / 20);
/** O app pode crescer até este tanto depois de aquecer: 10% ou 60 MB, o que for maior. */
const MAX_GROWTH = { share: 0.1, mb: 60 };

let server: ChildProcess;
let people: Person[] = [];

test.setTimeout((MINUTES + 5) * 60_000);

test.beforeEach(async () => {
  server = await startServer();
});

test.afterEach(async () => {
  await Promise.all(people.map((person) => person.close()));
  people = [];
  await stopServer(server);
});

/** Memória de todos os processos do app, em MB. */
const memoryOf = (person: Person) =>
  person.app.evaluate(
    ({ app }) =>
      app.getAppMetrics().reduce((sum, { memory }) => sum + memory.workingSetSize, 0) / 1024,
  );

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? NaN;
};

test('memória e atraso estáveis com voz e transmissão ligadas', async () => {
  people = await meet();
  const [ana, bia] = people as [Person, Person];
  await ana.page.getByRole('button', { name: 'Ligar microfone' }).click();
  await showClock(ana);
  await share(ana, 'Janelas', 'Relógio do teste');
  await expect(stage(bia.page)).toBeVisible();
  await expect
    .poll(async () => (await measureLatency(bia.page, 1)).frames, { timeout: 20_000 })
    .toBeGreaterThan(10);

  const latency: { start: Latency; end?: Latency } = { start: await measureLatency(bia.page, 10) };
  const samples: { minute: number; ana: number; bia: number }[] = [];
  const startedAt = Date.now();
  while (Date.now() - startedAt < MINUTES * 60_000) {
    const [anaMb, biaMb] = await Promise.all([memoryOf(ana), memoryOf(bia)]);
    samples.push({ minute: (Date.now() - startedAt) / 60_000, ana: anaMb, bia: biaMb });
    await sleep(SAMPLE_EVERY_MS);
  }
  latency.end = await measureLatency(bia.page, 10);

  // O começo serve para aquecer: caches, codificador e o ajuste de qualidade.
  const warmUp = Math.min(10, MINUTES / 3);
  const steady = samples.filter(({ minute }) => minute >= warmUp);
  const span = Math.max(2, Math.ceil(steady.length / 10));
  const growth = (['ana', 'bia'] as const).map((who) => {
    const values = steady.map((sample) => sample[who]);
    const first = median(values.slice(0, span));
    const last = median(values.slice(-span));
    return { who, first, last, limit: first + Math.max(first * MAX_GROWTH.share, MAX_GROWTH.mb) };
  });
  const result = { minutes: MINUTES, latency, growth, samples };
  await writeFile(test.info().outputPath('soak.json'), JSON.stringify(result, null, 2));
  await test.info().attach('soak.json', { body: JSON.stringify(result, null, 2) });
  for (const { who, first, last } of growth) {
    report(
      `Memória de ${who}`,
      `${Math.round(first)} MB depois de aquecer e ${Math.round(last)} MB no fim, em ${MINUTES} min.`,
    );
  }
  report(
    'Atraso no uso prolongado',
    `Mediana de ${latency.start.median} ms no começo e ${latency.end.median} ms no fim.`,
  );

  for (const { last, limit } of growth) expect(last).toBeLessThan(limit);
  expect(latency.end.frames).toBeGreaterThan(100);
  expect(latency.end.median).toBeLessThan(Math.max(300, latency.start.median * 1.5));
});

import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'e2e',
  globalSetup: './e2e/require-free-port.ts',
  timeout: 60_000,
  workers: 1,
  forbidOnly: Boolean(process.env.CI),
  // Na CI, cada falha também vira uma anotação do GitHub, legível sem abrir os registros.
  reporter: process.env.CI ? [['list'], ['github']] : 'list',
  projects: [
    // Não precisa de servidor: verifica a janela, o isolamento e o estado offline.
    { name: 'shell', testMatch: 'shell.spec.ts' },
    // Exige PostgreSQL. Sobe a API compilada por conta própria.
    { name: 'integration', testMatch: 'integration.spec.ts' },
    // Exige PostgreSQL e LiveKit. Transmite a tela de um app real para outro.
    { name: 'media', testMatch: 'media.spec.ts' },
    // Como `media`, cortando a rede de um app com o firewall. Só no Linux com sudo.
    { name: 'network', testMatch: 'reconnect.spec.ts' },
    // Voz e transmissão por muito tempo, medindo memória e atraso. Duração em VORTEX_SOAK_MINUTES.
    { name: 'soak', testMatch: 'soak.spec.ts' },
    // O app empacotado e, só na CI, o instalador. Exige `pnpm package:desktop`.
    { name: 'package', testMatch: 'packaged.spec.ts' },
    // Refaz as imagens do README. Mesmas exigências de `media`.
    { name: 'screenshots', testMatch: 'screenshots.spec.ts' },
  ],
});

# Vortex: guia para agentes

App desktop de transmissão de jogos (Electron + Fastify + LiveKit). Leia `ROADMAP.md` antes de começar: o trabalho segue **uma fase por vez**, com aprovação do usuário entre elas.

## Comandos

- `pnpm prepare:code`: compila os contratos e gera o cliente Prisma. Necessário antes de rodar tarefas de um pacote isolado.
- `pnpm typecheck`, `pnpm lint`, `pnpm test`: verificações. Os testes do servidor exigem `pnpm infra:up` e usam um banco próprio (`vortex_test`), criado sozinho.
- `pnpm test:e2e`: abre o Electron real. Exige a porta 3333 livre.
- `pnpm --filter @vortex/desktop test:integration`: dois apps, API, PostgreSQL e LiveKit reais, com voz e transmissão. Exige `pnpm build`, `pnpm infra:up`, banco migrado e a porta 3333 livre. No Linux, exige também um gerenciador de janelas e PulseAudio (veja a CI).
- Os testes de queda de rede (`reconnect.spec.ts`) mexem no firewall e só rodam no Linux com sudo sem senha. Em outros sistemas, pulam.
- `pnpm --filter @vortex/desktop test:soak`: voz e transmissão por `VORTEX_SOAK_MINUTES` minutos (padrão 3), medindo memória e atraso. Mesmas exigências da integração.
- `pnpm --filter @vortex/capture-lab test:e2e`: mede vídeo e áudio de verdade (cerca de 1 min). Exige `build` antes.
- `pnpm package:desktop`: gera o instalador, só no Windows. `pnpm --filter @vortex/desktop test:package` testa o app empacotado; a instalação em si só é testada na CI.
- `pnpm --filter @vortex/desktop screenshots`: refaz as imagens do README com contas fictícias. Mesmas exigências da integração.
- No Linux sem tela, prefixe os testes do Electron com `xvfb-run -a`.

## Regras

- Nunca usar dados simulados na interface. O que não existe aparece como indisponível.
- Uma funcionalidade só está concluída com teste do comportamento real, não só com a tela pronta.
- Captura, áudio e codificação por GPU só contam como verificados em Windows real.
- Segredos (LiveKit, JWT, banco) ficam só no servidor. Variáveis `VITE_*` vão para dentro do app.
- O renderer não importa `electron` nem `node:*`. Canal IPC novo: declarar em `src/shared/ipc.ts` e registrar por `register-ipc.ts`, que valida a origem.
- Captura de tela só pela escolha em `main/capture/`. Nenhuma mudança pode permitir transmitir sem o aviso visível.
- Permissões são negadas por padrão em `lockdown.ts`. Liberar uma por vez, com teste.
- Tipos trocados entre app e servidor ficam em `packages/contracts`, com schema Zod.
- Toda ação do app passa pela API REST. O WebSocket só avisa, e o app busca o estado atual.
- Mudança em sala trava a linha da sala na transação (`rooms.service.ts`). Evento é enviado só depois do commit.
- Permissão se confere no servidor, sempre, e ganha teste com alguém de fora.
- Textos da interface em português do Brasil.
- Mudança relevante atualiza `ROADMAP.md`, `CHANGELOG.md` e, se for decisão de arquitetura, um ADR.

## Versões travadas

- TypeScript 6.0.x: `typescript-eslint` ainda não aceita a 7.
- Prisma 7.10.x: `prisma` e `@prisma/client` devem ter a mesma versão.
- Preload em CommonJS: exigência do sandbox do Electron.

# Vortex

Aplicativo desktop para grupos de amigos compartilharem jogos e telas em tempo real. Plataforma inicial: Windows 10 e 11.

> **Estado atual: Fase 1 (fundação).** O app abre, conecta à API e mostra o estado do servidor. Contas, salas, chat e transmissão **ainda não existem**. Veja o [ROADMAP](ROADMAP.md).

## Começar

Requisitos: Node.js 22.12+, pnpm 10 e Docker.

Copie `apps/server/.env.example` para `apps/server/.env` e rode, um por vez:

```bash
pnpm install
```

```bash
pnpm infra:up
```

```bash
pnpm db:migrate
```

Depois, em dois terminais:

```bash
pnpm dev:server
```

```bash
pnpm dev:desktop
```

## Documentação

- [Execução local](docs/local-development.md)
- [Teste de captura no Windows](docs/capture-lab.md)
- [Instalação](docs/installation.md)
- [Variáveis de ambiente](docs/environment.md)
- [Arquitetura](ARCHITECTURE.md)
- [Decisões técnicas](docs/adr/)
- [Roadmap](ROADMAP.md) e [histórico de mudanças](CHANGELOG.md)

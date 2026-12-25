# Execução local

## Primeira vez

1. Instale as dependências:

```bash
pnpm install
```

2. Copie `apps/server/.env.example` para `apps/server/.env`. Os valores já servem para desenvolvimento.

3. Suba o PostgreSQL e o LiveKit:

```bash
pnpm infra:up
```

4. Crie as tabelas:

```bash
pnpm db:migrate
```

## No dia a dia

Em um terminal, a API:

```bash
pnpm dev:server
```

Em outro, o app:

```bash
pnpm dev:desktop
```

O canto inferior esquerdo deve mostrar "Conectado". Na primeira execução, o Electron baixa cerca de 125 MB.

### Testar com duas contas

Abra um segundo app com outro perfil. Primeiro compile:

```bash
pnpm build
```

Depois, com a API rodando, execute em dois terminais, trocando `perfil-a` por `perfil-b` no segundo:

```bash
pnpm --filter @vortex/desktop exec electron . --user-data-dir=perfil-a
```

## Verificações

| Comando                                          | O que faz                                               |
| ------------------------------------------------ | ------------------------------------------------------- |
| `pnpm typecheck`                                 | Tipos                                                   |
| `pnpm lint`                                      | ESLint e Prettier                                       |
| `pnpm test`                                      | Testes de unidade e do banco (exige PostgreSQL migrado) |
| `pnpm test:e2e`                                  | Abre o app compilado                                    |
| `pnpm --filter @vortex/desktop test:integration` | App e API reais; rode `pnpm build` antes                |

Feche a API antes dos dois últimos: eles precisam da porta 3333 livre.

## Mudar o banco

Edite `apps/server/prisma/schema.prisma` e crie a migração:

```bash
pnpm --filter @vortex/server db:migrate:dev --name descricao_curta
```

## Problemas comuns

- **"Sem conexão" no app:** a API não está rodando ou usa outra porta.
- **"Banco de dados fora do ar":** execute `pnpm infra:up`.
- **"Configuração de ambiente inválida":** falta criar `apps/server/.env` ou incluir nele uma variável nova do `.env.example`.
- **Módulo `@vortex/contracts` não encontrado:** execute `pnpm prepare:code`.

# Arquitetura

Itens marcados com **(planejado)** ainda não existem no código.

## Visão geral

```text
┌──────────── Desktop (Electron) ────────────┐
│ Renderer (React, isolado)                  │
│    │ ponte tipada (preload, sandbox)       │
│ Main: janela, protocolo app://, IPC        │
└──────┬───────────────────────────┬─────────┘
       │ HTTP(S)                   │ WebRTC (planejado)
┌──────▼───────────┐       ┌───────▼─────────┐
│ API (Fastify)    │       │ LiveKit SFU     │
└──────┬───────────┘       │ (planejado)     │
  PostgreSQL               └─────────────────┘
```

## Pacotes

| Pacote               | Responsabilidade                                                    |
| -------------------- | ------------------------------------------------------------------- |
| `apps/desktop`       | Aplicativo Electron                                                 |
| `apps/capture-lab`   | Teste de captura da Fase 1.5. Independente do produto e descartável |
| `apps/server`        | API REST e, depois, tempo real, autenticação e tokens do LiveKit    |
| `packages/contracts` | Schemas Zod e tipos compartilhados                                  |
| `packages/config`    | Configuração base do TypeScript                                     |

## Desktop

- `main/`: cria a janela, serve a interface e responde ao IPC.
- `main/security/`: protocolo `app://`, CSP, permissões e bloqueio de navegação.
- `preload/`: expõe funções específicas em `window.vortex`, nunca o `ipcRenderer`.
- `shared/`: contrato do IPC e validação do endereço da API.
- `renderer/features/`: uma pasta por área do produto.
- `renderer/services/`: comunicação externa. Componentes não chamam `fetch`.

### Segurança do app

- `contextIsolation` e `sandbox` ligados, `nodeIntegration` desligado.
- Interface servida por `app://vortex`, com CSP sem `unsafe-*` e rede restrita à API.
- Todas as permissões negadas, inclusive microfone e captura de tela. A Fase 3 libera cada uma por ação explícita do usuário.
- Navegação externa, janelas novas e webviews bloqueadas.
- Cada chamada IPC verifica a origem e exige o frame principal.
- Fora de `localhost`, só HTTPS.

No modo de desenvolvimento, a interface vem do Vite e **não** recebe a CSP. Os testes `test:e2e` usam o app compilado, com a CSP ativa.

## Servidor

- `config/env.ts` valida o ambiente e impede a inicialização se algo estiver errado.
- `app.ts` monta a aplicação com dependências injetadas, o que permite testar sem rede.
- `modules/` tem uma pasta por domínio.
- Erros seguem o formato `{ error: { code, message, requestId } }`; detalhes internos vão só para o log.
- CORS por lista de origens, limite de 300 requisições por minuto por IP e corpo máximo de 64 KB.

| Rota                | Uso                           |
| ------------------- | ----------------------------- |
| `GET /health`       | O processo está vivo          |
| `GET /health/ready` | Banco respondendo: 200 ou 503 |

O limite por IP usa o endereço da conexão. Atrás de um proxy reverso, será preciso configurar `trustProxy` (Fase 5).

## Transmissão (planejado)

1. A API confere a permissão na sala e emite um token LiveKit curto, restrito a ela.
2. O app publica vídeo, áudio do sistema e microfone como tracks separadas.
3. O SFU distribui a cada espectador a qualidade que a conexão suporta.
4. Webhooks do LiveKit confirmam entradas, saídas e encerramentos ao backend.

O áudio do sistema ficará atrás de uma interface própria, porque o método depende do teste em Windows. Veja o [ADR 0003](docs/adr/0003-audio-do-sistema.md).

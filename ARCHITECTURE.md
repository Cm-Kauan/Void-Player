# Arquitetura

Itens marcados com **(planejado)** ainda não existem no código.

## Visão geral

```text
┌──────────── Desktop (Electron) ────────────┐
│ Renderer (React, isolado)                  │
│    │ ponte tipada (preload, sandbox)       │
│ Main: janela, protocolo app://, IPC        │
└──────┬───────────────────────────┬─────────┘
       │ HTTP(S) + WS              │ WebRTC
┌──────▼───────────┐       ┌───────▼─────────┐
│ API (Fastify)    │       │ LiveKit SFU     │
└──────┬───────────┘       │ (voz e vídeo)   │
  PostgreSQL               └─────────────────┘
```

## Pacotes

| Pacote               | Responsabilidade                                                    |
| -------------------- | ------------------------------------------------------------------- |
| `apps/desktop`       | Aplicativo Electron                                                 |
| `apps/capture-lab`   | Teste de captura da Fase 1.5. Independente do produto e descartável |
| `apps/server`        | API REST, avisos em tempo real, autenticação e tokens do LiveKit    |
| `packages/contracts` | Schemas Zod e tipos compartilhados                                  |
| `packages/config`    | Configuração base do TypeScript                                     |

## Desktop

- `main/`: cria a janela, serve a interface e responde ao IPC.
- `main/security/`: protocolo `app://`, CSP, permissões e bloqueio de navegação.
- `preload/`: expõe funções específicas em `window.vortex`, nunca o `ipcRenderer`.
- `shared/`: contrato do IPC e validação do endereço da API.
- `renderer/features/`: uma pasta por área do produto.
- `renderer/services/`: API, sessão e tempo real. Componentes não chamam `fetch`.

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
- CORS por lista de origens, também conferida no WebSocket, e corpo máximo de 64 KB.

| Rota                | Uso                           |
| ------------------- | ----------------------------- |
| `GET /health`       | O processo está vivo          |
| `GET /health/ready` | Banco respondendo: 200 ou 503 |

## Contas e sessões

- Senhas com Argon2id. O login leva o mesmo tempo com ou sem conta, para não revelar e-mails.
- Token de acesso (JWT) de 15 minutos e token de renovação de 30 dias, trocado a cada uso. O banco guarda só o hash.
- Um token de renovação antigo que reaparece encerra a sessão, pois indica cópia. Há 30 s de tolerância para respostas perdidas na rede.
- Cada chamada confere se a sessão ainda existe, então sair da conta vale na hora e derruba o WebSocket.
- No desktop, o token de renovação fica no disco com `safeStorage` (DPAPI no Windows). O de acesso, só em memória.

## Salas

- Cada pessoa fica em uma sala por vez, garantido por índice único no banco.
- Entradas, saídas, mensagens e encerramento travam a linha da sala e acontecem em sequência.
- Se o administrador sai, a administração passa a quem está há mais tempo. A sala vazia fecha.
- Quem perde a conexão aparece como "Reconectando" e sai após 45 s.
- Encerrar apaga mensagens e convites. Nome, participantes e datas ficam para as salas recentes.

## Tempo real

Toda ação passa pela API REST. O WebSocket (Socket.IO) só leva avisos do servidor ao app. Eventos `*:changed` não têm dados: o app busca o estado atual, e a ordem de chegada não importa. Só `chat:message` traz conteúdo.

Os destinatários saem do banco a cada envio, e não de canais por sala. Assim, quem saiu nunca recebe mensagens. Veja o [ADR 0004](docs/adr/0004-tempo-real.md).

## Limites de uso

São contados por conta nas rotas autenticadas e por IP nas demais. O login aceita 10 tentativas por minuto. Atrás de um proxy reverso, `TRUSTED_PROXIES` diz de quais endereços a API aceita o IP real.

## Produção

Um servidor com Docker Compose (`infra/production/`): Caddy com HTTPS, API, PostgreSQL, LiveKit com TURN e backup diário. Veja o [guia](docs/production.md) e o [ADR 0006](docs/adr/0006-producao.md).

## Voz e transmissão

1. Ao entrar na sala, o app pede um token em `POST /rooms/:id/media-token`. A API confere a participação e assina um token de 2 minutos, só para aquela sala.
2. O app conecta ao LiveKit. Microfone, tela e som do PC são publicados em separado, e só por ação da pessoa.
3. O LiveKit distribui o vídeo em duas versões, conforme a conexão e o tamanho na tela de quem assiste.
4. Sair, cair ou encerrar a sala remove a mídia da pessoa no LiveKit.
5. O LiveKit avisa cada entrada em `POST /livekit/webhook`, com assinatura. Quem não está mais na sala é removido, mesmo com um token ainda válido.

### Captura no desktop

- O processo main só entrega a captura depois de uma escolha feita no app, e cada escolha vale uma vez (`main/capture/`).
- Ao entregar, o main liga o aviso no título e no ícone da barra de tarefas. O app mostra uma faixa em todas as telas.
- Permissões liberadas: microfone, captura de tela e tela cheia, só para a página do app. A câmera continua bloqueada.
- Durante a transmissão, a janela não é pausada quando o jogo a cobre.
- `renderer/services/media/` concentra o LiveKit. Os números da faixa vêm das estatísticas do WebRTC.

O som do PC é opcional e começa desligado, pelo risco de eco. Veja os ADRs [0003](docs/adr/0003-audio-do-sistema.md) e [0005](docs/adr/0005-midia.md).

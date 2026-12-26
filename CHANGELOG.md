# Histórico de mudanças

## [Não lançado]

### Adicionado

- Estrutura do monorepo, com contratos compartilhados entre app e servidor.
- App desktop com início, amigos e configurações. As ações de sala aparecem desativadas.
- Estado de conexão com o servidor, com nova tentativa manual e automática.
- API com rotas de saúde e integração com PostgreSQL.
- Integração contínua em Linux e Windows.
- App separado para medir captura, eco e codificação em um PC real ([guia](docs/capture-lab.md)).
- Contas com e-mail e senha, sessão guardada com criptografia do Windows e edição do nome.
- Amigos: pedido pelo nome de usuário, aceite, recusa, remoção e presença online.
- Salas privadas para até 10 pessoas, com código, convite a amigos, administrador e encerramento.
- Chat em tempo real com histórico enquanto a sala está aberta.
- Salas recentes na tela inicial.
- Voz na sala, com microfone desligado ao entrar e volume por pessoa.
- Transmissão de monitor ou janela, com qualidade, limite de envio, som do PC opcional e tela cheia.
- Aviso fixo de transmissão no app, no título da janela e no ícone da barra de tarefas.

### Mudou

- O servidor exige as variáveis `JWT_SECRET`, `LIVEKIT_URL`, `LIVEKIT_API_KEY` e `LIVEKIT_API_SECRET`. Copie-as do `.env.example` para o seu `.env`.

### Corrigido

- Mensagens que chegavam enquanto o histórico do chat carregava pela primeira vez podiam não aparecer.
- No Windows, fechar o app logo após o primeiro login podia exigir entrar de novo.

### Corrigido

- O app não baixa mais dicionários ortográficos de um servidor do Google ao abrir.

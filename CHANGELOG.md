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

### Mudou

- O servidor exige a variável `JWT_SECRET`. Copie-a do `.env.example` para o seu `.env`.

### Corrigido

- O app não baixa mais dicionários ortográficos de um servidor do Google ao abrir.

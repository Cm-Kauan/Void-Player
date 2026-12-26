# Roadmap

Um item só é marcado quando o comportamento real foi verificado.

## Fase 1: Fundação

- [x] Monorepo, TypeScript, lint e testes
- [x] Electron com isolamento e permissões negadas por padrão
- [x] API com validação de ambiente, CORS, limite de requisições e erros padronizados
- [x] PostgreSQL, Prisma e primeira migração
- [x] Layout inicial: início, amigos e configurações
- [x] Estado de conexão real, com reconexão automática
- [x] Documentação
- [ ] App aberto e revisado em um PC com Windows

## Fase 1.5: Teste de captura no Windows

- [x] App de teste, com executável portátil gerado pela CI
- [ ] Relatório de pelo menos um PC com Windows
- [ ] Captura de monitor, janela e jogo
- [ ] Áudio do sistema sem eco (Windows 10 e 11)
- [ ] Uso real do codificador da GPU em 1080p60
- [ ] Escolha do método de áudio registrada no ADR 0003

## Fase 2: Salas

- [x] Cadastro, login e sessões
- [x] Amigos: adicionar, aceitar, remover e ver quem está online
- [x] Salas privadas, código, convite, saída e encerramento
- [x] Participantes e administrador
- [x] Chat em tempo real com histórico da sessão
- [x] Histórico de salas recentes

## Fase 3: Streaming

- [x] LiveKit e tokens por sala
- [x] Seletor de monitor e janela
- [x] Transmissão e reprodução, com tela cheia
- [x] Microfone e volume por participante
- [ ] Som do PC: pronto e testado no Linux. Falta confirmar som e eco em um Windows com saída de áudio
- [x] Qualidade: 720p/1080p, 30/60 FPS, bitrate e automático
- [ ] Teste entre dois computadores, com placa de vídeo ([roteiro](docs/two-computers.md))

## Fase 4: Otimização

Como cada medição funciona: [desempenho](docs/performance.md).

- [ ] Latência abaixo de 300 ms na mesma região. Na CI, numa só máquina e sem placa de vídeo, a mediana de tela a tela fica em 18 ms no Linux e 34 ms no Windows. Falta medir entre dois PCs com o servidor hospedado
- [ ] 1080p60 estável com GPU compatível
- [ ] Memória estável por 2 horas: teste pronto, aguardando a execução de 2 horas na CI
- [x] Reconexão sob perda de rede: transmissão, voz e chat voltam sozinhos depois de um corte real da rede de um app (testado no Linux)

## Fase 5: Distribuição

- [ ] Instalador Windows e assinatura
- [ ] Atualização automática
- [ ] Compose de produção, TLS, TURN e backup
- [ ] Guia de uso

## Futuro

Perfis personalizados, atividade dos amigos, múltiplas transmissões, gravação, clipes, arquivos, notificações, controle remoto autorizado, salas persistentes, codecs avançados e temas.

<div align="center">

<img src="apps/desktop/build/icon.png" alt="" width="96">

# Vortex

**Transmita seus jogos e converse com os amigos, em salas privadas.**

[Baixar para Windows](https://github.com/Cm-Kauan/Void-Player/releases) · [Como usar](#como-usar) · [Privacidade](#privacidade) · [Para desenvolvedores](#para-desenvolvedores)

</div>

![Sala do Vortex com uma transmissão de tela, duas pessoas na voz e o chat ao lado](docs/images/sala.png)

> [!IMPORTANT]
> **O Vortex está em desenvolvimento e ainda não tem um servidor público.** O app abre e instala, mas, para criar conta e entrar em salas, é preciso [rodar o servidor no próprio PC](docs/local-development.md). Este aviso sai quando o servidor estiver no ar.

## O que ele faz

- **Transmissão de tela:** monitor inteiro ou uma janela, em 720p ou 1080p, com o som do PC se você quiser.
- **Voz:** microfone desligado ao entrar e volume ajustável para cada pessoa.
- **Salas privadas:** até 10 pessoas. Só entra quem tem o código ou um convite.
- **Chat:** mensagens em tempo real enquanto a sala está aberta.
- **Amigos:** veja quem está online e convide com um clique.

![Tela inicial do Vortex, com os botões de criar sala e entrar com código e a lista de amigos online](docs/images/inicio.png)

<sub>Imagens do app real, com contas fictícias e uma cena de demonstração.</sub>

## Instalar

Você precisa do Windows 10 ou 11, de 64 bits. O Vortex foi testado no Windows 11.

1. Abra a página de [versões](https://github.com/Cm-Kauan/Void-Player/releases) e, na mais recente, baixe o arquivo `Vortex-Instalador-….exe`. Se a lista estiver vazia, a primeira versão ainda não foi publicada.
2. Abra o arquivo. A instalação não pede administrador nem faz perguntas.
3. Pronto: o Vortex aparece na área de trabalho e no menu Iniciar.

**O Windows mostrou um alerta azul?** O instalador ainda não tem assinatura digital. Clique em **Mais informações** e em **Executar assim mesmo**, mas só se você baixou o arquivo desta página.

**Para remover:** Configurações do Windows > Aplicativos > Vortex > Desinstalar.

## Como usar

1. Crie sua conta e adicione os amigos pelo nome de usuário.
2. Clique em **Criar sala** e convide alguém, ou envie o código da sala.
3. Na sala, ligue o microfone ou clique em **Transmitir tela** e escolha o que mostrar.

Quem assiste pode abrir a transmissão em tela cheia com dois cliques no vídeo.

## Privacidade

- Nada é capturado sem você escolher. Enquanto transmite, um aviso fica visível no app e na barra de tarefas.
- O app não usa a câmera.
- As mensagens são apagadas quando a sala é encerrada.
- Seu e-mail nunca aparece para outras pessoas, e a senha é guardada só como um código irreversível.

## Limitações conhecidas

- A 60 FPS, a transmissão pode ficar abaixo do escolhido. Em um PC de teste, parou em cerca de 37 FPS.
- No Windows 10, quem assiste pode ouvir a própria voz de volta com o som do PC ligado. Se acontecer, desligue o som da transmissão.

Encontrou um problema? [Conte aqui](https://github.com/Cm-Kauan/Void-Player/issues). A página é pública: não inclua senhas, e-mails nem códigos de sala.

## Para desenvolvedores

O Vortex usa Electron, React, Fastify, PostgreSQL e LiveKit.

- [Rodar o projeto](docs/local-development.md), [gerar o instalador](docs/installation.md) e [colocar o servidor no ar](docs/production.md)
- [Arquitetura](ARCHITECTURE.md) e [decisões técnicas](docs/adr/)
- [Variáveis de ambiente](docs/environment.md)
- [Roadmap](ROADMAP.md) e [histórico de mudanças](CHANGELOG.md)

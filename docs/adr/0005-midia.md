# 0005: Mídia com LiveKit

**Estado:** aceita. Os números de GPU dependem do teste em um PC comum.

- **Uma conexão por sala.** Quem entra na sala já se conecta à mídia para ouvir e assistir. Microfone e tela só ligam por ação da pessoa.
- **Token de 2 minutos**, restrito à sala e às fontes microfone, tela e som da tela. Só serve para conectar.
- **Revogação dupla.** Sair ou encerrar remove a pessoa no LiveKit. Se um token antigo for usado depois, o webhook confere no banco e remove de novo.
- **H.264**, porque quase toda placa de vídeo o codifica. O padrão do LiveKit (VP8) costuma ficar no processador.
- **Duas versões do vídeo** (a escolhida e metade dela). O servidor entrega a cada um a que cabe na conexão e na tela, e o que ninguém vê não é codificado.
- **O endereço do LiveKit fica no app** (`VITE_LIVEKIT_URL`), e não na resposta da API, porque a CSP precisa conhecê-lo antes de a página abrir.
- **O aviso de transmissão é ligado pelo processo main** ao entregar a captura. A interface não consegue capturar sem ele.

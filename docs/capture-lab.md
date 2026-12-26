# Teste de captura no Windows

App separado que mede, no seu PC, a captura de jogos, o eco no áudio do sistema e o codificador de vídeo. O resultado define como a Fase 3 será feita.

Nada é gravado nem enviado. O relatório tem dados técnicos do PC e as medições, sem nomes de janelas, do usuário ou do computador.

## Baixar

1. Abra a execução mais recente em **Actions > CI** no GitHub.
2. Em **Artifacts**, baixe `vortex-teste-de-captura` e extraia o arquivo.
3. Abra `Vortex-Teste-de-Captura.exe`. Ele não instala nada.

O executável não é assinado, então o Windows pode exibir um alerta azul: clique em **Mais informações** e em **Executar assim mesmo**. Faça isso só com o arquivo baixado deste repositório.

Para rodar pelo código, sem Docker nem banco:

```bash
pnpm --filter @vortex/capture-lab dev
```

## Testar

1. Abra um jogo em "janela sem bordas" e uma música em outro programa.
2. No app, atualize a lista e escolha o jogo.
3. **Testar vídeo:** volte ao jogo e fique em movimento por cerca de um minuto.
4. **Testar áudio:** deixe a música tocando. Você ouvirá bipes por 9 segundos.
5. Copie o relatório.

Vale repetir com o monitor inteiro e com o jogo em tela cheia exclusiva. Tudo entra no mesmo relatório.

## Ler o resultado

| Resultado                       | Significado                                         |
| ------------------------------- | --------------------------------------------------- |
| Sem eco                         | `restrictOwnAudio` basta neste Windows              |
| Há eco, ou captura muda         | Será preciso o helper nativo                        |
| Placa de vídeo                  | A codificação usa a GPU                             |
| Processador                     | A codificação disputa CPU com o jogo                |
| Captura entregou poucos quadros | O limite está na captura, ou a imagem estava parada |
| Imagem preta                    | O modo de tela do jogo impede a captura             |

A transmissão medida acontece dentro do próprio PC. Ela não representa a latência nem a perda de uma conexão pela internet.

## Resultados

### Ryzen 5 5500, Radeon RX 580 2048SP, Windows 11 (26300), 26/12/2026

Monitor de 1080p a 75 Hz. No lugar do jogo, uma animação WebGL em tela cheia a 75 FPS. Medido com o codificador da placa livre.

| Codec | Codificador          | Resolução | FPS capturados | FPS codificados |
| ----- | -------------------- | --------- | -------------- | --------------- |
| H.264 | Placa de vídeo       | 1920×1080 | 35,5           | 35,5            |
| H.265 | Placa de vídeo       | 1920×1080 | 37,4           | 37,2            |
| AV1   | Processador (libaom) | 1920×1080 | 33,6           | 33,6            |
| VP8   | Processador (libvpx) | 1920×1080 | 37,9           | 37,7            |

- **Áudio:** sem eco (veja o [ADR 0003](adr/0003-audio-do-sistema.md)).
- **1080p60 não foi atingido: o limite está na captura do Electron 45.8.2.** Sem codificar nada, monitor e janela param em 37,8 FPS, metade dos 75 Hz do monitor, pedindo 60, 75 ou 120 FPS. Pedindo 30, chegam 29,5.
- **O que não resolveu:** ligar ou desligar `DirectXCapturer` e ligar `ZeroCopyDesktopCapture` com `WebRtcAllowWgcUsingTexture`.
- **Outro programa não é a causa:** com o AMD Adrenalin usando o codificador, o H.264 deu os mesmos 35 FPS.
- **Hipótese, ainda sem prova:** cada captura espera uma atualização da tela, e o Chromium descansa pelo mesmo tempo antes da próxima.

Antes de medir, feche gravadores (AMD Adrenalin, GeForce Experience, OBS) e outros programas que usem a placa de vídeo.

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

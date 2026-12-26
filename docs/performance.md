# Medições de desempenho

Testes da Fase 4. Todos usam dois apps reais, a API, o PostgreSQL e o LiveKit (veja [desenvolvimento local](local-development.md)).

## Atraso de tela a tela

Teste `a imagem chega com menos de 300 ms de atraso` em `apps/desktop/e2e/media.spec.ts`.

1. O app de Ana abre uma janela que mostra, a cada quadro, a hora atual em faixas pretas e brancas, entre uma faixa vermelha e uma azul.
2. Ana transmite essa janela.
3. A cada quadro que chega ao vídeo de Bia, o teste lê a hora da imagem e compara com a hora atual.

Os dois apps estão no mesmo computador e usam o mesmo relógio, então a diferença é o caminho todo: desenho, captura, codificação, rede, decodificação e exibição. O teste guarda a mediana e o valor abaixo do qual ficam 95% dos quadros, e exige mediana abaixo de 300 ms.

Limites:

- A rede é a da própria máquina. Com o servidor hospedado (Fase 5), falta medir entre dois PCs na mesma região.
- As máquinas da CI não têm placa de vídeo: a codificação é feita pelo processador.

## Queda de rede

`apps/desktop/e2e/reconnect.spec.ts`, só no Linux com sudo (a CI tem). O app de uma pessoa roda num cgroup próprio, e o firewall descarta o que ele troca com a API e o LiveKit, nos dois sentidos, sem afetar o outro app nem o servidor. Cortar só um sentido não serve: o LiveKit trata qualquer mensagem do servidor como sinal de conexão viva. A rede volta alguns segundos depois de o app mostrar "Reconectando voz".

O teste confere, sem ninguém clicar em nada:

- quem transmite continua transmitindo, e a imagem nova chega;
- a voz volta a ser ouvida;
- o chat funciona nos dois sentidos, inclusive a mensagem enviada durante a queda;
- ninguém fica como "Reconectando" na lista da sala.

Uma queda longa ainda não tem teste. Pelo código, se o LiveKit esgotar as tentativas (cerca de 45 s depois de perceber a queda), a transmissão termina com um aviso e o app tenta reconectar a voz até conseguir. Mas o servidor tira da sala quem fica mais de 45 s sem o WebSocket, e os dois prazos se cruzam. O que fazer nesse caso é uma decisão de produto.

## Uso prolongado

`apps/desktop/e2e/soak.spec.ts`. Ana fala e transmite o relógio, e Bia assiste. O teste anota a memória de todos os processos de cada app e mede o atraso no começo e no fim.

- Os primeiros 10 minutos servem para aquecer (um terço do tempo, em testes curtos).
- Falha se a memória de um app crescer mais que 10% (ou 60 MB, o que for maior) depois disso, ou se o atraso no fim passar de 300 ms e de 1,5 vez o do começo.
- O resultado fica em `test-results/**/soak.json`.

Para rodar por 2 horas:

```sh
VORTEX_SOAK_MINUTES=120 pnpm --filter @vortex/desktop test:soak
```

Na CI, o fluxo "Uso prolongado" roda 2 horas em Linux e Windows: aos domingos, quando o teste muda ou por acionamento manual, com a duração escolhida.

# 0003: Áudio do sistema

**Estado:** aceita para o Windows 11. Pendente do teste no Windows 10

O loopback captura tudo o que o PC toca, inclusive a voz dos amigos no Vortex. Sem tratamento, eles ouvem a si mesmos. Fone de ouvido não resolve, porque a captura é digital.

| Opção                                       | Ponto a verificar                                                                                                                                          |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Loopback do Electron com `restrictOwnAudio` | No Electron 45.8.2, a opção troca a captura por `kLoopbackWithoutChrome`. Relatos indicam que funciona no Windows 11 e é ignorado, sem erro, no Windows 10 |
| Helper nativo WASAPI por processo           | A Microsoft documenta o build mínimo 20348; o Windows 10 22H2 é o 19045                                                                                    |

O app [`capture-lab`](../capture-lab.md) mede as duas situações lado a lado. O detector foi validado no Linux, onde a restrição não existe e o eco foi acusado como esperado.

**Implementado na Fase 3:** a primeira opção, com o som do PC desligado por padrão e aviso sobre o eco. O helper nativo só será criado se o teste em Windows mostrar que é preciso.

**Medido no Windows 11 (build 26300), em 26/12/2026:** `restrictOwnAudio` funciona, e o helper não é necessário nessa versão.

| Medição                                                      | Sem a restrição | Com a restrição |
| ------------------------------------------------------------ | --------------- | --------------- |
| `capture-lab`: tom tocado pelo próprio app                   | -26 dB          | -113 dB         |
| `capture-lab`: som de outro programa                         | -52 dB          | -52 dB          |
| Dois apps Vortex: voz que volta, em relação à que foi ouvida | 0 dB            | -42 dB          |

A última linha vem do teste `quem assiste não ouve a própria voz de volta no som do PC`, em `apps/desktop/e2e/media.spec.ts`. A CI do Windows não tem saída de som e pula esse teste: rode-o em um PC ao mudar a versão do Electron.

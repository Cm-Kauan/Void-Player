# 0003: Áudio do sistema

**Estado:** pendente do teste em Windows (Fase 1.5)

O loopback captura tudo o que o PC toca, inclusive a voz dos amigos no Vortex. Sem tratamento, eles ouvem a si mesmos. Fone de ouvido não resolve, porque a captura é digital.

| Opção                                       | Ponto a verificar                                                                                                                                          |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Loopback do Electron com `restrictOwnAudio` | No Electron 45.8.2, a opção troca a captura por `kLoopbackWithoutChrome`. Relatos indicam que funciona no Windows 11 e é ignorado, sem erro, no Windows 10 |
| Helper nativo WASAPI por processo           | A Microsoft documenta o build mínimo 20348; o Windows 10 22H2 é o 19045                                                                                    |

O app [`capture-lab`](../capture-lab.md) mede as duas situações lado a lado. O detector foi validado no Linux, onde a restrição não existe e o eco foi acusado como esperado.

**Implementado na Fase 3:** a primeira opção, com o som do PC desligado por padrão e aviso sobre o eco. O helper nativo só será criado se o teste em Windows mostrar que é preciso.

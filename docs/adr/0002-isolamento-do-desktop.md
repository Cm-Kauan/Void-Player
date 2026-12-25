# 0002: Isolamento do desktop

**Estado:** aceita

O renderer exibirá conteúdo de outras pessoas, como nomes e mensagens. Uma falha ali não pode dar acesso ao computador.

- Renderer em sandbox, sem Node, com uma ponte de funções específicas.
- Protocolo `app://` no lugar de `file://`: dá uma origem estável para CORS e IPC, e permite enviar a CSP.
- Permissões negadas por padrão.

**Consequência:** o preload é empacotado em CommonJS, e toda capacidade nova exige um canal IPC explícito.

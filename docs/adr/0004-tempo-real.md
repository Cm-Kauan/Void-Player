# 0004: Tempo real

**Estado:** aceita

Usamos Socket.IO só para avisos do servidor ao app. As ações passam pela API REST, que já tem autenticação, validação, limites e erros padronizados. Isso evita manter dois caminhos para a mesma ação.

- Eventos de mudança não levam dados, e o app busca o estado atual. Custa uma chamada a mais, mas elimina erros por eventos fora de ordem ou perdidos em quedas.
- O chat envia a mensagem no evento, para aparecer na hora. O histórico cobre o que se perdeu durante uma queda.
- A presença fica na memória do servidor.

**Consequência:** o servidor roda em uma única instância. Para ter várias, será preciso o adaptador Redis do Socket.IO e mover a presença e os prazos de saída para um armazenamento compartilhado.

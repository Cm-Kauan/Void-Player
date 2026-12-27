# 0006: Produção em um único servidor

**Estado:** aceita. Falta confirmar em um VPS real.

- **Um servidor com Docker Compose.** A API já depende de rodar em uma única instância ([ADR 0004](0004-tempo-real.md)), e um VPS atende a grupos pequenos.
- **Caddy para o HTTPS.** Obtém e renova os certificados sozinho.
- **LiveKit na rede do servidor**, sem a tradução de portas do Docker.
- **TURN embutido no LiveKit, em 443/UDP.** Por isso o HTTP/3 do Caddy fica desligado. Quem não consegue usar 7882/UDP tenta também 7881/TCP.
- **A API confia no IP informado só por endereços internos** (`TRUSTED_PROXIES`). Sem isso, todas as pessoas teriam o IP do Caddy e dividiriam o limite de tentativas de login.
- **Backup diário no próprio servidor**, por 14 dias. A cópia para fora ainda é manual.

**Limite conhecido:** redes que só permitem 443/TCP não recebem mídia. Resolver isso exige TURN com TLS na mesma porta do HTTPS, o que pede um Caddy compilado com o módulo `layer4`. Só vale o custo se alguém precisar.

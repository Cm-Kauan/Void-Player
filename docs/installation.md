# Instalação

Ainda não há versão para baixar: falta o servidor hospedado ([guia de produção](production.md)). Por enquanto, o Vortex roda a partir do código, e o instalador pode ser gerado para testes.

## Gerar o instalador

O endereço do servidor é gravado no app durante o build. Defina `VITE_API_URL` e `VITE_LIVEKIT_URL` em `apps/desktop/.env` antes ([variáveis](environment.md)). Sem isso, o app instalado só funciona no PC que roda a API.

No Windows:

```bash
pnpm package:desktop
```

O resultado é `apps/desktop/release/Vortex-Instalador-<versão>.exe`, com cerca de 115 MB. Ele instala só para o usuário atual, sem pedir administrador, e cria atalhos na área de trabalho e no menu Iniciar.

- **Sem assinatura:** o Windows pode exibir um alerta. Clique em **Mais informações** e em **Executar assim mesmo**, só com um arquivo que você gerou ou recebeu de quem confia.
- **Remover:** em Configurações > Aplicativos. Os dados do app, como a sessão, ficam em `%APPDATA%\Vortex`.
- **Ícone:** `apps/desktop/build/icon.png` é o `icon.svg` da mesma pasta em 512×512.

Para testar o pacote: `pnpm --filter @vortex/desktop test:package`. A parte que instala e desinstala só roda na CI.

## Requisitos para rodar pelo código

| Programa       | Versão                |
| -------------- | --------------------- |
| Windows        | 10 ou 11, 64 bits     |
| Node.js        | 22.12 ou superior     |
| pnpm           | 10                    |
| Docker Desktop | Com Compose           |
| Git            | Qualquer versão atual |

Instale a versão certa do pnpm:

```bash
npm install -g pnpm@10.28.0
```

Siga para a [execução local](local-development.md).

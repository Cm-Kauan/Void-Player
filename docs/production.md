# Colocar o Vortex no ar

Tudo roda em um único servidor (VPS) com Ubuntu 24.04: API, banco de dados, vídeo e voz (LiveKit), HTTPS e backup. Reserve cerca de 1 hora.

> Falta confirmar este roteiro em um VPS real, com domínio e pessoas em redes diferentes.

## Antes de começar

- Um VPS com pelo menos 2 vCPU e 4 GB de memória, com Ubuntu 24.04 e sem painel.
- Um domínio seu. Nos exemplos, troque `meudominio.com.br` pelo seu e `IP_DO_SERVIDOR` pelo IP do VPS.

Nunca envie a ninguém a senha do servidor nem o arquivo `infra/production/.env`.

## 1. Apontar o domínio

No painel onde o domínio foi registrado, crie dois registros DNS:

| Tipo | Nome      | Valor            |
| ---- | --------- | ---------------- |
| A    | `api`     | `IP_DO_SERVIDOR` |
| A    | `livekit` | `IP_DO_SERVIDOR` |

Se usar a Cloudflare, deixe os dois como **DNS only** (nuvem cinza). Não crie registros AAAA.

Confira no PowerShell do seu PC. Os dois precisam mostrar o IP do servidor, o que pode levar de minutos a algumas horas:

```powershell
nslookup api.meudominio.com.br
```

```powershell
nslookup livekit.meudominio.com.br
```

## 2. Preparar o servidor

Entre no servidor pelo PowerShell do seu PC:

```powershell
ssh root@IP_DO_SERVIDOR
```

Daqui até o passo 4, os comandos são no servidor. Atualize o sistema e instale o Docker:

```bash
apt update && apt upgrade -y && apt install -y git curl ufw
```

```bash
curl -fsSL https://get.docker.com | sh
```

Libere só as portas necessárias. A primeira linha mantém o seu acesso, então não a pule:

```bash
ufw allow 22/tcp
ufw allow 80/tcp
ufw allow 443/tcp
ufw allow 443/udp
ufw allow 7881/tcp
ufw allow 7882/udp
ufw --force enable
```

| Porta             | Uso                                           |
| ----------------- | --------------------------------------------- |
| 22/TCP            | Seu acesso ao servidor                        |
| 80/TCP            | Emissão do certificado e desvio para HTTPS    |
| 443/TCP           | API e entrada nas salas                       |
| 7882/UDP          | Vídeo e voz, o caminho normal                 |
| 7881/TCP, 443/UDP | Vídeo e voz em redes que bloqueiam o anterior |

Se o painel da hospedagem tiver um firewall próprio, libere nele as mesmas portas.

Aumente a memória de rede, para o vídeo não perder pacotes:

```bash
printf 'net.core.rmem_max=5000000\nnet.core.wmem_max=5000000\n' > /etc/sysctl.d/90-vortex.conf && sysctl --system
```

## 3. Ligar o Vortex

```bash
git clone https://github.com/Cm-Kauan/Void-Player.git /opt/vortex && cd /opt/vortex/infra/production
```

Gere os segredos, com o seu domínio:

```bash
sh setup.sh meudominio.com.br
```

Ligue tudo. A primeira vez leva alguns minutos:

```bash
docker compose up -d --build
```

## 4. Conferir

```bash
docker compose ps
```

`postgres`, `api`, `livekit`, `caddy` e `backup` devem aparecer como `Up`. O `migrate` termina sozinho e não aparece.

No navegador do seu PC:

- `https://api.meudominio.com.br/health/ready` deve mostrar `"status":"ready"`.
- `https://livekit.meudominio.com.br` deve mostrar `OK`.

## 5. Gerar o instalador definitivo

No seu PC, crie o arquivo `apps/desktop/.env`:

```ini
VITE_API_URL=https://api.meudominio.com.br
VITE_LIVEKIT_URL=wss://livekit.meudominio.com.br
```

```bash
pnpm package:desktop
```

Instale o resultado, `apps/desktop/release/Vortex-Instalador-<versão>.exe`, em dois PCs de redes diferentes. Teste voz e transmissão antes de publicar em **Releases** no GitHub.

## Manutenção

Execute no servidor, dentro de `/opt/vortex/infra/production`.

**Atualizar.** Quem estiver em uma sala perde a conexão por instantes:

```bash
git pull && docker compose up -d --build
```

**Ver os registros** da API (troque por `livekit` ou `caddy` se precisar):

```bash
docker compose logs --tail 100 api
```

### Backup

O banco é copiado todo dia para `infra/production/backups`, e as cópias ficam por 14 dias. Elas contêm os dados das contas: guarde-as em local seguro.

**Essas cópias ficam no mesmo servidor.** Se ele for perdido, elas vão junto. Baixe uma por semana para o seu PC, pelo PowerShell:

```powershell
scp "root@IP_DO_SERVIDOR:/opt/vortex/infra/production/backups/*.dump" .
```

Copiar agora:

```bash
docker compose exec backup sh /backup.sh once
```

Restaurar uma cópia. **Isto substitui todos os dados atuais:**

```bash
docker compose stop api
docker compose exec backup sh /backup.sh restore NOME_DO_ARQUIVO.dump
docker compose start api
```

## Problemas comuns

- **O navegador diz que o site não é seguro ou não abre:** o DNS ainda não aponta para o servidor, ou a porta 80 está fechada. Veja `docker compose logs caddy`.
- **Entra na sala, mas a voz não conecta:** confira as portas 7882/UDP e 7881/TCP, também no firewall da hospedagem.
- **A API reinicia sem parar:** `docker compose logs api` mostra qual variável está errada, sem revelar o valor.
- **Não funciona em uma rede de empresa ou escola:** redes que só liberam a porta 443/TCP ainda não são atendidas ([ADR 0006](adr/0006-producao.md)).

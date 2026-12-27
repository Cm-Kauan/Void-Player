#!/bin/sh
# Cria o .env de produção com segredos aleatórios. Uso: sh setup.sh meudominio.com.br
set -eu
cd "$(dirname "$0")"
domain="${1:-}"
if ! printf '%s' "$domain" | grep -Eq '^[a-z0-9-]+(\.[a-z0-9-]+)+$'; then
  echo 'Informe só o domínio, em minúsculas. Exemplo: sh setup.sh meudominio.com.br' >&2
  exit 1
fi
if [ -e .env ]; then
  echo 'O .env já existe e não foi alterado. Trocar a senha do banco impediria a API de abrir.' >&2
  exit 1
fi
umask 077
mkdir -p backups
cat > .env <<ENV
DOMAIN=$domain
POSTGRES_PASSWORD=$(openssl rand -hex 32)
JWT_SECRET=$(openssl rand -hex 48)
LIVEKIT_API_KEY=vortex$(openssl rand -hex 6)
LIVEKIT_API_SECRET=$(openssl rand -hex 32)
ENV
echo "Pronto. Os segredos estão em $(pwd)/.env: não envie esse arquivo a ninguém."

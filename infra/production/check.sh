#!/bin/sh
# Sobe a produção inteira em uma máquina de teste e confere o que importa. Usado pela CI.
# NÃO rode no servidor de verdade: cria e apaga contas.
set -eu
cd "$(dirname "$0")"
[ "${CI:-}" = true ] || { echo 'Este teste só roda na CI.' >&2; exit 1; }

# O Caddy usa um certificado próprio em *.localhost, daí o --insecure.
domain=vortex.localhost
api="https://api.$domain"
request() { curl --silent --insecure --max-time 10 --resolve "*:443:127.0.0.1" "$@"; }
status() { request --output /dev/null --write-out '%{http_code}' "$@"; }
json() { status --header 'content-type: application/json' "$@"; }
expect() {
  [ "$2" = "$3" ] || { echo "FALHOU: $1 (esperado $2, veio $3)" >&2; exit 1; }
  echo "ok: $1"
}

sh setup.sh "$domain"
expect 'segredos só para o dono' 600 "$(stat -c %a .env)"
docker compose up --detach --build --quiet-pull

tries=0
until [ "$(status "$api/health/ready")" = 200 ] && [ "$(status "https://livekit.$domain")" = 200 ]; do
  tries=$((tries + 1))
  [ "$tries" -lt 60 ] || { echo 'A produção não respondeu.' >&2; exit 1; }
  sleep 2
done
echo 'ok: API e LiveKit respondem por HTTPS'

expect 'aviso do LiveKit fechado para fora' 404 "$(status --request POST "$api/livekit/webhook")"
expect 'HTTP vira HTTPS' 308 "$(curl --silent --output /dev/null --write-out '%{http_code}' --resolve "*:80:127.0.0.1" "http://api.$domain/health")"
if docker compose port postgres 5432 2>/dev/null | grep -q ':[1-9]'; then
  echo 'FALHOU: o banco está exposto' >&2
  exit 1
fi
echo 'ok: o banco não tem porta aberta'
ss --listening --udp --numeric | grep -q ':443 ' || { echo 'FALHOU: TURN fora do ar' >&2; exit 1; }
echo 'ok: TURN na porta 443/UDP'

account='{"email":"ana@example.com","username":"ana","displayName":"Ana","password":"uma-senha-bem-longa"}'
login='{"email":"ana@example.com","password":"uma-senha-bem-longa"}'
expect 'cria conta' 201 "$(json --data "$account" "$api/auth/register")"

docker compose exec -T backup sh /backup.sh once
sql() { docker compose exec -T postgres psql --username vortex --quiet --command "$1"; }
sql 'TRUNCATE users CASCADE'
expect 'conta apagada não entra' 401 "$(json --data "$login" "$api/auth/login")"
file="$(docker compose exec -T backup sh -c 'ls /backups | grep dump$ | tail -1')"
docker compose exec -T backup sh /backup.sh restore "$file"
expect 'conta volta com o backup' 200 "$(json --data "$login" "$api/auth/login")"

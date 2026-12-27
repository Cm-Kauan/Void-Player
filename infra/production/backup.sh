#!/bin/sh
# Cópias do banco em /backups. Uso: backup.sh daily | once | restore <arquivo>
set -eu
umask 077
KEEP_DAYS=14

once() {
  file="/backups/vortex-$(date -u +%Y%m%d-%H%M%S).dump"
  # Só ganha o nome final depois de completo.
  pg_dump --format=custom --file="$file.partial" || return 1
  mv "$file.partial" "$file" || return 1
  echo "Backup criado: $file"
  find /backups -name 'vortex-*.dump*' -mtime "+$KEEP_DAYS" -delete
}

case "${1:-}" in
  daily)
    while true; do
      # Se falhar, tenta de novo em 10 minutos.
      if once; then sleep 86400; else echo 'O backup falhou.' >&2; sleep 600; fi
    done
    ;;
  once) once ;;
  restore)
    pg_restore --clean --if-exists --no-owner --single-transaction --dbname="$PGDATABASE" \
      "/backups/$(basename "$2")"
    echo 'Banco restaurado.'
    ;;
  *)
    echo 'Uso: backup.sh daily | once | restore <arquivo>' >&2
    exit 1
    ;;
esac

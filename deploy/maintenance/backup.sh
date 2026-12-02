#!/usr/bin/env bash
# Respaldo de PostgreSQL y del volumen de archivos. No borra el origen.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib/common.sh
source "$SCRIPT_DIR/lib/common.sh"
refuse_dangerous_invocation " $*"

BACKUP_DIR="${BACKUP_DIR:-/root/apps/appcamacon/backups}"
for arg in "$@"; do
  case "$arg" in
    --dir)
      die "Use BACKUP_DIR=/ruta $0"
      ;;
    -h|--help)
      echo "Uso: BACKUP_DIR=/ruta $0"
      echo "Crea un dump de appdb y un tar del volumen appcamacon_uploads_data."
      exit 0
      ;;
    *) die "Argumento no reconocido: $arg" ;;
  esac
done

require_cmd docker
require_cmd date
require_containers
require_uploads_volume

[ -d "$BACKUP_DIR" ] || mkdir -p "$BACKUP_DIR"
[ -w "$BACKUP_DIR" ] || die "No se puede escribir en $BACKUP_DIR."

stamp="$(date +%Y%m%d-%H%M%S)"
dump="$BACKUP_DIR/appdb-$stamp.dump"
archive="$BACKUP_DIR/uploads-$stamp.tar"
marker="$BACKUP_DIR/BACKUP_OK_$stamp"
pg_user="$(inspect_env postgres_db POSTGRES_USER)"
pg_db="$(inspect_env postgres_db POSTGRES_DB)"
pg_image="$(docker inspect postgres_db --format '{{.Config.Image}}')"
[ -n "$pg_user" ] || die "postgres_db no tiene POSTGRES_USER."
[ -n "$pg_db" ] || die "postgres_db no tiene POSTGRES_DB."

if [ -e "$dump" ] || [ -e "$archive" ]; then
  die "Ya existe un respaldo con la marca $stamp."
fi

info "Dump de $pg_db hacia $dump"
docker exec postgres_db pg_dump -U "$pg_user" -d "$pg_db" -Fc --no-owner --no-acl > "$dump"
[ -s "$dump" ] || die "El dump quedó vacío. No se tocó la base."

info "Copia del volumen de archivos hacia $archive"
docker run --rm --entrypoint tar \
  -v appcamacon_uploads_data:/data:ro \
  -v "$BACKUP_DIR":/backup \
  "$pg_image" \
  -C /data -cf "/backup/$(basename "$archive")" .
[ -s "$archive" ] || die "El archivo tar quedó vacío. El volumen de origen no se modificó."

file_count="$(docker run --rm --entrypoint tar -v "$BACKUP_DIR":/backup:ro "$pg_image" -tf "/backup/$(basename "$archive")" | wc -l)"
{
  echo "stamp=$stamp"
  echo "dump=$dump"
  echo "dump_bytes=$(wc -c < "$dump")"
  echo "archive=$archive"
  echo "archive_bytes=$(wc -c < "$archive")"
  echo "archive_entries=$file_count"
  echo "uploads_volume=appcamacon_uploads_data"
  echo "database=$pg_db"
} > "$marker"

info "Respaldo listo: $marker"
info "Entradas en el tar: $file_count"
info "No se eliminó ningún dato de origen."

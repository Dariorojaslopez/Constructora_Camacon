#!/usr/bin/env bash
# Vuelve a la imagen anterior del aplicativo. No toca PostgreSQL ni los volúmenes.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib/common.sh
source "$SCRIPT_DIR/lib/common.sh"
refuse_dangerous_invocation " $*"

ENV_FILE=""
while [ "$#" -gt 0 ]; do
  case "$1" in
    --env-file)
      ENV_FILE="${2:-}"
      shift 2
      ;;
    -h|--help)
      echo "Uso: $0 --env-file /ruta/production.env"
      exit 0
      ;;
    *) die "Argumento no reconocido: $1" ;;
  esac
done

[ -n "$ENV_FILE" ] && [ -f "$ENV_FILE" ] || die "Falta --env-file con la configuración vigente."
require_cmd docker
require_containers
require_uploads_volume

STATE_DIR="${STATE_DIR:-/root/apps/appcamacon/maintenance-state}"
[ -f "$STATE_DIR/previous-image-id" ] || die "No hay $STATE_DIR/previous-image-id. No hay imagen a la cual volver."
previous="$(tr -d '[:space:]' < "$STATE_DIR/previous-image-id")"
[ -n "$previous" ] || die "El identificador de la imagen anterior está vacío."
docker image inspect "$previous" >/dev/null 2>&1 || die "La imagen anterior ya no existe en el host. No se intenta reconstruir la base."

ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
current="$(docker inspect next_monolith --format '{{.Image}}')"
printf '%s\n' "$current" > "$STATE_DIR/rolled-back-from"
info "Restaurando la imagen anterior del aplicativo."
APP_IMAGE="$previous" docker compose \
  --env-file "$ENV_FILE" \
  -f "$ROOT/deploy/maintenance/docker-compose.yml" \
  --profile app \
  up -d --no-deps --no-build --force-recreate app

sleep 5
status="$(docker inspect next_monolith --format '{{.State.Status}}')"
info "Estado de next_monolith: $status"
if [ "$status" != "running" ]; then
  docker logs --tail 40 next_monolith 2>&1 | redact_stream || true
  exit 1
fi
info "Rollback del aplicativo completado. Los volúmenes quedan como estaban."

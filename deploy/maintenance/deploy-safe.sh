#!/usr/bin/env bash
# Construye y recrea solo el contenedor aplicativo, después de un respaldo fresco.
# No recrea PostgreSQL, no migra y no borra volúmenes.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib/common.sh
source "$SCRIPT_DIR/lib/common.sh"
refuse_dangerous_invocation " $*"

ENV_FILE=""
BACKUP_MARKER=""
ALLOW_OLD=0
while [ "$#" -gt 0 ]; do
  case "$1" in
    --env-file)
      ENV_FILE="${2:-}"
      shift 2
      ;;
    --backup-marker)
      BACKUP_MARKER="${2:-}"
      shift 2
      ;;
    --allow-old-backup) ALLOW_OLD=1; shift ;;
    -h|--help)
      echo "Uso: $0 --env-file /ruta/production.env --backup-marker /ruta/BACKUP_OK_stamp"
      exit 0
      ;;
    *) die "Argumento no reconocido: $1" ;;
  esac
done

[ -n "$ENV_FILE" ] || die "Falta --env-file."
[ -f "$ENV_FILE" ] || die "No existe el archivo de entorno."
[ -n "$BACKUP_MARKER" ] || die "Falta --backup-marker generado por backup.sh."
[ -f "$BACKUP_MARKER" ] || die "No existe el marcador de respaldo."

require_cmd docker
require_containers
require_uploads_volume

if [ "$ALLOW_OLD" -ne 1 ]; then
  now="$(date +%s)"
  modified="$(date -d "@$(stat -c %Y "$BACKUP_MARKER")" +%s)"
  age=$((now - modified))
  [ "$age" -le 86400 ] || die "El respaldo tiene más de 24 horas. Repetir backup.sh o pasar --allow-old-backup."
fi

read_env() {
  local key="$1"
  awk -F= -v key="$key" '
    $0 ~ "^[[:space:]]*"key"=" {
      value=substr($0, index($0, "=")+1)
      gsub(/^["'\'']|["'\'']$/, "", value)
      print value
      exit
    }
  ' "$ENV_FILE"
}

running_pg_image="$(docker inspect postgres_db --format '{{.Config.Image}}')"
running_pg_volume="$(docker inspect postgres_db --format '{{range .Mounts}}{{if eq .Destination "/var/lib/postgresql/data"}}{{.Name}}{{end}}{{end}}')"
env_pg_image="$(read_env POSTGRES_IMAGE)"
env_pg_volume="$(read_env POSTGRES_VOLUME_NAME)"
env_network="$(read_env DOCKER_NETWORK_NAME)"

[ -n "$env_pg_image" ] || die "POSTGRES_IMAGE está vacío."
[ "$env_pg_image" = "$running_pg_image" ] || die "POSTGRES_IMAGE no coincide con la imagen que ya ejecuta postgres_db. No se cambia la base."
[ -n "$running_pg_volume" ] || die "No se identificó el volumen de datos de PostgreSQL."
[ "$env_pg_volume" = "$running_pg_volume" ] || die "POSTGRES_VOLUME_NAME no coincide con el volumen montado. No se crea otro."
[ -n "$env_network" ] || die "DOCKER_NETWORK_NAME está vacío."
docker network inspect "$env_network" >/dev/null 2>&1 || die "La red $env_network no existe."

ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
STATE_DIR="${STATE_DIR:-/root/apps/appcamacon/maintenance-state}"
mkdir -p "$STATE_DIR"
previous="$(docker inspect next_monolith --format '{{.Image}}')"
printf '%s\n' "$previous" > "$STATE_DIR/previous-image-id"
info "Imagen actual guardada en $STATE_DIR/previous-image-id"

built="$(read_env APP_IMAGE)"
[ -n "$built" ] || built="appcamacon:current"
tag="appcamacon:$(date +%Y%m%d-%H%M%S)"
info "Construyendo $built y etiquetando $tag"
docker compose \
  --env-file "$ENV_FILE" \
  -f "$ROOT/deploy/maintenance/docker-compose.yml" \
  --profile app \
  build app
docker image inspect "$built" >/dev/null 2>&1 || die "La construcción no produjo la imagen $built."
docker tag "$built" "$tag"

info "Recreando solo next_monolith"
APP_IMAGE="$tag" docker compose \
  --env-file "$ENV_FILE" \
  -f "$ROOT/deploy/maintenance/docker-compose.yml" \
  --profile app \
  up -d --no-deps --no-build --force-recreate app

printf '%s\n' "$tag" > "$STATE_DIR/current-image-tag"
info "Esperando el healthcheck."
ok=0
for _ in $(seq 1 24); do
  health="$(docker inspect next_monolith --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}' 2>/dev/null || true)"
  state="$(docker inspect next_monolith --format '{{.State.Status}}' 2>/dev/null || true)"
  if [ "$health" = "healthy" ]; then
    ok=1
    break
  fi
  if [ "$health" = "unhealthy" ] || [ "$state" = "exited" ] || [ "$state" = "dead" ]; then
    break
  fi
  sleep 5
done

if [ "$ok" -ne 1 ]; then
  warn "El contenedor nuevo no quedó saludable. La imagen anterior sigue registrada."
  warn "Volver atrás con: $SCRIPT_DIR/rollback.sh"
  docker logs --tail 40 next_monolith 2>&1 | redact_stream || true
  exit 1
fi

info "Despliegue del aplicativo terminado con $tag. PostgreSQL y los volúmenes no se recrearon."

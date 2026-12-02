#!/usr/bin/env bash
# Limpieza conservadora de imágenes. Nunca borra volúmenes ni contenedores en ejecución.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib/common.sh
source "$SCRIPT_DIR/lib/common.sh"
refuse_dangerous_invocation " $*"

PRUNE_UNUSED=0
for arg in "$@"; do
  case "$arg" in
    --unused-images) PRUNE_UNUSED=1 ;;
    -h|--help)
      echo "Uso: $0 [--unused-images]"
      echo "Por defecto solo borra imágenes colgantes. --unused-images exige CONFIRM_PRUNE_IMAGES=yes."
      exit 0
      ;;
    *) die "Argumento no reconocido: $arg" ;;
  esac
done

require_cmd docker
info "== Uso de Docker =="
docker system df
info "== Contenedores =="
docker ps -a --format 'table {{.Names}}\t{{.Status}}\t{{.Size}}'

for name in next_monolith postgres_db; do
  if container_exists "$name"; then
    log_path="$(docker inspect "$name" --format '{{.LogPath}}' || true)"
    if [ -n "$log_path" ] && [ -f "$log_path" ]; then
      info "Log de $name: $(du -h "$log_path" | awk '{print $1}')"
    fi
  fi
done

info "Eliminando solo imágenes colgantes, sin etiqueta y no usadas."
docker image prune -f

if [ "$PRUNE_UNUSED" -eq 1 ]; then
  [ "${CONFIRM_PRUNE_IMAGES:-}" = "yes" ] || die "Para borrar imágenes sin uso hace falta CONFIRM_PRUNE_IMAGES=yes."
  warn "Se borrarán imágenes no usadas por un contenedor y con más de 7 días. No se borran volúmenes."
  docker image prune -a -f --filter "until=168h"
fi

info "Mantenimiento terminado. No se ejecutó volume prune ni se detuvo PostgreSQL."

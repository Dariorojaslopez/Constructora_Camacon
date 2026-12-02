#!/usr/bin/env bash
# Comprueba la autenticación y, solo si ya es válida, puede reiniciar el aplicativo.
# No cambia claves, no borra volúmenes y no ejecuta migraciones.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib/common.sh
source "$SCRIPT_DIR/lib/common.sh"
refuse_dangerous_invocation " $*"

RESTART=0
for arg in "$@"; do
  case "$arg" in
    --restart-if-auth-ok) RESTART=1 ;;
    -h|--help)
      echo "Uso: $0 [--restart-if-auth-ok]"
      echo "Sin la bandera solo prueba la conexión. Con la bandera reinicia next_monolith si la prueba pasa."
      exit 0
      ;;
    *) die "Argumento no reconocido: $arg" ;;
  esac
done

require_cmd docker
require_containers
require_uploads_volume

info "Diagnóstico previo."
"$SCRIPT_DIR/diagnose-production.sh"

info "Prueba de autenticación con la URL ya configurada en next_monolith."
if ! test_database_auth; then
  warn "La base rechazó la credencial. No se reinició el aplicativo ni se alteró PostgreSQL."
  cat <<'EOF'
Para corregirlo, elegir una sola vía y ejecutarla a mano:

1. Conservar la clave del volumen y corregir DATABASE_URL del contenedor next_monolith
   para que use esa misma clave, con los caracteres reservados codificados.
2. O, desde el socket local de postgres_db, ejecutar:
   ALTER USER admin WITH PASSWORD 'clave-del-gestor-de-secretos';
   El socket local de la imagen oficial no pide la clave anterior.
   Después volver a correr este script.

No borrar el volumen de datos ni el volumen appcamacon_uploads_data.
No ejecutar prisma db push, prisma migrate reset ni el seed.
EOF
  exit 2
fi

if [ "$RESTART" -ne 1 ]; then
  info "La autenticación es válida. No se reinició nada. Repetir con --restart-if-auth-ok si el proceso sigue caído."
  exit 0
fi

info "Reiniciando solo next_monolith."
docker restart next_monolith >/dev/null
sleep 5
status="$(docker inspect next_monolith --format '{{.State.Status}}')"
info "Estado tras el reinicio: $status"
if [ "$status" != "running" ]; then
  warn "El contenedor no quedó en ejecución. Revisar logs redactados:"
  docker logs --tail 40 next_monolith 2>&1 | redact_stream || true
  exit 1
fi
info "Reinicio completado. Los volúmenes no se modificaron."

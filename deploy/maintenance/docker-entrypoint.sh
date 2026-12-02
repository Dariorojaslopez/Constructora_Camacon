#!/bin/sh
# Arranque sin migraciones ni seeds. No imprime secretos.
set -eu

if [ "${RUN_MIGRATIONS:-false}" = "true" ]; then
  echo "RUN_MIGRATIONS se ignora. Este arranque no ejecuta prisma migrate ni db push." >&2
fi

if [ "${RUN_SEED:-false}" = "true" ]; then
  echo "RUN_SEED se ignora. El seed reescribiría la contraseña del administrador." >&2
fi

if [ -z "${DATABASE_URL:-}" ]; then
  echo "DATABASE_URL no está definida. El contenedor no arranca." >&2
  exit 1
fi

uploads="${UPLOADS_DIR:-/app/public/uploads}"
if [ ! -d "$uploads" ]; then
  echo "No existe el directorio de archivos: $uploads" >&2
elif [ ! -w "$uploads" ]; then
  echo "El directorio de archivos no es escribible. Los archivos existentes se conservan; las cargas nuevas fallarán hasta corregir permisos." >&2
fi

exec "$@"

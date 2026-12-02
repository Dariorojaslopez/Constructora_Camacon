#!/usr/bin/env bash
# Diagnóstico de solo lectura. No reinicia contenedores, no cambia claves y no borra volúmenes.
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=lib/common.sh
source "$SCRIPT_DIR/lib/common.sh"
refuse_dangerous_invocation " $*"

TEST_AUTH=0
for arg in "$@"; do
  case "$arg" in
    --test-auth) TEST_AUTH=1 ;;
    -h|--help)
      echo "Uso: $0 [--test-auth]"
      echo "Lee el estado de next_monolith y postgres_db sin modificarlos."
      exit 0
      ;;
    *) die "Argumento no reconocido: $arg" ;;
  esac
done

require_cmd docker
require_cmd awk
require_containers
require_uploads_volume

info "== Disco =="
df -hP / /var /var/lib/docker 2>/dev/null || df -hP /
info "== Docker =="
docker system df

info "== Contenedores =="
docker ps -a --filter name=next_monolith --filter name=postgres_db \
  --format 'table {{.Names}}\t{{.Status}}\t{{.Image}}'
info "Reinicios de next_monolith: $(docker inspect next_monolith --format '{{.RestartCount}} estado={{.State.Status}}')"
info "Estado de postgres_db: $(docker inspect postgres_db --format '{{.State.Status}}')"

info "== Puertos publicados =="
info "next_monolith: $(docker inspect next_monolith --format '{{json .HostConfig.PortBindings}}')"
info "postgres_db: $(docker inspect postgres_db --format '{{json .NetworkSettings.Ports}}')"
if docker inspect postgres_db --format '{{json .HostConfig.PortBindings}}' | grep -q '5432'; then
  warn "PostgreSQL publica el puerto 5432 en el host. No debe quedar expuesto a Internet."
else
  info "PostgreSQL no muestra una publicación de 5432 en PortBindings."
fi

info "== Montajes =="
docker inspect postgres_db --format '{{range .Mounts}}{{.Type}} {{.Name}} {{.Source}} -> {{.Destination}}{{println}}{{end}}'
docker inspect next_monolith --format '{{range .Mounts}}{{.Type}} {{.Name}} {{.Source}} -> {{.Destination}}{{println}}{{end}}'
if ! docker inspect next_monolith --format '{{range .Mounts}}{{.Name}} {{.Destination}}{{println}}{{end}}' | grep -q 'appcamacon_uploads_data'; then
  warn "next_monolith no muestra el volumen appcamacon_uploads_data. Confirmar el destino antes de recrear el contenedor."
fi

info "== Red =="
info "Red de postgres_db: $(postgres_network)"
docker inspect next_monolith --format '{{range $name, $net := .NetworkSettings.Networks}}{{println $name}}{{end}}'

info "== Credenciales (sin valores secretos) =="
db_url="$(inspect_env next_monolith DATABASE_URL || true)"
pg_user="$(inspect_env postgres_db POSTGRES_USER || true)"
pg_db="$(inspect_env postgres_db POSTGRES_DB || true)"
pg_pass="$(inspect_env postgres_db POSTGRES_PASSWORD || true)"
[ -n "$db_url" ] || die "next_monolith no tiene DATABASE_URL en su configuración."
[ -n "$pg_user" ] || warn "postgres_db no tiene POSTGRES_USER. El volumen pudo haberse inicializado con otro usuario."

secret_file="$(mktemp)"
cleanup() { rm -f "$secret_file"; }
trap cleanup EXIT
write_secret_env "$secret_file" \
  DATABASE_URL "$db_url" \
  POSTGRES_USER "$pg_user" \
  POSTGRES_PASSWORD "$pg_pass" \
  POSTGRES_DB "$pg_db"

info "POSTGRES_USER del contenedor de base: $pg_user"
info "POSTGRES_DB del contenedor de base: $pg_db"
image="$(app_image)"
file_url="$(docker run --rm --entrypoint sh "$image" -c 'if [ -f /app/.env ]; then awk -F= "\$1==\"DATABASE_URL\"{print substr(\$0, index(\$0,\"=\")+1); exit}" /app/.env; fi' || true)"
if [ -n "$file_url" ]; then
  warn "La imagen contiene /app/.env. Eso puede contradecir las variables del contenedor."
  {
    printf 'FILE_DATABASE_URL="%s"\n' "$(printf '%s' "$file_url" | sed 's/"/\\"/g')"
  } >> "$secret_file"
else
  info "La imagen en uso no tiene /app/.env o no se pudo leer."
fi

meta="$(run_url_meta "$secret_file")"
printf '%s' "$meta" | docker run --rm -i --entrypoint node "$image" -e '
let raw="";
process.stdin.on("data", (chunk) => { raw += chunk; });
process.stdin.on("end", () => {
  const report = JSON.parse(raw);
  const url = report.databaseUrl || {};
  const file = report.fileDatabaseUrl || {};
  const cmp = report.comparison || {};
  const line = (key, value) => console.log(key + "=" + value);
  line("url_present", Boolean(url.present));
  line("url_parse_ok", Boolean(url.parseOk));
  line("url_user", url.user || "");
  line("url_host", url.host || "");
  line("url_port", url.port || "");
  line("url_database", url.database || "");
  line("url_password_length", url.passwordLength == null ? "" : url.passwordLength);
  line("url_password_empty", Boolean(url.passwordEmpty));
  line("url_needs_encoding", Boolean(url.needsEncoding));
  line("url_at_count", url.atCount == null ? "" : url.atCount);
  line("url_has_hash", Boolean(url.hasHash));
  line("url_quote_wrapped", Boolean(url.quoteWrapped));
  line("url_edge_whitespace", Boolean(url.hasEdgeWhitespace));
  line("url_bad_percent", Boolean(url.badPercentEncoding));
  line("user_matches", Boolean(cmp.userMatches));
  line("database_matches", Boolean(cmp.databaseMatches));
  line("password_matches", Boolean(cmp.passwordMatches));
  line("postgres_password_length", cmp.postgresPasswordLength == null ? "" : cmp.postgresPasswordLength);
  if (report.fileDiffersFromProcessEnv) {
    line("dotenv_user_differs", report.fileDiffersFromProcessEnv.user);
    line("dotenv_host_differs", report.fileDiffersFromProcessEnv.host);
    line("dotenv_database_differs", report.fileDiffersFromProcessEnv.database);
    line("dotenv_password_differs", report.fileDiffersFromProcessEnv.password);
  }
  if (file.present) {
    line("dotenv_user", file.user || "");
    line("dotenv_host", file.host || "");
    line("dotenv_database", file.database || "");
  }
});
' 

info "== Roles de PostgreSQL =="
if [ -n "$pg_user" ] && [ -n "$pg_db" ]; then
  if ! docker exec postgres_db psql -U "$pg_user" -d "$pg_db" -tAc \
    "SELECT rolname FROM pg_roles WHERE rolcanlogin ORDER BY 1"; then
    warn "No se pudo listar roles con el usuario configurado. El acceso local del contenedor debería ser trust."
  fi
else
  warn "Sin POSTGRES_USER o POSTGRES_DB no se consultan los roles."
fi

info "== Últimas líneas del aplicativo (secretos ocultos) =="
docker logs --tail 80 next_monolith 2>&1 | redact_stream || true

info "== Lectura =="
info "P1000 con el servidor en 'postgres' significa que la red resuelve el host y PostgreSQL rechazó la credencial."
info "Si password_matches=false, la clave de DATABASE_URL no es la que quedó en el volumen al inicializarlo."
info "Cambiar POSTGRES_PASSWORD en Compose no modifica un volumen que ya tiene datos."
info "Si url_needs_encoding=true o url_at_count es distinto de 1, hay que codificar la clave en la URL."
info "Este script no cambió contenedores, volúmenes, claves ni archivos."

if [ "$TEST_AUTH" -eq 1 ]; then
  info "== Prueba de conexión =="
  if test_database_auth; then
    info "La URL actual del contenedor sí autentica."
  else
    warn "La URL actual no autentica. No se modificó la base."
    exit 2
  fi
fi

#!/usr/bin/env bash
# Funciones compartidas. No ejecutar directamente.

if [ -z "${MAINTENANCE_COMMON_LOADED:-}" ]; then
  MAINTENANCE_COMMON_LOADED=1

  die() {
    echo "ERROR: $*" >&2
    exit 1
  }

  info() {
    echo "$*"
  }

  warn() {
    echo "AVISO: $*" >&2
  }

  require_cmd() {
    command -v "$1" >/dev/null 2>&1 || die "Falta el comando '$1'."
  }

  script_dir() {
    (cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
  }

  repo_root() {
    (cd "$(script_dir)/../../.." && pwd)
  }

  refuse_dangerous_invocation() {
    local joined=" $* "
    case "$joined" in
      *" volume prune "*|*" volume rm "*|*" down -v"*|*"compose down -v"*|*" system prune --volumes "*|*" rm -rf "*)
        die "Operación destructiva bloqueada."
        ;;
    esac
  }

  redact_stream() {
    sed -E \
      -e 's#(postgres(ql)?://[^:/[:space:]]+):[^@[:space:]]+@#\1:***@#g' \
      -e 's#([A-Za-z0-9_]*(PASSWORD|SECRET|PASS)[A-Za-z0-9_]*=)[^[:space:]]+#\1***#gI'
  }

  container_exists() {
    docker container inspect "$1" >/dev/null 2>&1
  }

  require_containers() {
    container_exists next_monolith || die "No existe el contenedor next_monolith."
    container_exists postgres_db || die "No existe el contenedor postgres_db."
  }

  require_uploads_volume() {
    docker volume inspect appcamacon_uploads_data >/dev/null 2>&1 \
      || die "No existe el volumen appcamacon_uploads_data. No se crea uno nuevo."
  }

  inspect_env() {
    local container="$1"
    local key="$2"
    docker inspect "$container" --format '{{range .Config.Env}}{{println .}}{{end}}' \
      | awk -F= -v key="$key" 'index($0, key"=") == 1 { print substr($0, length(key)+2); exit }'
  }

  write_secret_env() {
    local dest="$1"
    umask 077
    : > "$dest"
    shift
    local key value
    while [ "$#" -ge 2 ]; do
      key="$1"
      value="$2"
      shift 2
      if printf '%s' "$value" | grep -q '["[:cntrl:]]'; then
        die "El valor de $key contiene comillas o caracteres de control. Corrígelo fuera de este script."
      fi
      printf '%s="%s"\n' "$key" "$value" >> "$dest"
    done
  }

  app_image() {
    docker inspect next_monolith --format '{{.Config.Image}}'
  }

  run_url_meta() {
    local env_file="$1"
    local image
    image="$(app_image)"
    docker run --rm --entrypoint node --env-file "$env_file" "$image" - \
      < "$(repo_root)/deploy/maintenance/lib/db-url-meta.js"
  }

  postgres_network() {
    docker inspect postgres_db --format '{{range $name, $net := .NetworkSettings.Networks}}{{println $name}}{{end}}' \
      | head -n 1
  }

  test_database_auth() {
    local url net image tmp out err code
    url="$(inspect_env next_monolith DATABASE_URL)"
    [ -n "$url" ] || die "next_monolith no tiene DATABASE_URL."
    image="$(docker inspect postgres_db --format '{{.Config.Image}}')"
    net="$(postgres_network)"
    [ -n "$net" ] || die "postgres_db no está conectado a una red Docker."
    tmp="$(mktemp)"
    out="$(mktemp)"
    err="$(mktemp)"
    write_secret_env "$tmp" DATABASE_URL "$url"
    set +e
    docker run --rm --network "$net" --env-file "$tmp" --entrypoint sh "$image" -c \
      'psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -c "SELECT 1 AS auth_ok;"' >"$out" 2>"$err"
    code=$?
    set -e
    rm -f "$tmp"
    if [ "$code" -eq 0 ]; then
      info "Prueba de autenticación: correcta."
    else
      warn "Prueba de autenticación: falló."
      redact_stream < "$err" >&2 || true
    fi
    rm -f "$out" "$err"
    return "$code"
  }
fi

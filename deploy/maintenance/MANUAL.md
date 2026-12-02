# Manual de operación — producción Camacon

Servidor previsto: Ubuntu 24.04, proyecto `/root/apps/appcamacon`, dominio `https://appinformediario.camacon.com.co/`.

Estos comandos se ejecutan a mano en el servidor. Nada de este repositorio los lanza solo. No borran bases, volúmenes ni archivos.

Los scripts viven en `deploy/maintenance/`. En el servidor:

```bash
cd /root/apps/appcamacon
chmod +x deploy/maintenance/*.sh deploy/maintenance/docker-entrypoint.sh
```

## 1. Recuperar el aplicativo

Esta es la prioridad. No construye una imagen nueva y no recrea PostgreSQL.

```bash
cd /root/apps/appcamacon
bash deploy/maintenance/diagnose-production.sh --test-auth
```

El script imprime usuario, host, base, longitudes y si los hashes coinciden. No imprime contraseñas.

Interpretación:

- `password_matches=false`: la URL del contenedor y `POSTGRES_PASSWORD` no son la misma clave. En un volumen ya creado, la variable de entorno ya no cambia la clave real.
- `user_matches=false` o el rol `admin` no sale en el listado: el clúster se inicializó con otro usuario.
- `url_needs_encoding=true`, `url_at_count` distinto de 1 o `url_has_hash=true`: hay que codificar la clave antes de volver a armar `DATABASE_URL`.
- `dotenv_password_differs=true`: la imagen trae un `.env` distinto del entorno del contenedor. El arranque no debe hacer `source` de ese archivo.
- La prueba final dice si `psql` acepta la URL. Si falla, no se reinicia nada.

### Vía A — dejar la clave del volumen y corregir el aplicativo

Usar la contraseña con la que se creó el volumen. En `DATABASE_URL`, codificar cualquier carácter reservado (`@` pasa a `%40`, `#` a `%23`). Recrear solo el contenedor de la aplicación, con el mismo volumen `appcamacon_uploads_data`. No hace falta `ALTER USER`.

### Vía B — dejar la URL del aplicativo y actualizar el rol

La imagen oficial acepta el socket local sin pedir la clave anterior. Sustituir la clave por la del gestor de secretos, no por un valor inventado en el chat:

```bash
docker exec -it postgres_db psql -U admin -d appdb
```

```sql
ALTER USER admin WITH PASSWORD 'clave-del-gestor-de-secretos';
```

Si `admin` no existe, el diagnóstico habrá mostrado el rol real. No crear una base nueva.

Después:

```bash
bash deploy/maintenance/diagnose-production.sh --test-auth
bash deploy/maintenance/recover-app.sh --restart-if-auth-ok
```

Comprobar `https://appinformediario.camacon.com.co/` y que una evidencia ya guardada sigue abriendo.

No ejecutar `npx prisma db push`, `prisma migrate reset` ni `node prisma/seed.js`. El seed reescribe la contraseña del administrador. En este repositorio no hay carpeta `prisma/migrations`.

## 2. Respaldo, antes de cualquier imagen nueva

Con el servicio ya autenticando, o antes del despliegue optimizado:

```bash
BACKUP_DIR=/root/apps/appcamacon/backups bash deploy/maintenance/backup.sh
```

Genera `appdb-<fecha>.dump`, `uploads-<fecha>.tar` y `BACKUP_OK_<fecha>`. El origen no se borra. Conservar ese directorio fuera del volumen de Docker.

## 3. Preparar el entorno del Compose

Copiar `deploy/maintenance/env.production.example` fuera del repositorio, por ejemplo `/root/apps/appcamacon/production.env`, y completarlo con los valores ya existentes. No commitear ese archivo.

Obtener los identificadores sin imprimir secretos:

```bash
docker inspect postgres_db --format '{{.Config.Image}}'
docker inspect postgres_db --format '{{range .Mounts}}{{if eq .Destination "/var/lib/postgresql/data"}}{{.Name}}{{end}}{{end}}'
docker inspect next_monolith --format '{{range $n, $v := .NetworkSettings.Networks}}{{println $n}}{{end}}'
docker volume inspect appcamacon_uploads_data --format '{{.Name}}'
```

`POSTGRES_IMAGE` y `POSTGRES_VOLUME_NAME` tienen que ser exactamente esos. `DOCKER_NETWORK_NAME` tiene que ser una red donde el host `postgres` siga resolviendo.

Revisar si PostgreSQL está publicado:

```bash
docker inspect postgres_db --format '{{json .HostConfig.PortBindings}}'
```

Si aparece `5432` en `0.0.0.0`, quitar esa publicación en el Compose que ya está en el servidor cuando se pueda reiniciar la base con el mismo volumen. El aplicativo no la necesita. Hasta entonces se puede limitar el firewall al host. No reiniciar la base como parte de la recuperación del `P1000`.

`APP_BIND` se deja en `0.0.0.0` mientras Nginx Proxy Manager use el puerto 3000 del host. Pasarlo a `127.0.0.1` solo después de comprobar que el proxy sigue llegando.

## 4. Despliegue de la imagen optimizada

Solo después del respaldo y con la autenticación ya corregida.

```bash
bash deploy/maintenance/deploy-safe.sh \
  --env-file /root/apps/appcamacon/production.env \
  --backup-marker /root/apps/appcamacon/backups/BACKUP_OK_<fecha>
```

El script se detiene si la imagen o el volumen de PostgreSQL no coinciden con los que ya están en marcha. Construye solo el aplicativo, guarda el id de la imagen anterior y recrea `next_monolith`. No ejecuta migraciones ni seed. El volumen de archivos sigue siendo `appcamacon_uploads_data`, montado en `/app/public/uploads`.

`docker compose up` sin `--profile app` no levanta servicios. El perfil `database` existe para no crear por accidente otro PostgreSQL. No usarlo para “arreglar” el `P1000`.

## 5. Rollback

Si el contenedor nuevo no queda sano:

```bash
bash deploy/maintenance/rollback.sh \
  --env-file /root/apps/appcamacon/production.env
```

Vuelve a la imagen registrada por el despliegue. No toca la base ni las fotos.

## 6. Mantenimiento de Docker

```bash
bash deploy/maintenance/docker-maintenance.sh
```

Eso solo borra imágenes colgantes. Para imágenes sin uso y con más de siete días:

```bash
CONFIRM_PRUNE_IMAGES=yes bash deploy/maintenance/docker-maintenance.sh --unused-images
```

No ejecuta `docker volume prune`, `docker volume rm` ni `docker system prune --volumes`. Conviene correrlo después de cada despliegue estable, no durante el incidente de autenticación. La rotación de logs (`max-size` 10 MB, 5 archivos en la app y 3 en la base) empieza a aplicar cuando el contenedor se recrea con el Compose nuevo; no borra el log que ya creció.

## 7. Qué cambia en la imagen

- Compilación en tres etapas, `npm ci` y salida `standalone` de Next.js.
- `.dockerignore` deja fuera `.env`, `node_modules`, `.next` y `public/uploads`.
- Prisma Client se genera en la construcción. El motor se copia a la imagen final. No hay migrate automático.
- El proceso escucha en el puerto 3000 y tiene healthcheck sobre `/`.
- Las carpetas `evidencias`, `actividad` y `registro-docs` se crean vacías solo como punto de montaje. El volumen real las tapa y conserva los 2.441 archivos.
- El contenedor sigue como root para no dejar de poder escribir en un volumen que hoy probablemente pertenece a root. Cambiar el usuario del proceso exige un `chown` planificado, no un arranque automático.

## 8. Comprobaciones después del despliegue

```bash
docker inspect next_monolith --format '{{.State.Health.Status}}'
docker inspect next_monolith --format '{{range .Mounts}}{{.Name}} -> {{.Destination}}{{println}}{{end}}'
```

El montaje debe ser `appcamacon_uploads_data -> /app/public/uploads`. Abrir una URL histórica `/uploads/evidencias/...` y una de `/uploads/registro-docs/...` si el proxy las publica. Iniciar sesión y guardar un informe de prueba solo cuando el flujo real ya esté confirmado.

## 9. Después de estabilizar

- Rotar secretos que hayan estado en git o en capas viejas de la imagen.
- Sacar `.env` del repositorio solo con una copia previa en el servidor.
- No publicar 5432.
- Añadir migraciones Prisma versionadas antes de volver a cambiar el esquema. Hasta entonces no usar `db push` en esta base.
- La compresión de fotos y un almacenamiento S3 quedan como un paso aparte. No mueven los archivos actuales ni cambian las URLs ya guardadas.

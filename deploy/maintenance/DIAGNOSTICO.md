# Diagnóstico técnico — SIGOCC Camacon

Fecha de la revisión local: 2 de diciembre de 2026 (America/Bogota).

Este documento describe la copia en el repositorio y el incidente de producción reportado. No se conectó al servidor, no se cambió ninguna credencial y no se desplegó nada.

## Lo que está ocurriendo

El contenedor `postgres_db` sigue activo. El contenedor `next_monolith` se reinicia con:

`P1000: Authentication failed against database server at postgres, the provided database credentials for admin are not valid.`

Prisma llegó al host `postgres` y PostgreSQL rechazó al usuario `admin`. Eso descarta, como causa de este error, un fallo de DNS o un puerto cerrado: esos casos producen `P1001` (no se puede alcanzar el servidor). La limpieza de imágenes de containerd no modifica el directorio de datos de PostgreSQL.

## Causa más probable

La `DATABASE_URL` que usa el aplicativo no coincide con la contraseña que quedó grabada la primera vez que se inicializó el volumen de PostgreSQL.

La imagen oficial de PostgreSQL aplica `POSTGRES_USER`, `POSTGRES_PASSWORD` y `POSTGRES_DB` solo cuando el directorio de datos está vacío. Si después se cambia la contraseña en Compose o en el entorno del contenedor, el clúster que ya existe conserva la contraseña anterior. El contenedor de la base arranca igual y el aplicativo recibe `P1000`.

Causas que el diagnóstico debe confirmar o descartar, en este orden:

1. Contraseña distinta entre `DATABASE_URL` y el volumen ya inicializado.
2. Caracteres reservados sin codificar en la URL (`@`, `#`, `:`, `/`, `?`, `&`, `%`, espacios). El mensaje actual muestra usuario `admin` y host `postgres`, así que el separador principal de la URL se interpretó. Aun así hay que medir la longitud y el hash, no asumir que la clave está bien formada.
3. El rol `admin` no existe en el clúster porque el volumen se creó con otro usuario. PostgreSQL responde igual que si la contraseña fuera incorrecta.
4. Un archivo `.env` horneado en la imagen y cargado por un script de arranque por encima de las variables de Compose.

## Lo que sí se pudo verificar en el código

No hay, en esta copia del repositorio:

- `Dockerfile`
- `docker-compose.yml`
- `.dockerignore`
- `scripts/docker-start.sh`
- `prisma/migrations`

El arranque descrito (Node 20, `npm install`, `COPY . .`, `npm run build`, sin `.dockerignore`) vive en el servidor, no en git. `package-lock.json` existe y es `lockfileVersion` 3, así que `npm ci` es viable cuando el lock coincida con `package.json`.

`prisma/schema.prisma` lee solo `env("DATABASE_URL")`. No hay otra fuente de conexión.

El `.env` local está versionado en GitHub y apunta a un PostgreSQL de desarrollo: usuario `postgres`, host `localhost`, base `Camacon_db`. No es la URL que está fallando en producción (usuario `admin`, host `postgres`, base `appdb`). Su contraseña de desarrollo no contiene caracteres que exijan codificación. Si esa URL fuera la efectiva, Prisma no diría que el usuario es `admin` ni que el servidor es `postgres`.

Eso no quita el riesgo: sin `.dockerignore`, `COPY . .` mete `.env` en una capa de la imagen. Next.js no pisa variables que ya vengan del contenedor, pero un `docker-start.sh` que haga `source .env` después sí puede reemplazarlas. El script de diagnóstico compara usuario, host, base y hash de ambas fuentes sin imprimir la clave.

No hay migraciones versionadas. Un `prisma migrate deploy` en el arranque no repara `P1000` y, si el directorio no existe, no aporta nada. `prisma db push` puede alterar el esquema de una base con datos. `prisma/seed.js` vuelve a escribir la contraseña del administrador. Ninguno de los tres debe ejecutarse para recuperar el servicio.

## Archivos y rutas de carga

El código de esta copia solo escribe archivos. No hay endpoint que los borre.

| Uso | Ruta en disco | URL histórica |
|---|---|---|
| Evidencias | `public/uploads/evidencias/` | `/uploads/evidencias/<archivo>` |
| Imagen de actividad | `public/uploads/actividad/` | `/uploads/actividad/<archivo>` |
| Documentos vistos en el volumen | `public/uploads/registro-docs/` | No hay código en esta copia |

`registro-docs` ocupa casi todo el volumen (1,5 GB de 1,5 GB; 2.441 archivos). No aparece en este árbol de código. Hay que conservar la carpeta completa `uploads`, no solo `evidencias` y `actividad`.

Las URLs guardadas en PostgreSQL son relativas. El volumen `appcamacon_uploads_data` debe seguir montado sobre el directorio del que Next lee `public/uploads`. En la imagen propuesta ese directorio es `/app/public/uploads`. No se renombran carpetas.

Next sirve `public/` desde disco en cada petición. Con `output: 'standalone'` hace falta copiar `public` junto a `server.js`. Los archivos que llegan después del build se ven si el volumen está montado en ese `public/uploads`. Montarlo en otra ruta dejaría las URLs históricas rotas aunque los archivos sigan en el disco.

Límites actuales en código:

- `POST /api/uploads/evidencia-foto`: 5 MB y JPG/PNG solo si el navegador envía un MIME. Si el MIME viene vacío, el archivo pasa.
- `POST /api/uploads/actividad-imagen`: sin límite de tamaño ni de tipo.

No se cambió esa lógica en esta entrega para no alterar cargas que producción ya acepta, en particular `registro-docs`, cuyo endpoint no está en esta copia.

## Disco e imágenes

147 imágenes y unos 86 GB en containerd, con una limpieza posterior de unos 70 GB, explican la ocupación del disco. No explican `P1000`. La acumulación viene de construir con `COPY . .` sin `.dockerignore` (entra `node_modules`, `.next`, fotos y `.env`) y de no borrar imágenes antiguas. La rotación de logs no está definida en el repositorio.

## Puerto 5432 y secretos

El aplicativo debe hablar con la base por la red Docker, usando el alias `postgres`. No necesita el puerto 5432 publicado en el host. Si `PortBindings` muestra `5432` en `0.0.0.0`, hay que quitar esa publicación. El acceso administrativo queda en `docker exec` por el socket local de la imagen oficial, que no pide la contraseña anterior.

El puerto 3000 sí lo usa Nginx Proxy Manager. La propuesta lo deja publicado como hoy (`0.0.0.0:3000`) hasta confirmar si NPM llega al contenedor o a `127.0.0.1`.

`.env` está en el historial de GitHub. Ignorarlo de ahora en adelante no lo saca del historial. Hay que rotar JWT, SMTP y claves de base después de recuperar el servicio, y solo entonces dejar de versionar `.env`, con una copia previa en el servidor: un `git pull` que borre un `.env` rastreado apagaría la producción.

## Qué no se debe ejecutar

- `docker compose down -v`
- `docker volume prune` o `docker volume rm` sobre los volúmenes de datos o de archivos
- `prisma migrate reset`, `prisma db push` o el seed
- recrear `postgres_db` con otra versión mayor de PostgreSQL
- cambiar la contraseña de forma automática desde estos scripts

## Recuperación segura

La prioridad es alinear la credencial sin tocar los datos.

1. Correr `diagnose-production.sh --test-auth` en el servidor.
2. Si `password_matches=false`, decidir una de las dos vías del manual: corregir `DATABASE_URL` o, por el socket local, `ALTER USER` hacia la clave que el aplicativo ya tiene. La segunda no exige conocer la clave vieja del volumen.
3. Cuando la prueba de autenticación pase, `recover-app.sh --restart-if-auth-ok` reinicia solo `next_monolith`.
4. El Dockerfile nuevo, el Compose y el despliegue optimizado vienen después, con un respaldo fresco. No forman parte de la recuperación inmediata.

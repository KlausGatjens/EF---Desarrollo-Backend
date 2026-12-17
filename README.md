# EF - Desarrollo Backend

API REST del **Sistema de Gestión de Reservas para Coworking**: gestiona sedes,
salas de reuniones, usuarios y reservas en tiempo real.

**Stack:** Node.js · TypeScript · NestJS 11 · SQL Server · Redis · Keycloak (JWT)

| Repositorio | Contenido |
| --- | --- |
| **EF---Desarrollo-Backend** (este) | API en NestJS |
| [EF---Desarrollo-Backend---SQL](https://github.com/KlausGatjens/EF---Desarrollo-Backend---SQL) | Tablas, índices, procedimiento almacenado, carga inicial y diagrama |
| [EF---Desarrollo-Backend---Redis](https://github.com/KlausGatjens/EF---Desarrollo-Backend---Redis) | Configuración y estructura de claves de Redis |

## Requerimientos del enunciado

| Requerimiento | Dónde se cumple |
| --- | --- |
| Variables de entorno y scripts npm | `.env.example`, validación con Joi en `src/config/`, scripts en `package.json` |
| Puerto en la variable `PORT` | `src/main.ts` |
| TypeScript + NestJS | Todo `src/` |
| Modules | `AppModule` y un módulo por recurso: `SedesModule`, `SalasModule`, `UsuariosModule`, `ReservasModule`, `AuthModule`, `SaludModule`, `SqlServerModule`, `RedisModule` |
| Controllers | `*.controller.ts` |
| Providers | Servicios, repositorios, fábricas, guards y conexiones registrados en cada módulo |
| Middleware: logging de peticiones | `src/common/middleware/logging.middleware.ts` |
| Middleware: validación de datos | `src/common/middleware/validacion-peticion.middleware.ts` y DTOs con `ValidationPipe` |
| Repository Pattern | `*/repositorios/*.repositorio.ts` (interfaz) y `*-sqlserver.repositorio.ts` (implementación) |
| Service Layer | `*.service.ts`: reglas de negocio; los controladores no tocan la BD |
| Dependency Injection | Tokens (`SEDE_REPOSITORIO`, `SQL_POOL`, `REDIS_CLIENTE`, `VERIFICADOR_TOKEN`…) resueltos por el contenedor de NestJS |
| Factory Pattern | `sqlserver.provider.ts` y `redis.provider.ts` (`useFactory`), y `*.factory.ts` (creación de entidades) |
| DTOs | `*/dto/*.dto.ts` con class-validator |
| Autenticación JWT con proveedor de identidad | Keycloak: `src/auth/` y `keycloak/realm-coworking.json` |
| Sesiones | Sesión de usuario y tokens revocados en Redis (`src/auth/sesion.service.ts`) |
| SQL Server (persistente) | `mssql`, consultas parametrizadas y `dbo.sp_RegistrarReserva` |
| Redis (en memoria) | Caché, sesiones, revocación de tokens y métricas |
| `request.http` | Pruebas de todos los endpoints (extensión REST Client) |
| Sin `node_modules` ni `package-lock.json` | `.gitignore` |

## Arquitectura

```
Cliente (REST Client / app)
   │  Authorization: Bearer <token de Keycloak>
   ▼
LoggingMiddleware ─► ValidacionPeticionMiddleware          (middleware)
   ▼
AutenticacionGuard ─► RolesGuard                           (Keycloak JWT + roles)
   ▼
ValidationPipe (DTOs)                                      (class-validator)
   ▼
Controller ─► Service ─► Repository ─► SQL Server          (mssql)
                 │
                 └──────► CacheService ─► Redis            (ioredis)
   ▼
FiltroExcepcionesGlobal                                    (errores JSON uniformes)
```

Cada recurso sigue la misma estructura:

```
src/salas/
  salas.module.ts                  Module: registra controller y providers
  salas.controller.ts              Controller: rutas HTTP
  salas.service.ts                 Service Layer: reglas de negocio y caché
  sala.factory.ts                  Factory: fila SQL / DTO -> entidad
  dto/                             DTOs de entrada (validación)
  entidades/sala.entity.ts         Modelo del dominio
  repositorios/
    sala.repositorio.ts            Repository: interfaz + token de inyección
    sala-sqlserver.repositorio.ts  Implementación con SQL Server
```

### Patrones de diseño

- **Repository Pattern:** el servicio depende de la interfaz `SalaRepositorio`, no de
  SQL Server. Las pruebas reemplazan la implementación por una en memoria sin tocar el
  servicio.
- **Service Layer:** los controladores solo reciben la petición y delegan. La lógica de
  negocio (permisos, cancelaciones, caché, disponibilidad) vive en los servicios.
- **Dependency Injection:** cada módulo declara
  `{ provide: SALA_REPOSITORIO, useClass: SalaSqlServerRepositorio }` y el servicio recibe
  la dependencia con `@Inject(SALA_REPOSITORIO)`.
- **Factory Pattern:**
  - `sqlServerProvider` y `redisProvider` son *factory providers* (`useFactory`): leen la
    configuración, abren la conexión y entregan el cliente listo.
  - `SedeFactory`, `SalaFactory`, `UsuarioFactory` y `ReservaFactory` centralizan la
    creación de entidades. Por ejemplo, `ReservaFactory.crearSolicitud` decide para quién
    es la reserva y convierte las fechas.
- **DTOs:** definen y validan la forma de cada entrada. `whitelist` y
  `forbidNonWhitelisted` rechazan propiedades desconocidas.

## Puesta en marcha

### Requisitos

- Node.js 20 o superior
- SQL Server 2019+ y los scripts del repositorio
  [SQL](https://github.com/KlausGatjens/EF---Desarrollo-Backend---SQL)
- Redis 6+ (ver el repositorio
  [Redis](https://github.com/KlausGatjens/EF---Desarrollo-Backend---Redis))
- Keycloak 25+ (requiere Java 21) o Docker
- VS Code con la extensión **REST Client** para `request.http`

> Con Docker, `docker compose up -d` levanta SQL Server, Redis y Keycloak (con el
> realm ya importado). Luego hay que ejecutar los scripts SQL sobre `localhost,1433`
> con el usuario `sa` y la clave de `docker-compose.yml`.

### 1. Base de datos

Ejecutar en SSMS, en orden, los scripts del repositorio SQL: `DDL/01`, `DDL/02`,
`DDL/03` y `DML/04`.

### 2. Redis

Iniciar Redis en `localhost:6379` (las opciones para Windows están en el repositorio de
Redis).

### 3. Keycloak

Con el ZIP oficial de Keycloak (Java 21):

```powershell
# Copiar el realm a la carpeta de importación de Keycloak
Copy-Item keycloak\realm-coworking.json C:\keycloak\data\import\
$env:KC_BOOTSTRAP_ADMIN_USERNAME="admin"; $env:KC_BOOTSTRAP_ADMIN_PASSWORD="admin"
C:\keycloak\bin\kc.bat start-dev --import-realm --http-port 8080
```

El realm `coworking` incluye:

- Cliente público `coworking-api` con *Direct Access Grants* (login desde `request.http`).
- Roles de realm `admin` y `usuario`.
- Usuarios con los mismos correos que la carga inicial de SQL Server:

| Usuario | Contraseña | Roles |
| --- | --- | --- |
| admin | Admin123* | admin, usuario |
| ana | Ana123* | usuario |
| luis | Luis123* | usuario |
| carla | Carla123* | usuario |
| jorge | Jorge123* | usuario (inactivo en SQL Server, la API responde 403) |

Los tokens duran 30 minutos. La consola de administración está en
`http://localhost:8080/admin` (admin / admin).

### 4. API

```powershell
npm install
Copy-Item .env.example .env   # completar SQL_PASSWORD y demás valores
npm run start:dev
```

La API queda en `http://localhost:3000/api/v1` (o en el puerto de `PORT`). Al iniciar
comprueba las conexiones a SQL Server y Redis; si alguna falla, se detiene e indica qué
variable revisar.

### Scripts

| Script | Descripción |
| --- | --- |
| `npm run start:dev` | Desarrollo con recarga automática |
| `npm run build` | Compila a `dist/` |
| `npm run start:prod` | Ejecuta la versión compilada |
| `npm run typecheck` | Verificación de tipos de TypeScript |
| `npm test` | Pruebas unitarias y e2e |

### Variables de entorno

| Variable | Descripción | Ejemplo |
| --- | --- | --- |
| `PORT` | Puerto de la API | `3000` |
| `SQL_SERVER`, `SQL_PORT`, `SQL_DATABASE` | Servidor SQL Server | `localhost`, `1433`, `CoworkingDB` |
| `SQL_USER`, `SQL_PASSWORD` | Login SQL (autenticación mixta) | `sa` |
| `SQL_ENCRYPT`, `SQL_TRUST_CERTIFICATE` | Cifrado TLS | `false`, `true` |
| `REDIS_HOST`, `REDIS_PORT`, `REDIS_DB` | Servidor Redis | `localhost`, `6379`, `0` |
| `REDIS_USERNAME`, `REDIS_PASSWORD`, `REDIS_TLS` | Credenciales y TLS (Redis en la nube) | vacío, vacío, `false` |
| `KEYCLOAK_URL`, `KEYCLOAK_REALM` | Emisor de los tokens | `http://localhost:8080`, `coworking` |
| `KEYCLOAK_CLIENT_ID` | Cliente para el que se emitió el token (`azp`) | `coworking-api` |
| `KEYCLOAK_AUDIENCE` | Opcional: valida el claim `aud` | vacío |
| `CACHE_TTL_CATALOGO` | Segundos en caché de sedes y salas | `600` |
| `CACHE_TTL_DISPONIBILIDAD` | Segundos en caché de la disponibilidad | `120` |
| `SESION_TTL` | Segundos de la sesión en Redis | `900` |

## Endpoints

Base: `/api/v1`. Todos requieren `Authorization: Bearer <token>`, salvo `GET /salud`.

| Método | Ruta | Rol | Descripción |
| --- | --- | --- | --- |
| GET | `/salud` | público | Estado de la API, SQL Server y Redis |
| GET | `/salud/metricas?fecha=` | admin | Peticiones del día por código HTTP (Redis) |
| GET | `/auth/perfil` | usuario | Usuario autenticado y sus roles |
| POST | `/auth/cerrar-sesion` | usuario | Revoca el token actual (204) |
| GET | `/sedes` | usuario | Listar sedes (caché Redis) |
| GET | `/sedes/:codigo` | usuario | Obtener una sede |
| POST | `/sedes` | admin | Crear sede |
| PATCH | `/sedes/:codigo` | admin | Modificar sede |
| GET | `/salas?codigoSede=&capacidadMinima=&incluirInactivas=` | usuario | Listar salas (caché Redis) |
| GET | `/salas/:codigo` | usuario | Obtener una sala |
| GET | `/salas/:codigo/disponibilidad?fecha=YYYY-MM-DD` | usuario | Bloques ocupados y libres del día |
| POST | `/salas` | admin | Crear sala |
| PATCH | `/salas/:codigo` | admin | Modificar sala |
| DELETE | `/salas/:codigo` | admin | Desactivar sala (baja lógica, 204) |
| POST | `/reservas` | usuario | Registrar reserva (`dbo.sp_RegistrarReserva`) |
| GET | `/reservas/mias?estado=&fecha=` | usuario | Reservas del usuario autenticado |
| GET | `/reservas?codigoSala=&codigoUsuario=&estado=&fecha=` | admin | Todas las reservas |
| GET | `/reservas/:codigo` | dueño o admin | Obtener una reserva |
| PATCH | `/reservas/:codigo/cancelar` | dueño o admin | Cancelar reserva futura |
| GET | `/usuarios` | admin | Listar usuarios |
| GET | `/usuarios/:codigo` | admin | Obtener un usuario |
| PATCH | `/usuarios/:codigo/estado` | admin | Activar o desactivar usuario |

Ejemplo de `POST /reservas`:

```json
{
  "codigoSala": "20000000-0000-4000-8000-000000000001",
  "fechaInicio": "2027-01-15T15:00:00-05:00",
  "fechaFin": "2027-01-15T17:00:00-05:00",
  "cantidadAsistentes": 8,
  "motivo": "Presentación a cliente"
}
```

Las fechas se envían en ISO 8601 con zona horaria y se devuelven en UTC. Los días
(`fecha=YYYY-MM-DD`) y el horario de atención (08:00 a 22:00) se interpretan en hora de
Lima.

### Errores

Todas las respuestas de error tienen el mismo formato:

```json
{
  "estado": 409,
  "error": "Conflict",
  "mensaje": "La sala ya está reservada en ese horario.",
  "ruta": "/api/v1/reservas",
  "fecha": "2027-01-14T20:10:00.000Z"
}
```

Las validaciones de DTO agregan `detalles` con un mensaje por campo.

| Estado | Cuándo |
| --- | --- |
| 400 | DTO inválido, JSON mal formado o regla del procedimiento (fechas, duración, capacidad) |
| 401 | Sin token, token inválido o expirado, o sesión cerrada |
| 403 | Sin el rol requerido, recurso de otro usuario o usuario desactivado |
| 404 | Ruta, sede, sala, usuario o reserva inexistente |
| 409 | Horario ocupado, valor duplicado, reserva ya cancelada o sala inactiva |
| 415 | Cuerpo que no es JSON |
| 503 | SQL Server, Redis o Keycloak no disponibles |

Los errores `THROW 500xx` de `dbo.sp_RegistrarReserva` se traducen a HTTP en
`src/database/sqlserver/errores-sql.ts`.

## Autenticación con Keycloak

1. El cliente obtiene un *access token* (JWT) del endpoint `/token` del realm.
2. `AutenticacionGuard` verifica el token con `KeycloakVerificadorToken`:
   - firma RS256 con la clave pública del realm (JWKS, en caché);
   - emisor (`iss`) y expiración (`exp`);
   - que el token se haya emitido para `coworking-api` (`azp`).
3. Revisa en Redis que el token no haya sido revocado (`/auth/cerrar-sesion`).
4. Obtiene el usuario de SQL Server desde la sesión en Redis. Si no está, busca por
   `keycloakId`; si no lo encuentra, vincula por correo o registra al usuario.
5. `RolesGuard` aplica `@Roles('admin')` con los roles del token (`realm_access.roles`).

## Uso de Redis

| Clave | Uso | TTL |
| --- | --- | --- |
| `coworking:cache:sedes` | Caché del listado de sedes | `CACHE_TTL_CATALOGO` |
| `coworking:cache:salas:lista:{filtro}` | Caché de listados de salas por filtro | `CACHE_TTL_CATALOGO` |
| `coworking:cache:salas:detalle:{codigo}` | Caché de una sala | `CACHE_TTL_CATALOGO` |
| `coworking:cache:disponibilidad:{sala}:{fecha}` | Disponibilidad de una sala en un día | `CACHE_TTL_DISPONIBILIDAD` |
| `coworking:sesion:{keycloakId}` | Sesión: usuario de SQL Server asociado al token | `SESION_TTL` o la expiración del token |
| `coworking:token:revocado:{jti}` | Tokens revocados por cierre de sesión | Hasta la expiración del token |
| `coworking:metricas:{fecha}` | Hash con peticiones del día por código HTTP | 7 días |

Cada escritura en SQL Server invalida las claves afectadas. Por ejemplo, registrar o
cancelar una reserva borra la disponibilidad de esa sala, así la siguiente consulta
refleja el cambio de inmediato. Si Redis falla, la caché se omite y se consulta SQL
Server. La verificación de tokens revocados, en cambio, responde 503, porque sin Redis no
se puede garantizar que un token no haya sido revocado.

## Pruebas

```powershell
npm test
```

- `src/common/utilidades/fechas.spec.ts`: cálculo de disponibilidad y zona horaria.
- `test/api.e2e-spec.ts`: levanta la API completa (módulos, middleware, guards, pipes,
  filtro y servicios reales) y reemplaza solo SQL Server, Redis y Keycloak por dobles en
  memoria. El repositorio de reservas falso lanza los mismos errores que el procedimiento
  almacenado.

Estas pruebas no reemplazan la prueba integrada con los servicios reales: para eso está
`request.http`.

## Estructura

```
src/
  main.ts, app.module.ts, app.setup.ts
  config/            Configuración tipada y validación de variables de entorno
  common/            Decoradores, filtro de excepciones, middleware, utilidades
  database/          Conexiones a SQL Server y Redis (factory providers), caché
  auth/              Keycloak (JWT), sesiones, guards de autenticación y roles
  sedes/ salas/ usuarios/ reservas/   Módulos de negocio
  salud/             Health check y métricas
test/                Pruebas e2e y dobles de prueba
keycloak/            Realm de Keycloak para importar
request.http         Pruebas de endpoints (REST Client)
docker-compose.yml   SQL Server + Redis + Keycloak (opcional)
```

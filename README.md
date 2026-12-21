# E-commerce · Prueba técnica Ingeniero de Desarrollo (PRT-209)

Servicio de e-commerce para gestionar **productos, inventarios, órdenes y usuarios**, con reportes, búsqueda por criterios, auditoría y las reglas especiales de descuento solicitadas.

| Capa | Tecnología |
|---|---|
| Backend | Java 25 (LTS) · Spring Boot 4.2 (Spring Framework 7, Hibernate 7, Jackson 3; WebMVC, Data JPA, Security, Validation, AspectJ, Actuator) · JWT · Flyway · springdoc-openapi 3 |
| Frontend | Angular 22 (standalone, signals, OnPush) · TypeScript 6 · Angular Material 22 |
| Base de datos | PostgreSQL 18 |
| Infraestructura | Docker / Docker Compose (también funciona con Podman) · Nginx 1.29 · Node 24 (build) |
| Calidad | JUnit + Mockito · JaCoCo · Checkstyle · Vitest · ESLint (angular-eslint) · GitHub Actions |

---

## 1. Inicio rápido

Requisitos: Docker (o Podman) con Compose. No se necesita Java ni Node instalados.

```bash
git clone <url-del-repositorio>
cd testThomas
docker compose up -d --build
```

| Servicio | URL |
|---|---|
| Aplicación web | http://localhost:4200 |
| Swagger UI | http://localhost:4200/swagger-ui.html (o http://localhost:8080/swagger-ui.html) |
| API REST | http://localhost:8080/api |
| PostgreSQL | `localhost:5433` · base `ecommerce` · usuario/clave `ecommerce` |

La primera vez Flyway crea el esquema y carga un catálogo de ejemplo; además se crean usuarios y órdenes de demostración.

También se entrega un respaldo completo de la base (esquema + datos) en [`database/ecommerce.sql`](database/ecommerce.sql), con instrucciones para restaurarlo en [`database/README.md`](database/README.md).

| Usuario | Contraseña | Rol | Observación |
|---|---|---|---|
| `admin` | `Admin123*` | Administrador | Acceso total |
| `ana.gomez` | `Cliente123*` | Cliente | **Cliente frecuente** (4 órdenes) |
| `carlos.ruiz` | `Cliente123*` | Cliente | 2 órdenes |
| `laura.diaz` | `Cliente123*` | Cliente | 1 orden |
| `pedro.mora` | `Cliente123*` | Cliente | Sin órdenes |

Comandos útiles:

```bash
docker compose logs -f backend     # ver logs del API
docker compose down                # detener
docker compose down -v             # detener y borrar la base de datos
```

Los puertos y secretos se pueden cambiar copiando `.env.example` a `.env`.

> **Podman:** `podman compose up -d --build` funciona igual (usa `docker-compose` como proveedor).

### Ejecución local sin contenedores (desarrollo)

```bash
docker compose up -d db                       # solo PostgreSQL en el puerto 5433
cd backend && DB_URL=jdbc:postgresql://localhost:5433/ecommerce ./mvnw spring-boot:run
cd frontend && npm install && npm start       # http://localhost:4200 (proxy de /api a :8080; requiere Node 24)
```

---

## 2. Alcance implementado

| Requerimiento | Implementación |
|---|---|
| a) Login | `POST /api/auth/login` con JWT firmado con HMAC (15 min) y refresh token (7 días) en cookies `HttpOnly`. La sesión se renueva sola y se conserva al recargar. |
| b) Creación de usuario | Auto-registro público (`POST /api/auth/register`, rol Cliente) y creación por el administrador con rol a elección. |
| c) Gestión de usuarios | CRUD, búsqueda, cambio de rol, activar/desactivar, cambio de contraseña. Protecciones: un admin no puede eliminarse, desactivarse ni quitarse el rol a sí mismo; un usuario con órdenes no se elimina (se desactiva). |
| d) CRUD | Productos, inventarios (entradas, salidas, conteo físico, stock mínimo), órdenes (crear, consultar, cambiar estado, cancelar, eliminar) y usuarios. |
| e.i) Productos activos | `GET /api/reports/active-products` |
| e.ii) Top 5 más vendidos | `GET /api/reports/top-products` (por unidades; excluye órdenes canceladas) |
| e.iii) Top 5 clientes frecuentes | `GET /api/reports/top-customers` (por número de órdenes, marca si es cliente frecuente) |
| f) Búsqueda por criterios | `GET /api/products` con texto libre `q` (nombre, SKU, categoría, descripción), `name`, `sku`, `category`, `minPrice`, `maxPrice`, `active`, `inStock`, paginación y ordenamiento por cualquier columna. |
| g) Auditoría | Dos niveles: (1) columnas `created_at/by`, `updated_at/by` en todas las tablas (Spring Data JPA Auditing) y (2) bitácora `audit_logs` con usuario, acción, entidad, id, detalle (contraseñas enmascaradas), IP y resultado (éxito/fallo), incluyendo logins fallidos. Consultable desde la pantalla *Auditoría*. |

Los reportes se pueden descargar en CSV desde la interfaz.

### Casos especiales de descuento

Los parámetros se administran en la pantalla **Descuentos** (`PUT /api/discounts/settings`) y quedan auditados:

| Parámetro | Valor por defecto |
|---|---|
| Rango de fechas de la promoción | desde el día anterior al primer arranque, por 30 días |
| Descuento por orden dentro del rango | 10 % |
| Descuento por pedido aleatorio | 50 % |
| Descuento adicional cliente frecuente | 5 % |
| Órdenes para ser cliente frecuente | 3 (sin contar canceladas) |

Reglas (`DiscountService`):

1. Si la orden **queda registrada dentro del rango** (extremos inclusivos), recibe 10 %.
2. Si es un **pedido aleatorio**, recibe 50 % **en lugar** del 10 %.
3. Si el cliente es **frecuente**, se **suma** 5 % adicional (10 → 15 %, 50 → 55 %).
4. **Fuera del rango no aplica ningún descuento**, ni el aleatorio ni el de cliente frecuente.
5. El porcentaje total nunca supera el 100 % y el monto se redondea a 2 decimales (HALF_UP).

**Pedido aleatorio** (`POST /api/orders/random`): el sistema selecciona entre 1 y 3 productos activos con existencias y cantidades aleatorias (1 a 3, sin superar el stock), y registra la orden.

#### Supuestos de interpretación

- La frase *"los descuentos solo aplicarán si la orden queda registrada dentro del rango"* se interpretó en plural: todos los descuentos dependen del rango.
- El 50 % del pedido aleatorio **reemplaza** al 10 % (no se acumulan a 60 %); el 5 % de cliente frecuente sí es acumulable.
- "Cliente frecuente" se define como un cliente con al menos *N* órdenes no canceladas **antes** de la orden actual (N parametrizable).
- El precio y el descuento quedan congelados en la orden al momento de registrarla.

### Reglas de inventario y órdenes

- Crear una orden descuenta existencias con bloqueo pesimista (`SELECT … FOR UPDATE`) para evitar sobreventa concurrente. Los inventarios se bloquean siempre en orden ascendente de producto, de modo que dos órdenes con los mismos productos no pueden producir un *deadlock*. Si no hay stock suficiente la orden se rechaza completa (transacción).
- Cancelar o eliminar una orden no cancelada devuelve las existencias; la orden se bloquea para que dos cancelaciones simultáneas no las devuelvan dos veces.
- Estados: `PENDING → PAID → SHIPPED → DELIVERED`, sin saltos ni retrocesos. Solo se puede pasar a `CANCELLED` desde `PENDING` o `PAID`, antes del envío, porque cancelar devuelve las existencias. `DELIVERED` y `CANCELLED` son finales. El API informa en `nextStatuses` las transiciones posibles y la interfaz solo ofrece esas.
- Un cliente solo ve y cancela (si está pendiente) sus propias órdenes; el administrador gestiona todas y puede registrar órdenes a nombre de un cliente.
- Un producto con ventas no se elimina físicamente (para conservar el histórico): se desactiva.

---

## 3. Arquitectura

```mermaid
flowchart LR
    U[Navegador] -->|HTTP :4200| N[Nginx<br/>Angular SPA]
    N -->|/api, /swagger-ui| B[Spring Boot API :8080]
    B -->|JDBC| D[(PostgreSQL 18)]
    B -.->|Flyway| D
```

El frontend y el API se sirven bajo el mismo origen a través de Nginx, por lo que el navegador no necesita CORS en producción.

**Backend** — organizado por módulo de negocio (*package by feature*), cada uno con entidad, repositorio, servicio, controlador y DTOs (records):

```
backend/src/main/java/com/ecommerce
├── audit/        bitácora (@Auditable + aspecto AOP), consulta
├── common/       BaseEntity auditable, paginación, manejo global de errores
├── config/       Clock, auditoría JPA, OpenAPI, datos de demostración
├── discount/     parámetros y cálculo de descuentos
├── inventory/    existencias y ajustes
├── order/        órdenes, ítems, pedido aleatorio
├── product/      catálogo y búsqueda con Specifications
├── report/       reportes y resumen del dashboard
├── security/     JWT, refresh tokens, cookies, CSRF, configuración de Spring Security
└── user/         usuarios, registro, login
```

Decisiones relevantes:

- **Esquema versionado con Flyway** (`db/migration`) y `ddl-auto=validate`: Hibernate nunca modifica la base, solo valida que coincida con el modelo.
- **`Clock` y `Random` inyectados** para que las reglas dependientes de la fecha y del azar sean deterministas en las pruebas.
- **Auditoría con AOP**: basta anotar un método de servicio con `@Auditable(action, entity)`. El registro se guarda en una transacción independiente (`REQUIRES_NEW`), así que los intentos fallidos también quedan registrados.
- **Errores homogéneos**: `GlobalExceptionHandler` responde siempre con `{status, error, message, path, fieldErrors}` y mensajes en español.
- **Seguridad**: contraseñas con BCrypt, autorización por rol en rutas y con `@PreAuthorize`, usuarios inactivos no pueden autenticarse ni usar tokens emitidos previamente. El manejo de la sesión se detalla abajo.

#### Sesión y tokens

| Cookie | Contenido | Duración | Atributos |
|---|---|---|---|
| `access_token` | JWT firmado | 15 min | `HttpOnly`, `SameSite=Strict`, `Path=/api` |
| `refresh_token` | Valor aleatorio de 256 bits | 7 días desde el login | `HttpOnly`, `SameSite=Strict`, `Path=/api/auth` |
| `XSRF-TOKEN` | Token CSRF | Sesión del navegador | Legible por Angular, que lo devuelve en `X-XSRF-TOKEN` |

- **Sin tokens en JavaScript:** no hay nada en `localStorage` ni en el cuerpo de las respuestas, así que un XSS no puede extraer la sesión.
- **Rotación:** cada refresh token sirve una sola vez. Si uno ya usado reaparece se asume robo, se revoca toda la sesión y queda auditado (`REFRESH_REUSED`). Hay 10 segundos de tolerancia para dos pestañas que renuevan a la vez.
- **Revocación:** en la base solo se guarda el hash SHA-256. Cerrar sesión, cambiar la contraseña o desactivar al usuario revoca sus refresh tokens. Un JWT ya emitido vence por sí solo en máximo 15 minutos; el de un usuario inactivo se rechaza de inmediato.
- **CSRF:** como el navegador envía las cookies automáticamente, toda escritura exige además el token CSRF.

> **Solo para simulación:** el secreto JWT por defecto está en el repositorio para que la prueba se ejecute sin configuración. En un entorno productivo real no se versiona: se inyecta con `JWT_SECRET` desde un gestor de secretos, distinto por ambiente. Con HTTPS también se activa `COOKIE_SECURE=true`.

**Frontend** — Angular standalone con lazy loading por pantalla, signals, guards (`authGuard`, `adminGuard`, `guestGuard`) e interceptores funcionales (renovación transparente de la sesión y manejo centralizado de errores con notificaciones). Formato de moneda y fechas en `es-CO`.

### Modelo de datos

```mermaid
erDiagram
    USERS ||--o{ ORDERS : realiza
    USERS ||--o{ REFRESH_TOKENS : "inicia sesión"
    ORDERS ||--|{ ORDER_ITEMS : contiene
    PRODUCTS ||--o{ ORDER_ITEMS : vendido_en
    PRODUCTS ||--|| INVENTORIES : tiene
    USERS {
        bigint id PK
        varchar username UK
        varchar email UK
        varchar password
        varchar role
        boolean active
    }
    PRODUCTS {
        bigint id PK
        varchar sku UK
        varchar name
        varchar category
        numeric price
        boolean active
    }
    INVENTORIES {
        bigint id PK
        bigint product_id FK
        int quantity
        int min_stock
        bigint version
    }
    ORDERS {
        bigint id PK
        bigint customer_id FK
        varchar status
        boolean random_order
        numeric subtotal
        numeric discount_percentage
        numeric discount_amount
        numeric total
        varchar discount_details
    }
    ORDER_ITEMS {
        bigint id PK
        bigint order_id FK
        bigint product_id FK
        int quantity
        numeric unit_price
        numeric line_total
    }
    DISCOUNT_SETTINGS {
        bigint id PK
        timestamp range_start
        timestamp range_end
        numeric range_discount_pct
        numeric random_order_discount_pct
        numeric frequent_customer_discount_pct
        int frequent_customer_min_orders
        boolean enabled
    }
    AUDIT_LOGS {
        bigint id PK
        timestamp event_time
        varchar username
        varchar action
        varchar entity_name
        varchar entity_id
        text details
        boolean success
    }
```

Todas las tablas de negocio incluyen además `created_at`, `created_by`, `updated_at`, `updated_by`. Los scripts están en [`backend/src/main/resources/db/migration`](backend/src/main/resources/db/migration).

---

## 4. API REST

Documentación interactiva completa en **Swagger UI**. Resumen:

| Método | Endpoint | Rol | Descripción |
|---|---|---|---|
| POST | `/api/auth/login` | público | Inicia sesión y deja los tokens en cookies `HttpOnly` |
| POST | `/api/auth/refresh` | cookie | Renueva la sesión |
| POST | `/api/auth/logout` | cookie | Revoca la sesión y elimina las cookies |
| POST | `/api/auth/register` | público | Registro de cliente |
| GET | `/api/users/me` | autenticado | Usuario actual |
| GET/POST/PUT/DELETE | `/api/users[/{id}]` | ADMIN | Gestión de usuarios |
| PATCH | `/api/users/{id}/status?active=` | ADMIN | Activar / desactivar |
| GET | `/api/products` | autenticado | Búsqueda por criterios, paginada |
| GET | `/api/products/categories` | autenticado | Categorías existentes |
| POST/PUT/DELETE | `/api/products[/{id}]` | ADMIN | CRUD de productos |
| PATCH | `/api/products/{id}/status?active=` | ADMIN | Activar / desactivar |
| GET | `/api/inventory?search=&lowStock=` | ADMIN | Existencias |
| POST | `/api/inventory/product/{id}/adjust` | ADMIN | Ajuste `IN` / `OUT` / `SET` con motivo |
| GET | `/api/orders` | autenticado | Órdenes (el cliente solo ve las suyas) |
| POST | `/api/orders` | autenticado | Crear orden |
| POST | `/api/orders/random` | autenticado | Pedido aleatorio |
| PATCH | `/api/orders/{id}/status` | ADMIN | Cambiar estado |
| PATCH | `/api/orders/{id}/cancel` | autenticado | Cancelar (cliente: solo pendientes) |
| DELETE | `/api/orders/{id}` | ADMIN | Eliminar orden |
| GET | `/api/discounts/status` | autenticado | Promoción vigente para el usuario |
| GET/PUT | `/api/discounts/settings` | ADMIN | Parámetros de descuento |
| GET | `/api/reports/{active-products, top-products, top-customers, summary}` | ADMIN | Reportes |
| GET | `/api/audit?username=&action=&entity=&from=&to=` | ADMIN | Bitácora |

Ejemplo:

```bash
curl -s -c cookies.txt -X POST localhost:8080/api/auth/login -H 'Content-Type: application/json' \
  -d '{"username":"ana.gomez","password":"Cliente123*"}'

curl -s -b cookies.txt -X POST localhost:8080/api/orders/random \
  -H "X-XSRF-TOKEN: $(awk '/XSRF-TOKEN/ {print $7}' cookies.txt)" | jq '{total, discountPercentage, appliedDiscounts}'
# { "total": 670950.00, "discountPercentage": 55.00, "appliedDiscounts": ["PEDIDO_ALEATORIO 50%", "CLIENTE_FRECUENTE 5%"] }
```

---

## 5. Pruebas y calidad

```bash
# Backend: unitarias (Surefire) + integración con Testcontainers (Failsafe) + JaCoCo + Checkstyle
cd backend && ./mvnw verify
open target/site/jacoco/index.html

# Solo pruebas unitarias (sin Docker)
cd backend && ./mvnw test

# Frontend: ESLint + pruebas unitarias + build
cd frontend && npm run lint && npm run test:ci && npx ng build
```

Sin Java local, las pruebas del backend se pueden correr en un contenedor:

```bash
docker run --rm -v "$PWD/backend":/app -w /app maven:3.9-eclipse-temurin-25 mvn verify
```

| Suite | Pruebas | Qué cubre |
|---|---|---|
| `DiscountServiceTest` | 12 | Todas las combinaciones de descuento, extremos del rango, promoción deshabilitada, tope 100 %, redondeo, validación del rango |
| `OrderServiceTest` | 28 | Totales, orden de bloqueo de inventarios, consolidación de productos repetidos, producto/cliente inactivo, pedido aleatorio, cancelación con devolución de stock, estados finales, acceso a órdenes ajenas |
| `InventoryServiceTest` | 9 | Entradas, salidas, conteo, stock negativo, stock insuficiente |
| `UserServiceTest` | 7 | Registro, duplicados, protecciones del administrador, contraseña opcional |
| `ProductServiceTest` | 7 | SKU duplicado, inventario inicial, borrado con/sin ventas |
| `JwtServiceTest` | 4 | Token válido, expirado, alterado, secreto débil |
| `ReportServiceTest` | 4 | Top 5, clientes frecuentes, resumen |
| `AuditAspectTest` | 3 | Enmascarado de contraseñas, registro de fallos, usuario anónimo |
| `AuthSecurityIT` | 9 | Login con cookies `HttpOnly`, registro, JWT inválido, autorización por rol en cada ruta |
| `SessionIT` | 9 | Rotación, reutilización y vencimiento del refresh token, cierre de sesión, revocación, CSRF |
| `OrderConcurrencyIT` | 3 | Órdenes cruzadas sin deadlock, sin sobreventa, cancelación simultánea |
| `ProductInventoryIT` | 9 | CRUD, búsqueda multicriterio, paginación, movimientos de inventario |
| `OrderDiscountIT` | 11 | 10 % en rango, 50 % aleatorio, +5 % cliente frecuente, fuera de rango, rollback de stock, ciclo de estados |
| `ReportAuditIT` | 7 | Top 5 productos/clientes, productos activos, resumen, auditoría y columnas `created_by`/`updated_by` |
| Frontend (Vitest) | 53 | Servicios, renovación de sesión, interceptores, guards, login, carrito de la orden, listado de productos, reportes, configuración de descuentos |

Las pruebas `*IT` levantan un **PostgreSQL 18 real** con Testcontainers (requieren Docker o Podman) y ejercitan la API completa con MockMvc, seguridad JWT y migraciones Flyway incluidas.

**Totales:** backend 74 unitarias + 48 de integración, **~94 % de cobertura de líneas** (JaCoCo); frontend 53 pruebas, **~78 % de cobertura de líneas** (`@vitest/coverage-v8`).

> Con Podman en macOS, exportar antes de `./mvnw verify`:
> `DOCKER_HOST=unix://$(podman machine inspect --format '{{.ConnectionInfo.PodmanSocket.Path}}')` y `TESTCONTAINERS_DOCKER_SOCKET_OVERRIDE=/run/podman/podman.sock`.

**Análisis estático:** Checkstyle en el backend (las reglas de severidad *error* rompen el build: imports sin usar, `*` imports, `equals/hashCode`), ESLint con las reglas recomendadas de `angular-eslint`, y TypeScript en modo `strict`. El pipeline incluye un paso opcional de **SonarCloud** que se activa al configurar el secreto `SONAR_TOKEN` y las variables `SONAR_ORGANIZATION` / `SONAR_PROJECT_KEY`.

---

## 6. CI/CD

[`.github/workflows/ci.yml`](.github/workflows/ci.yml) se ejecuta en cada push y pull request:

1. **backend** — `./mvnw verify` (compilación, pruebas, JaCoCo, Checkstyle) y publicación del reporte de cobertura como artefacto.
2. **frontend** — `npm ci`, ESLint, pruebas con Vitest (cobertura v8) y build de producción.
3. **docker** — construye las imágenes con `docker compose build`, levanta el stack completo y hace un smoke test (health del API y login).

[`.github/workflows/cd.yml`](.github/workflows/cd.yml) hace el **despliegue continuo** de las imágenes a **GitHub Container Registry**:

- Se dispara cuando el CI de `master` termina en verde (`workflow_run`), al empujar un tag `vX.Y.Z` o manualmente.
- Publica `ghcr.io/camilo180601/ecommerce-backend` y `ghcr.io/camilo180601/ecommerce-frontend` para `linux/amd64` y `linux/arm64`, con las etiquetas `latest`, `sha-<commit>` y, en los tags, `X.Y.Z` / `X.Y`.
- Usa el `GITHUB_TOKEN` del workflow (sin secretos adicionales) y caché de capas de GitHub Actions.

Para levantar el sistema con las imágenes publicadas, sin compilar nada localmente:

```bash
docker compose -f docker-compose.yml -f docker-compose.ghcr.yml pull
docker compose -f docker-compose.yml -f docker-compose.ghcr.yml up -d --no-build
# Versión específica: TAG=sha-abc1234 docker compose -f docker-compose.yml -f docker-compose.ghcr.yml up -d --no-build
```

> Los paquetes de GHCR se crean privados la primera vez; para que cualquiera pueda descargarlos se marcan como públicos en *GitHub → Packages → ecommerce-backend/frontend → Package settings → Change visibility*.

---

## 7. Versionamiento

El proyecto sigue **GitHub Flow** (una sola rama estable y ramas cortas por funcionalidad) con **Conventional Commits**:

- `master`: rama estable. Cada integración ejecuta el CI y, si termina en verde, el CD publica las imágenes.
- `feature/*`: una rama por funcionalidad, creada desde `master`, validada por el CI en cada push e integrada con `--no-ff` para conservar su historial.
- Mensajes `feat:`, `fix:`, `test:`, `docs:`, `ci:`, `build:`, `chore:`.

Se eligió sobre Git Flow porque hay una sola versión en producción y despliegue continuo: ramas `develop` y `release/*` agregarían pasos sin beneficio. Cada imagen publicada se identifica con su commit (`sha-<commit>`); el CD también admite tags `vX.Y.Z` si se requieren versiones formales.

```bash
git log --oneline --graph   # ramas e integraciones
```

---

## 8. Estructura del repositorio

```
.
├── backend/                Spring Boot (Dockerfile, pom.xml, mvnw, checkstyle.xml)
├── frontend/               Angular (Dockerfile, nginx.conf)
├── database/               Respaldo SQL completo de PostgreSQL (esquema + datos)
├── .github/workflows/      Pipeline de CI
├── docker-compose.yml      PostgreSQL + API + Web
└── .env.example            Variables configurables
```

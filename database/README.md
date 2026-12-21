# Base de datos

[`ecommerce.sql`](ecommerce.sql) es un respaldo completo de PostgreSQL 18 (esquema + datos) listo para restaurar sin levantar la aplicación.

Contiene:

| Tabla | Registros | Contenido |
|---|---|---|
| `users` | 5 | `admin` (Administrador) y 4 clientes; contraseñas cifradas con BCrypt |
| `products` / `inventories` | 14 / 14 | Catálogo de 4 categorías, uno inactivo y dos con stock bajo |
| `orders` / `order_items` | 7 / 11 | Órdenes de demostración con descuentos aplicados |
| `discount_settings` | 1 | Promoción vigente del 01/01/2026 al 31/12/2027 (10 % / 50 % / 5 %, cliente frecuente desde 3 órdenes) |
| `audit_logs` | 0 | Se llena con el uso de la aplicación |
| `refresh_tokens` | 0 | Sesiones abiertas (solo el hash de cada token) |
| `flyway_schema_history` | 3 | Historial de migraciones, para que la aplicación reconozca el esquema |

Credenciales de la aplicación: `admin / Admin123*` y `ana.gomez / Cliente123*` (ver el README principal).

## Restaurar

Con el contenedor de `docker compose` en ejecución:

```bash
docker compose up -d db
docker exec -i ecommerce-db psql -U ecommerce -d ecommerce < database/ecommerce.sql
```

En cualquier PostgreSQL 18:

```bash
createdb ecommerce
psql -d ecommerce -f database/ecommerce.sql
```

El script elimina y recrea las tablas (`DROP ... IF EXISTS`), así que puede ejecutarse sobre una base existente. Usa `INSERT` en lugar de `COPY` para que también funcione desde pgAdmin o DBeaver.

## Relación con las migraciones

La fuente de verdad del esquema son las migraciones de Flyway en [`backend/src/main/resources/db/migration`](../backend/src/main/resources/db/migration): al arrancar, la aplicación crea el esquema automáticamente en una base vacía. Este script es un atajo para revisar la base o restaurarla con datos de demostración.

Para regenerarlo desde la base de `docker compose`:

```bash
docker exec ecommerce-db pg_dump -U ecommerce -d ecommerce --no-owner --no-privileges \
  --clean --if-exists --inserts --column-inserts > database/ecommerce.sql
```

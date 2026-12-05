-- Esquema inicial del e-commerce

CREATE TABLE users (
    id          BIGSERIAL PRIMARY KEY,
    username    VARCHAR(50)  NOT NULL UNIQUE,
    email       VARCHAR(120) NOT NULL UNIQUE,
    password    VARCHAR(100) NOT NULL,
    full_name   VARCHAR(120) NOT NULL,
    role        VARCHAR(20)  NOT NULL CHECK (role IN ('ADMIN', 'CUSTOMER')),
    active      BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMP,
    updated_at  TIMESTAMP,
    created_by  VARCHAR(50),
    updated_by  VARCHAR(50)
);

CREATE TABLE products (
    id          BIGSERIAL PRIMARY KEY,
    sku         VARCHAR(40)    NOT NULL UNIQUE,
    name        VARCHAR(150)   NOT NULL,
    description VARCHAR(1000),
    category    VARCHAR(80)    NOT NULL,
    price       NUMERIC(12, 2) NOT NULL CHECK (price > 0),
    active      BOOLEAN        NOT NULL DEFAULT TRUE,
    created_at  TIMESTAMP,
    updated_at  TIMESTAMP,
    created_by  VARCHAR(50),
    updated_by  VARCHAR(50)
);
CREATE INDEX idx_products_name ON products (LOWER(name));
CREATE INDEX idx_products_category ON products (category);
CREATE INDEX idx_products_active ON products (active);

CREATE TABLE inventories (
    id          BIGSERIAL PRIMARY KEY,
    product_id  BIGINT  NOT NULL UNIQUE REFERENCES products (id) ON DELETE CASCADE,
    quantity    INTEGER NOT NULL DEFAULT 0 CHECK (quantity >= 0),
    min_stock   INTEGER NOT NULL DEFAULT 0 CHECK (min_stock >= 0),
    version     BIGINT  NOT NULL DEFAULT 0,
    created_at  TIMESTAMP,
    updated_at  TIMESTAMP,
    created_by  VARCHAR(50),
    updated_by  VARCHAR(50)
);

CREATE TABLE orders (
    id                  BIGSERIAL PRIMARY KEY,
    customer_id         BIGINT         NOT NULL REFERENCES users (id),
    status              VARCHAR(20)    NOT NULL,
    random_order        BOOLEAN        NOT NULL DEFAULT FALSE,
    subtotal            NUMERIC(12, 2) NOT NULL,
    discount_percentage NUMERIC(5, 2)  NOT NULL DEFAULT 0,
    discount_amount     NUMERIC(12, 2) NOT NULL DEFAULT 0,
    total               NUMERIC(12, 2) NOT NULL,
    discount_details    VARCHAR(500),
    created_at          TIMESTAMP,
    updated_at          TIMESTAMP,
    created_by          VARCHAR(50),
    updated_by          VARCHAR(50)
);
CREATE INDEX idx_orders_customer ON orders (customer_id);
CREATE INDEX idx_orders_status ON orders (status);
CREATE INDEX idx_orders_created_at ON orders (created_at);

CREATE TABLE order_items (
    id          BIGSERIAL PRIMARY KEY,
    order_id    BIGINT         NOT NULL REFERENCES orders (id) ON DELETE CASCADE,
    product_id  BIGINT         NOT NULL REFERENCES products (id),
    quantity    INTEGER        NOT NULL CHECK (quantity > 0),
    unit_price  NUMERIC(12, 2) NOT NULL,
    line_total  NUMERIC(12, 2) NOT NULL
);
CREATE INDEX idx_order_items_order ON order_items (order_id);
CREATE INDEX idx_order_items_product ON order_items (product_id);

CREATE TABLE discount_settings (
    id                              BIGSERIAL PRIMARY KEY,
    range_start                     TIMESTAMP     NOT NULL,
    range_end                       TIMESTAMP     NOT NULL,
    range_discount_pct              NUMERIC(5, 2) NOT NULL,
    random_order_discount_pct       NUMERIC(5, 2) NOT NULL,
    frequent_customer_discount_pct  NUMERIC(5, 2) NOT NULL,
    frequent_customer_min_orders    INTEGER       NOT NULL,
    enabled                         BOOLEAN       NOT NULL DEFAULT TRUE,
    created_at                      TIMESTAMP,
    updated_at                      TIMESTAMP,
    created_by                      VARCHAR(50),
    updated_by                      VARCHAR(50),
    CONSTRAINT chk_discount_range CHECK (range_end > range_start)
);

CREATE TABLE audit_logs (
    id          BIGSERIAL PRIMARY KEY,
    event_time  TIMESTAMP   NOT NULL,
    username    VARCHAR(50),
    action      VARCHAR(40) NOT NULL,
    entity_name VARCHAR(60) NOT NULL,
    entity_id   VARCHAR(60),
    details     TEXT,
    success     BOOLEAN     NOT NULL,
    ip_address  VARCHAR(60)
);
CREATE INDEX idx_audit_event_time ON audit_logs (event_time DESC);
CREATE INDEX idx_audit_username ON audit_logs (username);
CREATE INDEX idx_audit_entity ON audit_logs (entity_name, entity_id);

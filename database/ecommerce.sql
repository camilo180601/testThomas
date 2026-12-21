--
-- PostgreSQL database dump
--


-- Dumped from database version 18.7
-- Dumped by pg_dump version 18.7

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

ALTER TABLE IF EXISTS ONLY public.refresh_tokens DROP CONSTRAINT IF EXISTS refresh_tokens_user_id_fkey;
ALTER TABLE IF EXISTS ONLY public.orders DROP CONSTRAINT IF EXISTS orders_customer_id_fkey;
ALTER TABLE IF EXISTS ONLY public.order_items DROP CONSTRAINT IF EXISTS order_items_product_id_fkey;
ALTER TABLE IF EXISTS ONLY public.order_items DROP CONSTRAINT IF EXISTS order_items_order_id_fkey;
ALTER TABLE IF EXISTS ONLY public.inventories DROP CONSTRAINT IF EXISTS inventories_product_id_fkey;
DROP INDEX IF EXISTS public.idx_refresh_tokens_user;
DROP INDEX IF EXISTS public.idx_refresh_tokens_family;
DROP INDEX IF EXISTS public.idx_products_name;
DROP INDEX IF EXISTS public.idx_products_category;
DROP INDEX IF EXISTS public.idx_products_active;
DROP INDEX IF EXISTS public.idx_orders_status;
DROP INDEX IF EXISTS public.idx_orders_customer;
DROP INDEX IF EXISTS public.idx_orders_created_at;
DROP INDEX IF EXISTS public.idx_order_items_product;
DROP INDEX IF EXISTS public.idx_order_items_order;
DROP INDEX IF EXISTS public.idx_audit_username;
DROP INDEX IF EXISTS public.idx_audit_event_time;
DROP INDEX IF EXISTS public.idx_audit_entity;
DROP INDEX IF EXISTS public.flyway_schema_history_s_idx;
ALTER TABLE IF EXISTS ONLY public.users DROP CONSTRAINT IF EXISTS users_username_key;
ALTER TABLE IF EXISTS ONLY public.users DROP CONSTRAINT IF EXISTS users_pkey;
ALTER TABLE IF EXISTS ONLY public.users DROP CONSTRAINT IF EXISTS users_email_key;
ALTER TABLE IF EXISTS ONLY public.refresh_tokens DROP CONSTRAINT IF EXISTS refresh_tokens_token_hash_key;
ALTER TABLE IF EXISTS ONLY public.refresh_tokens DROP CONSTRAINT IF EXISTS refresh_tokens_pkey;
ALTER TABLE IF EXISTS ONLY public.products DROP CONSTRAINT IF EXISTS products_sku_key;
ALTER TABLE IF EXISTS ONLY public.products DROP CONSTRAINT IF EXISTS products_pkey;
ALTER TABLE IF EXISTS ONLY public.orders DROP CONSTRAINT IF EXISTS orders_pkey;
ALTER TABLE IF EXISTS ONLY public.order_items DROP CONSTRAINT IF EXISTS order_items_pkey;
ALTER TABLE IF EXISTS ONLY public.inventories DROP CONSTRAINT IF EXISTS inventories_product_id_key;
ALTER TABLE IF EXISTS ONLY public.inventories DROP CONSTRAINT IF EXISTS inventories_pkey;
ALTER TABLE IF EXISTS ONLY public.flyway_schema_history DROP CONSTRAINT IF EXISTS flyway_schema_history_pk;
ALTER TABLE IF EXISTS ONLY public.discount_settings DROP CONSTRAINT IF EXISTS discount_settings_pkey;
ALTER TABLE IF EXISTS ONLY public.audit_logs DROP CONSTRAINT IF EXISTS audit_logs_pkey;
ALTER TABLE IF EXISTS public.users ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.refresh_tokens ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.products ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.orders ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.order_items ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.inventories ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.discount_settings ALTER COLUMN id DROP DEFAULT;
ALTER TABLE IF EXISTS public.audit_logs ALTER COLUMN id DROP DEFAULT;
DROP SEQUENCE IF EXISTS public.users_id_seq;
DROP TABLE IF EXISTS public.users;
DROP SEQUENCE IF EXISTS public.refresh_tokens_id_seq;
DROP TABLE IF EXISTS public.refresh_tokens;
DROP SEQUENCE IF EXISTS public.products_id_seq;
DROP TABLE IF EXISTS public.products;
DROP SEQUENCE IF EXISTS public.orders_id_seq;
DROP TABLE IF EXISTS public.orders;
DROP SEQUENCE IF EXISTS public.order_items_id_seq;
DROP TABLE IF EXISTS public.order_items;
DROP SEQUENCE IF EXISTS public.inventories_id_seq;
DROP TABLE IF EXISTS public.inventories;
DROP TABLE IF EXISTS public.flyway_schema_history;
DROP SEQUENCE IF EXISTS public.discount_settings_id_seq;
DROP TABLE IF EXISTS public.discount_settings;
DROP SEQUENCE IF EXISTS public.audit_logs_id_seq;
DROP TABLE IF EXISTS public.audit_logs;
-- *not* dropping schema, since initdb creates it
--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--

-- *not* creating schema, since initdb creates it


--
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON SCHEMA public IS '';


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: audit_logs; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.audit_logs (
    id bigint NOT NULL,
    event_time timestamp without time zone NOT NULL,
    username character varying(50),
    action character varying(40) NOT NULL,
    entity_name character varying(60) NOT NULL,
    entity_id character varying(60),
    details text,
    success boolean NOT NULL,
    ip_address character varying(60)
);


--
-- Name: audit_logs_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.audit_logs_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: audit_logs_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.audit_logs_id_seq OWNED BY public.audit_logs.id;


--
-- Name: discount_settings; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.discount_settings (
    id bigint NOT NULL,
    range_start timestamp without time zone NOT NULL,
    range_end timestamp without time zone NOT NULL,
    range_discount_pct numeric(5,2) NOT NULL,
    random_order_discount_pct numeric(5,2) NOT NULL,
    frequent_customer_discount_pct numeric(5,2) NOT NULL,
    frequent_customer_min_orders integer NOT NULL,
    enabled boolean DEFAULT true NOT NULL,
    created_at timestamp without time zone,
    updated_at timestamp without time zone,
    created_by character varying(50),
    updated_by character varying(50),
    CONSTRAINT chk_discount_range CHECK ((range_end > range_start))
);


--
-- Name: discount_settings_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.discount_settings_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: discount_settings_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.discount_settings_id_seq OWNED BY public.discount_settings.id;


--
-- Name: flyway_schema_history; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.flyway_schema_history (
    installed_rank integer NOT NULL,
    version character varying(50),
    description character varying(200) NOT NULL,
    type character varying(20) NOT NULL,
    script character varying(1000) NOT NULL,
    checksum integer,
    installed_by character varying(100) NOT NULL,
    installed_on timestamp without time zone DEFAULT now() NOT NULL,
    execution_time integer NOT NULL,
    success boolean NOT NULL
);


--
-- Name: inventories; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.inventories (
    id bigint NOT NULL,
    product_id bigint NOT NULL,
    quantity integer DEFAULT 0 NOT NULL,
    min_stock integer DEFAULT 0 NOT NULL,
    version bigint DEFAULT 0 NOT NULL,
    created_at timestamp without time zone,
    updated_at timestamp without time zone,
    created_by character varying(50),
    updated_by character varying(50),
    CONSTRAINT inventories_min_stock_check CHECK ((min_stock >= 0)),
    CONSTRAINT inventories_quantity_check CHECK ((quantity >= 0))
);


--
-- Name: inventories_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.inventories_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: inventories_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.inventories_id_seq OWNED BY public.inventories.id;


--
-- Name: order_items; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.order_items (
    id bigint NOT NULL,
    order_id bigint NOT NULL,
    product_id bigint NOT NULL,
    quantity integer NOT NULL,
    unit_price numeric(12,2) NOT NULL,
    line_total numeric(12,2) NOT NULL,
    CONSTRAINT order_items_quantity_check CHECK ((quantity > 0))
);


--
-- Name: order_items_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.order_items_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: order_items_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.order_items_id_seq OWNED BY public.order_items.id;


--
-- Name: orders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.orders (
    id bigint NOT NULL,
    customer_id bigint NOT NULL,
    status character varying(20) NOT NULL,
    random_order boolean DEFAULT false NOT NULL,
    subtotal numeric(12,2) NOT NULL,
    discount_percentage numeric(5,2) DEFAULT 0 NOT NULL,
    discount_amount numeric(12,2) DEFAULT 0 NOT NULL,
    total numeric(12,2) NOT NULL,
    discount_details character varying(500),
    created_at timestamp without time zone,
    updated_at timestamp without time zone,
    created_by character varying(50),
    updated_by character varying(50)
);


--
-- Name: orders_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.orders_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: orders_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.orders_id_seq OWNED BY public.orders.id;


--
-- Name: products; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.products (
    id bigint NOT NULL,
    sku character varying(40) NOT NULL,
    name character varying(150) NOT NULL,
    description character varying(1000),
    category character varying(80) NOT NULL,
    price numeric(12,2) NOT NULL,
    active boolean DEFAULT true NOT NULL,
    created_at timestamp without time zone,
    updated_at timestamp without time zone,
    created_by character varying(50),
    updated_by character varying(50),
    CONSTRAINT products_price_check CHECK ((price > (0)::numeric))
);


--
-- Name: products_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.products_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: products_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.products_id_seq OWNED BY public.products.id;


--
-- Name: refresh_tokens; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.refresh_tokens (
    id bigint NOT NULL,
    user_id bigint NOT NULL,
    token_hash character varying(64) NOT NULL,
    family_id uuid NOT NULL,
    created_at timestamp without time zone NOT NULL,
    expires_at timestamp without time zone NOT NULL,
    rotated_at timestamp without time zone,
    revoked_at timestamp without time zone
);


--
-- Name: refresh_tokens_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.refresh_tokens_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: refresh_tokens_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.refresh_tokens_id_seq OWNED BY public.refresh_tokens.id;


--
-- Name: users; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.users (
    id bigint NOT NULL,
    username character varying(50) NOT NULL,
    email character varying(120) NOT NULL,
    password character varying(100) NOT NULL,
    full_name character varying(120) NOT NULL,
    role character varying(20) NOT NULL,
    active boolean DEFAULT true NOT NULL,
    created_at timestamp without time zone,
    updated_at timestamp without time zone,
    created_by character varying(50),
    updated_by character varying(50),
    CONSTRAINT users_role_check CHECK (((role)::text = ANY (ARRAY[('ADMIN'::character varying)::text, ('CUSTOMER'::character varying)::text])))
);


--
-- Name: users_id_seq; Type: SEQUENCE; Schema: public; Owner: -
--

CREATE SEQUENCE public.users_id_seq
    START WITH 1
    INCREMENT BY 1
    NO MINVALUE
    NO MAXVALUE
    CACHE 1;


--
-- Name: users_id_seq; Type: SEQUENCE OWNED BY; Schema: public; Owner: -
--

ALTER SEQUENCE public.users_id_seq OWNED BY public.users.id;


--
-- Name: audit_logs id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_logs ALTER COLUMN id SET DEFAULT nextval('public.audit_logs_id_seq'::regclass);


--
-- Name: discount_settings id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discount_settings ALTER COLUMN id SET DEFAULT nextval('public.discount_settings_id_seq'::regclass);


--
-- Name: inventories id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventories ALTER COLUMN id SET DEFAULT nextval('public.inventories_id_seq'::regclass);


--
-- Name: order_items id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_items ALTER COLUMN id SET DEFAULT nextval('public.order_items_id_seq'::regclass);


--
-- Name: orders id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders ALTER COLUMN id SET DEFAULT nextval('public.orders_id_seq'::regclass);


--
-- Name: products id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products ALTER COLUMN id SET DEFAULT nextval('public.products_id_seq'::regclass);


--
-- Name: refresh_tokens id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.refresh_tokens ALTER COLUMN id SET DEFAULT nextval('public.refresh_tokens_id_seq'::regclass);


--
-- Name: users id; Type: DEFAULT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users ALTER COLUMN id SET DEFAULT nextval('public.users_id_seq'::regclass);


--
-- Data for Name: audit_logs; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: discount_settings; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.discount_settings (id, range_start, range_end, range_discount_pct, random_order_discount_pct, frequent_customer_discount_pct, frequent_customer_min_orders, enabled, created_at, updated_at, created_by, updated_by) VALUES (1, '2026-01-01 00:00:00', '2027-12-31 23:59:59', 10.00, 50.00, 5.00, 3, true, '2026-12-04 23:12:01.61211', '2026-12-04 23:12:11.325506', 'system', 'system');


--
-- Data for Name: flyway_schema_history; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.flyway_schema_history (installed_rank, version, description, type, script, checksum, installed_by, installed_on, execution_time, success) VALUES (1, '1', 'init schema', 'SQL', 'V1__init_schema.sql', 1272639319, 'ecommerce', '2026-12-04 23:12:01.580664', 16, true);
INSERT INTO public.flyway_schema_history (installed_rank, version, description, type, script, checksum, installed_by, installed_on, execution_time, success) VALUES (2, '2', 'seed catalog', 'SQL', 'V2__seed_catalog.sql', 747257765, 'ecommerce', '2026-12-04 23:12:01.607557', 3, true);
INSERT INTO public.flyway_schema_history (installed_rank, version, description, type, script, checksum, installed_by, installed_on, execution_time, success) VALUES (3, '3', 'refresh tokens', 'SQL', 'V3__refresh_tokens.sql', 1255655101, 'ecommerce', '2026-12-20 23:40:18.374743', 6, true);


--
-- Data for Name: inventories; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.inventories (id, product_id, quantity, min_stock, version, created_at, updated_at, created_by, updated_by) VALUES (1, 1, 15, 5, 0, '2026-12-04 23:12:01.61211', NULL, 'system', NULL);
INSERT INTO public.inventories (id, product_id, quantity, min_stock, version, created_at, updated_at, created_by, updated_by) VALUES (4, 4, 4, 5, 0, '2026-12-04 23:12:01.61211', NULL, 'system', NULL);
INSERT INTO public.inventories (id, product_id, quantity, min_stock, version, created_at, updated_at, created_by, updated_by) VALUES (8, 8, 60, 5, 0, '2026-12-04 23:12:01.61211', NULL, 'system', NULL);
INSERT INTO public.inventories (id, product_id, quantity, min_stock, version, created_at, updated_at, created_by, updated_by) VALUES (13, 13, 60, 5, 0, '2026-12-04 23:12:01.61211', NULL, 'system', NULL);
INSERT INTO public.inventories (id, product_id, quantity, min_stock, version, created_at, updated_at, created_by, updated_by) VALUES (14, 14, 0, 5, 0, '2026-12-04 23:12:01.61211', NULL, 'system', NULL);
INSERT INTO public.inventories (id, product_id, quantity, min_stock, version, created_at, updated_at, created_by, updated_by) VALUES (3, 3, 59, 5, 1, '2026-12-04 23:12:01.61211', '2026-12-04 23:12:03.603875', 'system', 'system');
INSERT INTO public.inventories (id, product_id, quantity, min_stock, version, created_at, updated_at, created_by, updated_by) VALUES (12, 12, 59, 5, 1, '2026-12-04 23:12:01.61211', '2026-12-04 23:12:03.609466', 'system', 'system');
INSERT INTO public.inventories (id, product_id, quantity, min_stock, version, created_at, updated_at, created_by, updated_by) VALUES (9, 9, 58, 5, 1, '2026-12-04 23:12:01.61211', '2026-12-04 23:12:03.614794', 'system', 'system');
INSERT INTO public.inventories (id, product_id, quantity, min_stock, version, created_at, updated_at, created_by, updated_by) VALUES (5, 5, 59, 5, 1, '2026-12-04 23:12:01.61211', '2026-12-04 23:12:03.618237', 'system', 'system');
INSERT INTO public.inventories (id, product_id, quantity, min_stock, version, created_at, updated_at, created_by, updated_by) VALUES (6, 6, 59, 5, 1, '2026-12-04 23:12:01.61211', '2026-12-04 23:12:03.619235', 'system', 'system');
INSERT INTO public.inventories (id, product_id, quantity, min_stock, version, created_at, updated_at, created_by, updated_by) VALUES (7, 7, 59, 5, 1, '2026-12-04 23:12:01.61211', '2026-12-04 23:12:03.622793', 'system', 'system');
INSERT INTO public.inventories (id, product_id, quantity, min_stock, version, created_at, updated_at, created_by, updated_by) VALUES (2, 2, 54, 5, 3, '2026-12-04 23:12:01.61211', '2026-12-04 23:12:03.625837', 'system', 'system');
INSERT INTO public.inventories (id, product_id, quantity, min_stock, version, created_at, updated_at, created_by, updated_by) VALUES (10, 10, 59, 5, 1, '2026-12-04 23:12:01.61211', '2026-12-04 23:12:03.627176', 'system', 'system');
INSERT INTO public.inventories (id, product_id, quantity, min_stock, version, created_at, updated_at, created_by, updated_by) VALUES (11, 11, 58, 5, 1, '2026-12-04 23:12:01.61211', '2026-12-04 23:12:03.630346', 'system', 'system');


--
-- Data for Name: order_items; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.order_items (id, order_id, product_id, quantity, unit_price, line_total) VALUES (1, 1, 2, 2, 89000.00, 178000.00);
INSERT INTO public.order_items (id, order_id, product_id, quantity, unit_price, line_total) VALUES (2, 1, 3, 1, 259000.00, 259000.00);
INSERT INTO public.order_items (id, order_id, product_id, quantity, unit_price, line_total) VALUES (3, 2, 12, 1, 120000.00, 120000.00);
INSERT INTO public.order_items (id, order_id, product_id, quantity, unit_price, line_total) VALUES (4, 3, 2, 1, 89000.00, 89000.00);
INSERT INTO public.order_items (id, order_id, product_id, quantity, unit_price, line_total) VALUES (5, 3, 9, 2, 79000.00, 158000.00);
INSERT INTO public.order_items (id, order_id, product_id, quantity, unit_price, line_total) VALUES (6, 4, 5, 1, 429000.00, 429000.00);
INSERT INTO public.order_items (id, order_id, product_id, quantity, unit_price, line_total) VALUES (7, 5, 6, 1, 189000.00, 189000.00);
INSERT INTO public.order_items (id, order_id, product_id, quantity, unit_price, line_total) VALUES (8, 5, 7, 1, 219000.00, 219000.00);
INSERT INTO public.order_items (id, order_id, product_id, quantity, unit_price, line_total) VALUES (9, 6, 2, 3, 89000.00, 267000.00);
INSERT INTO public.order_items (id, order_id, product_id, quantity, unit_price, line_total) VALUES (10, 7, 10, 1, 145000.00, 145000.00);
INSERT INTO public.order_items (id, order_id, product_id, quantity, unit_price, line_total) VALUES (11, 7, 11, 2, 65000.00, 130000.00);


--
-- Data for Name: orders; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.orders (id, customer_id, status, random_order, subtotal, discount_percentage, discount_amount, total, discount_details, created_at, updated_at, created_by, updated_by) VALUES (1, 2, 'PENDING', false, 437000.00, 10.00, 43700.00, 393300.00, 'RANGO_FECHAS 10%', '2026-12-04 23:12:03.598979', '2026-12-04 23:12:03.598979', 'system', 'system');
INSERT INTO public.orders (id, customer_id, status, random_order, subtotal, discount_percentage, discount_amount, total, discount_details, created_at, updated_at, created_by, updated_by) VALUES (2, 2, 'PENDING', false, 120000.00, 10.00, 12000.00, 108000.00, 'RANGO_FECHAS 10%', '2026-12-04 23:12:03.608105', '2026-12-04 23:12:03.608105', 'system', 'system');
INSERT INTO public.orders (id, customer_id, status, random_order, subtotal, discount_percentage, discount_amount, total, discount_details, created_at, updated_at, created_by, updated_by) VALUES (3, 2, 'PENDING', false, 247000.00, 10.00, 24700.00, 222300.00, 'RANGO_FECHAS 10%', '2026-12-04 23:12:03.613171', '2026-12-04 23:12:03.613171', 'system', 'system');
INSERT INTO public.orders (id, customer_id, status, random_order, subtotal, discount_percentage, discount_amount, total, discount_details, created_at, updated_at, created_by, updated_by) VALUES (4, 2, 'PENDING', false, 429000.00, 15.00, 64350.00, 364650.00, 'RANGO_FECHAS 10%; CLIENTE_FRECUENTE 5%', '2026-12-04 23:12:03.616909', '2026-12-04 23:12:03.616909', 'system', 'system');
INSERT INTO public.orders (id, customer_id, status, random_order, subtotal, discount_percentage, discount_amount, total, discount_details, created_at, updated_at, created_by, updated_by) VALUES (5, 3, 'PENDING', false, 408000.00, 10.00, 40800.00, 367200.00, 'RANGO_FECHAS 10%', '2026-12-04 23:12:03.621228', '2026-12-04 23:12:03.621228', 'system', 'system');
INSERT INTO public.orders (id, customer_id, status, random_order, subtotal, discount_percentage, discount_amount, total, discount_details, created_at, updated_at, created_by, updated_by) VALUES (6, 3, 'PENDING', false, 267000.00, 10.00, 26700.00, 240300.00, 'RANGO_FECHAS 10%', '2026-12-04 23:12:03.624681', '2026-12-04 23:12:03.624681', 'system', 'system');
INSERT INTO public.orders (id, customer_id, status, random_order, subtotal, discount_percentage, discount_amount, total, discount_details, created_at, updated_at, created_by, updated_by) VALUES (7, 4, 'PENDING', false, 275000.00, 10.00, 27500.00, 247500.00, 'RANGO_FECHAS 10%', '2026-12-04 23:12:03.628941', '2026-12-04 23:12:03.628941', 'system', 'system');


--
-- Data for Name: products; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.products (id, sku, name, description, category, price, active, created_at, updated_at, created_by, updated_by) VALUES (1, 'TEC-001', 'Portátil 14" Ryzen 7', 'Portátil 16 GB RAM, 512 GB SSD', 'Tecnología', 3299000.00, true, '2026-12-04 23:12:01.61211', NULL, 'system', NULL);
INSERT INTO public.products (id, sku, name, description, category, price, active, created_at, updated_at, created_by, updated_by) VALUES (2, 'TEC-002', 'Mouse inalámbrico', 'Mouse ergonómico 2.4 GHz', 'Tecnología', 89000.00, true, '2026-12-04 23:12:01.61211', NULL, 'system', NULL);
INSERT INTO public.products (id, sku, name, description, category, price, active, created_at, updated_at, created_by, updated_by) VALUES (3, 'TEC-003', 'Teclado mecánico', 'Switches rojos, retroiluminado', 'Tecnología', 259000.00, true, '2026-12-04 23:12:01.61211', NULL, 'system', NULL);
INSERT INTO public.products (id, sku, name, description, category, price, active, created_at, updated_at, created_by, updated_by) VALUES (4, 'TEC-004', 'Monitor 27" 4K', 'Panel IPS, HDR10', 'Tecnología', 1499000.00, true, '2026-12-04 23:12:01.61211', NULL, 'system', NULL);
INSERT INTO public.products (id, sku, name, description, category, price, active, created_at, updated_at, created_by, updated_by) VALUES (5, 'TEC-005', 'Audífonos Bluetooth', 'Cancelación de ruido activa', 'Tecnología', 429000.00, true, '2026-12-04 23:12:01.61211', NULL, 'system', NULL);
INSERT INTO public.products (id, sku, name, description, category, price, active, created_at, updated_at, created_by, updated_by) VALUES (6, 'HOG-001', 'Cafetera de goteo', 'Capacidad 12 tazas', 'Hogar', 189000.00, true, '2026-12-04 23:12:01.61211', NULL, 'system', NULL);
INSERT INTO public.products (id, sku, name, description, category, price, active, created_at, updated_at, created_by, updated_by) VALUES (7, 'HOG-002', 'Licuadora 1.5 L', 'Motor 700 W, 3 velocidades', 'Hogar', 219000.00, true, '2026-12-04 23:12:01.61211', NULL, 'system', NULL);
INSERT INTO public.products (id, sku, name, description, category, price, active, created_at, updated_at, created_by, updated_by) VALUES (8, 'HOG-003', 'Juego de sartenes', 'Antiadherentes x3', 'Hogar', 159000.00, true, '2026-12-04 23:12:01.61211', NULL, 'system', NULL);
INSERT INTO public.products (id, sku, name, description, category, price, active, created_at, updated_at, created_by, updated_by) VALUES (9, 'DEP-001', 'Balón de fútbol', 'Tamaño 5, cosido a máquina', 'Deportes', 79000.00, true, '2026-12-04 23:12:01.61211', NULL, 'system', NULL);
INSERT INTO public.products (id, sku, name, description, category, price, active, created_at, updated_at, created_by, updated_by) VALUES (10, 'DEP-002', 'Mancuernas 10 kg (par)', 'Recubrimiento de neopreno', 'Deportes', 145000.00, true, '2026-12-04 23:12:01.61211', NULL, 'system', NULL);
INSERT INTO public.products (id, sku, name, description, category, price, active, created_at, updated_at, created_by, updated_by) VALUES (11, 'DEP-003', 'Esterilla de yoga', 'TPE 6 mm antideslizante', 'Deportes', 65000.00, true, '2026-12-04 23:12:01.61211', NULL, 'system', NULL);
INSERT INTO public.products (id, sku, name, description, category, price, active, created_at, updated_at, created_by, updated_by) VALUES (12, 'LIB-001', 'Clean Code', 'Robert C. Martin', 'Libros', 120000.00, true, '2026-12-04 23:12:01.61211', NULL, 'system', NULL);
INSERT INTO public.products (id, sku, name, description, category, price, active, created_at, updated_at, created_by, updated_by) VALUES (13, 'LIB-002', 'Domain-Driven Design', 'Eric Evans', 'Libros', 180000.00, true, '2026-12-04 23:12:01.61211', NULL, 'system', NULL);
INSERT INTO public.products (id, sku, name, description, category, price, active, created_at, updated_at, created_by, updated_by) VALUES (14, 'LIB-003', 'Refactoring (descontinuado)', 'Edición anterior, ya no se comercializa', 'Libros', 99000.00, false, '2026-12-04 23:12:01.61211', NULL, 'system', NULL);


--
-- Data for Name: refresh_tokens; Type: TABLE DATA; Schema: public; Owner: -
--



--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: -
--

INSERT INTO public.users (id, username, email, password, full_name, role, active, created_at, updated_at, created_by, updated_by) VALUES (1, 'admin', 'admin@ecommerce.com', '$2a$10$njXjuR3hZnBzT.Iuwmh4Gud3rWx5fU1tk8I/E6PbeqNsFISZHJO6e', 'Administrador General', 'ADMIN', true, '2026-12-04 23:12:03.33435', '2026-12-04 23:12:03.33435', 'system', 'system');
INSERT INTO public.users (id, username, email, password, full_name, role, active, created_at, updated_at, created_by, updated_by) VALUES (2, 'ana.gomez', 'ana.gomez@correo.com', '$2a$10$9EGEszqs8yLpeH7m/.7nluS2JKFrSEonnm8NiIRj6dWYxSzO3CRBa', 'Ana Gómez', 'CUSTOMER', true, '2026-12-04 23:12:03.394539', '2026-12-04 23:12:03.394539', 'system', 'system');
INSERT INTO public.users (id, username, email, password, full_name, role, active, created_at, updated_at, created_by, updated_by) VALUES (3, 'carlos.ruiz', 'carlos.ruiz@correo.com', '$2a$10$XSzdeUWZ5RxkWAyymHpcB.xk7Ri5GyWtoyCoNTc3PVDIYJnj24Bbq', 'Carlos Ruiz', 'CUSTOMER', true, '2026-12-04 23:12:03.446199', '2026-12-04 23:12:03.446199', 'system', 'system');
INSERT INTO public.users (id, username, email, password, full_name, role, active, created_at, updated_at, created_by, updated_by) VALUES (4, 'laura.diaz', 'laura.diaz@correo.com', '$2a$10$VwJghIx9gxeQgL96WtAh8u6Ghww7DI3YA/ICwmQ4pKm.g2nWd89RC', 'Laura Díaz', 'CUSTOMER', true, '2026-12-04 23:12:03.497784', '2026-12-04 23:12:03.497784', 'system', 'system');
INSERT INTO public.users (id, username, email, password, full_name, role, active, created_at, updated_at, created_by, updated_by) VALUES (5, 'pedro.mora', 'pedro.mora@correo.com', '$2a$10$/i9NwJz9YGFC095jd5Z3QenjNS1KW4Eb3nIhAT8lmqgK8j5Cihz0S', 'Pedro Mora', 'CUSTOMER', true, '2026-12-04 23:12:03.549216', '2026-12-04 23:12:03.549216', 'system', 'system');


--
-- Name: audit_logs_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.audit_logs_id_seq', 1, false);


--
-- Name: discount_settings_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.discount_settings_id_seq', 1, true);


--
-- Name: inventories_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.inventories_id_seq', 14, true);


--
-- Name: order_items_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.order_items_id_seq', 11, true);


--
-- Name: orders_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.orders_id_seq', 7, true);


--
-- Name: products_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.products_id_seq', 14, true);


--
-- Name: refresh_tokens_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.refresh_tokens_id_seq', 1, false);


--
-- Name: users_id_seq; Type: SEQUENCE SET; Schema: public; Owner: -
--

SELECT pg_catalog.setval('public.users_id_seq', 5, true);


--
-- Name: audit_logs audit_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_pkey PRIMARY KEY (id);


--
-- Name: discount_settings discount_settings_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.discount_settings
    ADD CONSTRAINT discount_settings_pkey PRIMARY KEY (id);


--
-- Name: flyway_schema_history flyway_schema_history_pk; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.flyway_schema_history
    ADD CONSTRAINT flyway_schema_history_pk PRIMARY KEY (installed_rank);


--
-- Name: inventories inventories_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventories
    ADD CONSTRAINT inventories_pkey PRIMARY KEY (id);


--
-- Name: inventories inventories_product_id_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventories
    ADD CONSTRAINT inventories_product_id_key UNIQUE (product_id);


--
-- Name: order_items order_items_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT order_items_pkey PRIMARY KEY (id);


--
-- Name: orders orders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_pkey PRIMARY KEY (id);


--
-- Name: products products_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_pkey PRIMARY KEY (id);


--
-- Name: products products_sku_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.products
    ADD CONSTRAINT products_sku_key UNIQUE (sku);


--
-- Name: refresh_tokens refresh_tokens_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.refresh_tokens
    ADD CONSTRAINT refresh_tokens_pkey PRIMARY KEY (id);


--
-- Name: refresh_tokens refresh_tokens_token_hash_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.refresh_tokens
    ADD CONSTRAINT refresh_tokens_token_hash_key UNIQUE (token_hash);


--
-- Name: users users_email_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_email_key UNIQUE (email);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: users users_username_key; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_username_key UNIQUE (username);


--
-- Name: flyway_schema_history_s_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX flyway_schema_history_s_idx ON public.flyway_schema_history USING btree (success);


--
-- Name: idx_audit_entity; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_audit_entity ON public.audit_logs USING btree (entity_name, entity_id);


--
-- Name: idx_audit_event_time; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_audit_event_time ON public.audit_logs USING btree (event_time DESC);


--
-- Name: idx_audit_username; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_audit_username ON public.audit_logs USING btree (username);


--
-- Name: idx_order_items_order; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_order_items_order ON public.order_items USING btree (order_id);


--
-- Name: idx_order_items_product; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_order_items_product ON public.order_items USING btree (product_id);


--
-- Name: idx_orders_created_at; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_orders_created_at ON public.orders USING btree (created_at);


--
-- Name: idx_orders_customer; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_orders_customer ON public.orders USING btree (customer_id);


--
-- Name: idx_orders_status; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_orders_status ON public.orders USING btree (status);


--
-- Name: idx_products_active; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_products_active ON public.products USING btree (active);


--
-- Name: idx_products_category; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_products_category ON public.products USING btree (category);


--
-- Name: idx_products_name; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_products_name ON public.products USING btree (lower((name)::text));


--
-- Name: idx_refresh_tokens_family; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_refresh_tokens_family ON public.refresh_tokens USING btree (family_id);


--
-- Name: idx_refresh_tokens_user; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX idx_refresh_tokens_user ON public.refresh_tokens USING btree (user_id);


--
-- Name: inventories inventories_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.inventories
    ADD CONSTRAINT inventories_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id) ON DELETE CASCADE;


--
-- Name: order_items order_items_order_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT order_items_order_id_fkey FOREIGN KEY (order_id) REFERENCES public.orders(id) ON DELETE CASCADE;


--
-- Name: order_items order_items_product_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.order_items
    ADD CONSTRAINT order_items_product_id_fkey FOREIGN KEY (product_id) REFERENCES public.products(id);


--
-- Name: orders orders_customer_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_customer_id_fkey FOREIGN KEY (customer_id) REFERENCES public.users(id);


--
-- Name: refresh_tokens refresh_tokens_user_id_fkey; Type: FK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.refresh_tokens
    ADD CONSTRAINT refresh_tokens_user_id_fkey FOREIGN KEY (user_id) REFERENCES public.users(id) ON DELETE CASCADE;


--
-- PostgreSQL database dump complete
--



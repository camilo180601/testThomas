-- Catálogo de ejemplo y configuración inicial de descuentos.
-- Los usuarios se crean desde DataInitializer para cifrar las contraseñas con BCrypt.

INSERT INTO products (sku, name, description, category, price, active, created_at, created_by) VALUES
('TEC-001', 'Portátil 14" Ryzen 7',        'Portátil 16 GB RAM, 512 GB SSD',        'Tecnología', 3299000.00, TRUE,  NOW(), 'system'),
('TEC-002', 'Mouse inalámbrico',           'Mouse ergonómico 2.4 GHz',               'Tecnología',   89000.00, TRUE,  NOW(), 'system'),
('TEC-003', 'Teclado mecánico',            'Switches rojos, retroiluminado',         'Tecnología',  259000.00, TRUE,  NOW(), 'system'),
('TEC-004', 'Monitor 27" 4K',              'Panel IPS, HDR10',                       'Tecnología', 1499000.00, TRUE,  NOW(), 'system'),
('TEC-005', 'Audífonos Bluetooth',         'Cancelación de ruido activa',            'Tecnología',  429000.00, TRUE,  NOW(), 'system'),
('HOG-001', 'Cafetera de goteo',           'Capacidad 12 tazas',                     'Hogar',       189000.00, TRUE,  NOW(), 'system'),
('HOG-002', 'Licuadora 1.5 L',             'Motor 700 W, 3 velocidades',             'Hogar',       219000.00, TRUE,  NOW(), 'system'),
('HOG-003', 'Juego de sartenes',           'Antiadherentes x3',                      'Hogar',       159000.00, TRUE,  NOW(), 'system'),
('DEP-001', 'Balón de fútbol',             'Tamaño 5, cosido a máquina',             'Deportes',     79000.00, TRUE,  NOW(), 'system'),
('DEP-002', 'Mancuernas 10 kg (par)',      'Recubrimiento de neopreno',              'Deportes',    145000.00, TRUE,  NOW(), 'system'),
('DEP-003', 'Esterilla de yoga',           'TPE 6 mm antideslizante',                'Deportes',     65000.00, TRUE,  NOW(), 'system'),
('LIB-001', 'Clean Code',                  'Robert C. Martin',                       'Libros',      120000.00, TRUE,  NOW(), 'system'),
('LIB-002', 'Domain-Driven Design',        'Eric Evans',                             'Libros',      180000.00, TRUE,  NOW(), 'system'),
('LIB-003', 'Refactoring (descontinuado)', 'Edición anterior, ya no se comercializa', 'Libros',      99000.00, FALSE, NOW(), 'system');

INSERT INTO inventories (product_id, quantity, min_stock, created_at, created_by)
SELECT id,
       CASE sku WHEN 'TEC-004' THEN 4 WHEN 'LIB-003' THEN 0 WHEN 'TEC-001' THEN 15 ELSE 60 END,
       5, NOW(), 'system'
FROM products;

-- Promoción vigente por defecto: desde ayer y por 30 días
INSERT INTO discount_settings (range_start, range_end, range_discount_pct, random_order_discount_pct,
                               frequent_customer_discount_pct, frequent_customer_min_orders, enabled,
                               created_at, created_by)
VALUES (date_trunc('day', NOW()) - INTERVAL '1 day', date_trunc('day', NOW()) + INTERVAL '30 days',
        10.00, 50.00, 5.00, 3, TRUE, NOW(), 'system');

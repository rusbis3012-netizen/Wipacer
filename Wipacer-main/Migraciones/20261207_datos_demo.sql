USE bd_wipacer;

INSERT IGNORE INTO clientes (
    tipo_documento, numero_documento, nombre_razon_social, telefono, correo, direccion
) VALUES
    ('CC', 'DEMO-CC-001', 'Cliente Demo Uno', NULL, 'cliente1@example.invalid', 'Dirección de prueba 1'),
    ('NIT', 'DEMO-NIT-002', 'Comercial Demo Dos S.A.S.', NULL, 'cliente2@example.invalid', 'Dirección de prueba 2'),
    ('CC', 'DEMO-CC-003', 'Cliente Demo Tres', NULL, 'cliente3@example.invalid', 'Dirección de prueba 3');

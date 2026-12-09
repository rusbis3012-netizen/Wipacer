USE bd_wipacer;

ALTER TABLE usuarios
    ADD COLUMN id_empresa INT NULL AFTER id_usuario,
    ADD COLUMN telefono VARCHAR(20) NULL,
    ADD COLUMN direccion VARCHAR(150) NULL,
    ADD COLUMN documento VARCHAR(30) NULL,
    ADD INDEX idx_usuarios_id_empresa (id_empresa),
    ADD CONSTRAINT fk_usuarios_empresa
        FOREIGN KEY (id_empresa) REFERENCES empresa(IdEmpresa)
        ON UPDATE CASCADE ON DELETE RESTRICT;

INSERT IGNORE INTO roles (nombre_rol, descripcion) VALUES
    ('Administrador', 'Acceso total a todos los módulos del sistema'),
    ('Empleado', 'Acceso operativo a ventas, inventario y servicios');

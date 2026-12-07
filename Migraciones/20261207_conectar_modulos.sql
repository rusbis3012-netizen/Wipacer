USE bd_wipacer;

CREATE TABLE IF NOT EXISTS movimientos_bodega (
    id_movimiento INT AUTO_INCREMENT PRIMARY KEY,
    id_producto INT NOT NULL,
    id_bodega INT NOT NULL,
    id_bodega_destino INT NULL,
    id_usuario INT NULL,
    tipo ENUM('CARGUE', 'DESCARGUE', 'TRASLADO') NOT NULL,
    cantidad INT NOT NULL,
    vehiculo_guia VARCHAR(100) NULL,
    estado VARCHAR(30) NOT NULL DEFAULT 'Completado',
    fecha_movimiento TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_mov_bodega_producto FOREIGN KEY (id_producto)
        REFERENCES productos(id_producto) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_mov_bodega_origen FOREIGN KEY (id_bodega)
        REFERENCES bodegas(id_bodega) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_mov_bodega_destino FOREIGN KEY (id_bodega_destino)
        REFERENCES bodegas(id_bodega) ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_mov_bodega_usuario FOREIGN KEY (id_usuario)
        REFERENCES usuarios(id_usuario) ON UPDATE CASCADE ON DELETE SET NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS documentos (
    id_documento INT AUTO_INCREMENT PRIMARY KEY,
    codigo_documento VARCHAR(50) NOT NULL UNIQUE,
    titulo VARCHAR(150) NOT NULL,
    tipo_documento ENUM('Manual', 'Contrato', 'Reporte', 'Certificado', 'Otro') DEFAULT 'Otro',
    categoria VARCHAR(60) NOT NULL,
    responsable VARCHAR(150) NOT NULL,
    fecha_emision DATE NOT NULL,
    fecha_vencimiento DATE NULL,
    estado ENUM('Vigente', 'Por renovar', 'En revisión', 'Archivado') DEFAULT 'Vigente',
    notas TEXT NULL,
    ruta_archivo VARCHAR(255) NULL,
    id_usuario_subida INT NOT NULL,
    fecha_subida TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT fk_documentos_usuario FOREIGN KEY (id_usuario_subida)
        REFERENCES usuarios(id_usuario) ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

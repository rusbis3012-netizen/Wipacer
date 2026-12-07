-- --------------------------------------------------------
-- Host:                         127.0.0.1
-- Versión del servidor:         8.4.3 - MySQL Community Server - GPL
-- SO del servidor:              Win64
-- HeidiSQL Versión:             12.8.0.6908
-- --------------------------------------------------------

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET NAMES utf8 */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

-- Volcando estructura para tabla wipacer.bodega
CREATE TABLE IF NOT EXISTS `bodega` (
  `IdBodega` int NOT NULL AUTO_INCREMENT,
  `IdEmpresa` int NOT NULL DEFAULT '1',
  `Nombre` varchar(150) NOT NULL,
  `Direccion` varchar(200) DEFAULT NULL,
  `Responsable` varchar(150) DEFAULT NULL,
  `Estado` enum('Activo','Inactivo') DEFAULT 'Activo',
  PRIMARY KEY (`IdBodega`),
  KEY `idx_bodega_empresa` (`IdEmpresa`),
  CONSTRAINT `fk_bodega_empresa` FOREIGN KEY (`IdEmpresa`) REFERENCES `empresa` (`IdEmpresa`) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Volcando datos para la tabla wipacer.bodega: ~0 rows (aproximadamente)
DELETE FROM `bodega`;

-- Volcando estructura para tabla wipacer.categoria
CREATE TABLE IF NOT EXISTS `categoria` (
  `IdCategoria` int NOT NULL AUTO_INCREMENT,
  `IdEmpresa` int NOT NULL DEFAULT '1',
  `Nombre` varchar(100) NOT NULL,
  `Descripcion` varchar(255) DEFAULT NULL,
  `Estado` enum('Activo','Inactivo') DEFAULT 'Activo',
  PRIMARY KEY (`IdCategoria`),
  UNIQUE KEY `uk_categoria_empresa_nombre` (`IdEmpresa`,`Nombre`),
  CONSTRAINT `fk_categoria_empresa` FOREIGN KEY (`IdEmpresa`) REFERENCES `empresa` (`IdEmpresa`) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Volcando datos para la tabla wipacer.categoria: ~0 rows (aproximadamente)
DELETE FROM `categoria`;

-- Volcando estructura para tabla wipacer.empleado
CREATE TABLE IF NOT EXISTS `empleado` (
  `IdEmpleado` int NOT NULL AUTO_INCREMENT,
  `IdEmpresa` int NOT NULL DEFAULT '1',
  `IdUsuario` int DEFAULT NULL,
  `Documento` varchar(30) NOT NULL,
  `Nombre` varchar(100) NOT NULL,
  `Apellido` varchar(100) NOT NULL,
  `Cargo` varchar(100) DEFAULT 'Operativo',
  `Telefono` varchar(20) DEFAULT NULL,
  `Correo` varchar(150) DEFAULT NULL,
  `FechaIngreso` date NOT NULL,
  `Salario` decimal(12,2) NOT NULL DEFAULT '0.00',
  `Estado` enum('Activo','Inactivo','Retirado') DEFAULT 'Activo',
  PRIMARY KEY (`IdEmpleado`),
  UNIQUE KEY `uk_empleado_empresa_doc` (`IdEmpresa`,`Documento`),
  UNIQUE KEY `uk_empleado_usuario` (`IdUsuario`),
  CONSTRAINT `fk_empleado_empresa` FOREIGN KEY (`IdEmpresa`) REFERENCES `empresa` (`IdEmpresa`) ON UPDATE CASCADE,
  CONSTRAINT `fk_empleado_usuario` FOREIGN KEY (`IdUsuario`) REFERENCES `usuario` (`IdUsuario`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Volcando datos para la tabla wipacer.empleado: ~0 rows (aproximadamente)
DELETE FROM `empleado`;

-- Volcando estructura para tabla wipacer.empresa
CREATE TABLE IF NOT EXISTS `empresa` (
  `IdEmpresa` int NOT NULL AUTO_INCREMENT,
  `NombreEmpresa` varchar(150) NOT NULL,
  `NIT` varchar(30) NOT NULL,
  `Telefono` varchar(20) DEFAULT NULL,
  `Correo` varchar(100) DEFAULT NULL,
  `Direccion` varchar(200) DEFAULT NULL,
  `Ciudad` varchar(100) DEFAULT NULL,
  `Logo` varchar(255) DEFAULT NULL,
  `Estado` enum('Activo','Inactivo') DEFAULT 'Activo',
  `FechaRegistro` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`IdEmpresa`),
  UNIQUE KEY `uk_empresa_nit` (`NIT`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Volcando datos para la tabla wipacer.empresa: ~1 rows (aproximadamente)
DELETE FROM `empresa`;
INSERT INTO `empresa` (`IdEmpresa`, `NombreEmpresa`, `NIT`, `Telefono`, `Correo`, `Direccion`, `Ciudad`, `Logo`, `Estado`, `FechaRegistro`) VALUES
	(1, 'permoda', '7217553', '3246918514', 'prueba@gmail.com', 'cra 16', 'duitama ', NULL, 'Activo', '2026-12-07 10:07:04');

-- Volcando estructura para tabla wipacer.inventario
CREATE TABLE IF NOT EXISTS `inventario` (
  `IdInventario` int NOT NULL AUTO_INCREMENT,
  `IdProducto` int NOT NULL,
  `IdBodega` int NOT NULL,
  `CantidadDisponible` int NOT NULL DEFAULT '0',
  `CantidadMinima` int NOT NULL DEFAULT '0',
  `CantidadMaxima` int NOT NULL DEFAULT '0',
  `FechaActualizacion` datetime DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`IdInventario`),
  UNIQUE KEY `uk_inventario_prod_bodega` (`IdProducto`,`IdBodega`),
  KEY `idx_inventario_bodega` (`IdBodega`),
  CONSTRAINT `fk_inventario_bodega` FOREIGN KEY (`IdBodega`) REFERENCES `bodega` (`IdBodega`) ON UPDATE CASCADE,
  CONSTRAINT `fk_inventario_producto` FOREIGN KEY (`IdProducto`) REFERENCES `producto` (`IdProducto`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Volcando datos para la tabla wipacer.inventario: ~0 rows (aproximadamente)
DELETE FROM `inventario`;

-- Volcando estructura para tabla wipacer.permiso
CREATE TABLE IF NOT EXISTS `permiso` (
  `IdPermiso` int NOT NULL AUTO_INCREMENT,
  `NombrePermiso` varchar(100) NOT NULL,
  `Modulo` varchar(100) NOT NULL,
  `Accion` varchar(50) NOT NULL,
  `Descripcion` varchar(255) DEFAULT NULL,
  PRIMARY KEY (`IdPermiso`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Volcando datos para la tabla wipacer.permiso: ~0 rows (aproximadamente)
DELETE FROM `permiso`;

-- Volcando estructura para tabla wipacer.producto
CREATE TABLE IF NOT EXISTS `producto` (
  `IdProducto` int NOT NULL AUTO_INCREMENT,
  `IdEmpresa` int NOT NULL DEFAULT '1',
  `IdCategoria` int NOT NULL,
  `Codigo` varchar(50) NOT NULL,
  `Nombre` varchar(150) NOT NULL,
  `Descripcion` text,
  `PrecioCompra` decimal(12,2) NOT NULL DEFAULT '0.00',
  `PrecioVenta` decimal(12,2) NOT NULL DEFAULT '0.00',
  `StockMinimo` int NOT NULL DEFAULT '0',
  `Estado` enum('Activo','Inactivo') DEFAULT 'Activo',
  `FechaRegistro` datetime DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`IdProducto`),
  UNIQUE KEY `uk_producto_empresa_codigo` (`IdEmpresa`,`Codigo`),
  KEY `idx_producto_categoria` (`IdCategoria`),
  CONSTRAINT `fk_producto_categoria` FOREIGN KEY (`IdCategoria`) REFERENCES `categoria` (`IdCategoria`) ON UPDATE CASCADE,
  CONSTRAINT `fk_producto_empresa` FOREIGN KEY (`IdEmpresa`) REFERENCES `empresa` (`IdEmpresa`) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Volcando datos para la tabla wipacer.producto: ~0 rows (aproximadamente)
DELETE FROM `producto`;

-- Volcando estructura para tabla wipacer.rol
CREATE TABLE IF NOT EXISTS `rol` (
  `IdRol` int NOT NULL AUTO_INCREMENT,
  `NombreRol` varchar(100) NOT NULL,
  `Descripcion` varchar(255) DEFAULT NULL,
  PRIMARY KEY (`IdRol`),
  UNIQUE KEY `uk_rol_nombre` (`NombreRol`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Volcando datos para la tabla wipacer.rol: ~0 rows (aproximadamente)
DELETE FROM `rol`;

-- Volcando estructura para tabla wipacer.rolpermiso
CREATE TABLE IF NOT EXISTS `rolpermiso` (
  `IdRol` int NOT NULL,
  `IdPermiso` int NOT NULL,
  PRIMARY KEY (`IdRol`,`IdPermiso`),
  KEY `idx_rolpermiso_permiso` (`IdPermiso`),
  CONSTRAINT `fk_rolpermiso_permiso` FOREIGN KEY (`IdPermiso`) REFERENCES `permiso` (`IdPermiso`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_rolpermiso_rol` FOREIGN KEY (`IdRol`) REFERENCES `rol` (`IdRol`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Volcando datos para la tabla wipacer.rolpermiso: ~0 rows (aproximadamente)
DELETE FROM `rolpermiso`;

-- Volcando estructura para tabla wipacer.usuario
CREATE TABLE IF NOT EXISTS `usuario` (
  `IdUsuario` int NOT NULL AUTO_INCREMENT,
  `IdEmpresa` int NOT NULL DEFAULT '1',
  `Nombre` varchar(100) NOT NULL,
  `Apellido` varchar(100) NOT NULL,
  `Correo` varchar(150) NOT NULL,
  `PasswordHash` varchar(255) NOT NULL,
  `Telefono` varchar(20) DEFAULT NULL,
  `Estado` enum('Activo','Inactivo','Bloqueado') DEFAULT 'Activo',
  `FechaRegistro` datetime DEFAULT CURRENT_TIMESTAMP,
  `UltimoAcceso` datetime DEFAULT NULL,
  PRIMARY KEY (`IdUsuario`),
  UNIQUE KEY `uk_usuario_correo` (`Correo`),
  KEY `idx_usuario_empresa` (`IdEmpresa`),
  CONSTRAINT `fk_usuario_empresa` FOREIGN KEY (`IdEmpresa`) REFERENCES `empresa` (`IdEmpresa`) ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Volcando datos para la tabla wipacer.usuario: ~0 rows (aproximadamente)
DELETE FROM `usuario`;

-- Volcando estructura para tabla wipacer.usuariorol
CREATE TABLE IF NOT EXISTS `usuariorol` (
  `IdUsuario` int NOT NULL,
  `IdRol` int NOT NULL,
  PRIMARY KEY (`IdUsuario`,`IdRol`),
  KEY `idx_usuariorol_rol` (`IdRol`),
  CONSTRAINT `fk_usuariorol_rol` FOREIGN KEY (`IdRol`) REFERENCES `rol` (`IdRol`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_usuariorol_usuario` FOREIGN KEY (`IdUsuario`) REFERENCES `usuario` (`IdUsuario`) ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

-- Volcando datos para la tabla wipacer.usuariorol: ~0 rows (aproximadamente)
DELETE FROM `usuariorol`;

/*!40103 SET TIME_ZONE=IFNULL(@OLD_TIME_ZONE, 'system') */;
/*!40101 SET SQL_MODE=IFNULL(@OLD_SQL_MODE, '') */;
/*!40014 SET FOREIGN_KEY_CHECKS=IFNULL(@OLD_FOREIGN_KEY_CHECKS, 1) */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40111 SET SQL_NOTES=IFNULL(@OLD_SQL_NOTES, 1) */;

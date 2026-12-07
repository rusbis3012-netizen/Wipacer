<?php

require_once __DIR__ . "/../Config/Conexion.php";

class Facturacion
{
    private $conexion;

    public function __construct()
    {
        $this->conexion = (new Conexion())->conectar();
    }

    public function obtenerDatos()
    {
        $ventas = $this->conexion->query("
            SELECT
                v.id_venta,
                v.numero_venta,
                v.fecha_venta,
                v.subtotal,
                v.impuesto,
                v.total,
                v.metodo_pago,
                COALESCE(c.nombre_razon_social, 'Cliente no registrado') AS cliente
            FROM ventas v
            LEFT JOIN clientes c ON c.id_cliente = v.id_cliente
            LEFT JOIN facturas f ON f.id_venta = v.id_venta
            WHERE v.estado = 'Completada' AND f.id_factura IS NULL
            ORDER BY v.fecha_venta DESC, v.id_venta DESC
        ")->fetchAll();

        $facturas = $this->conexion->query("
            SELECT
                f.id_factura,
                f.numero_factura,
                f.id_venta,
                f.fecha_emision,
                f.estado_dian,
                f.observaciones,
                v.numero_venta,
                v.total,
                v.metodo_pago,
                COALESCE(c.nombre_razon_social, 'Cliente no registrado') AS cliente,
                c.tipo_documento,
                c.numero_documento
            FROM facturas f
            INNER JOIN ventas v ON v.id_venta = f.id_venta
            LEFT JOIN clientes c ON c.id_cliente = v.id_cliente
            ORDER BY f.fecha_emision DESC, f.id_factura DESC
        ")->fetchAll();

        return [
            "ventasDisponibles" => $ventas,
            "facturas" => $facturas
        ];
    }

    public function obtenerDetalleVenta($idVenta)
    {
        $consultaVenta = $this->conexion->prepare("
            SELECT
                v.id_venta,
                v.numero_venta,
                v.fecha_venta,
                v.subtotal,
                v.impuesto,
                v.total,
                v.metodo_pago,
                v.estado,
                c.nombre_razon_social AS cliente,
                c.tipo_documento,
                c.numero_documento,
                c.telefono,
                c.correo,
                c.direccion
            FROM ventas v
            LEFT JOIN clientes c ON c.id_cliente = v.id_cliente
            WHERE v.id_venta = :idVenta
        ");
        $consultaVenta->execute([":idVenta" => $idVenta]);
        $venta = $consultaVenta->fetch();

        if (!$venta) {
            throw new OutOfBoundsException("La venta seleccionada no existe");
        }
        if ($venta["estado"] !== "Completada") {
            throw new DomainException("Solo se pueden facturar ventas completadas");
        }

        $consultaDetalles = $this->conexion->prepare("
            SELECT
                d.id_detalle,
                COALESCE(p.codigo_sku, s.codigo_servicio, CONCAT('ITEM-', d.id_detalle)) AS codigo,
                COALESCE(p.nombre_producto, s.nombre_servicio, 'Concepto') AS descripcion,
                d.cantidad,
                d.precio_unitario,
                d.subtotal_linea
            FROM detalle_ventas d
            LEFT JOIN productos p ON p.id_producto = d.id_producto
            LEFT JOIN servicios s ON s.id_servicio = d.id_servicio
            WHERE d.id_venta = :idVenta
            ORDER BY d.id_detalle ASC
        ");
        $consultaDetalles->execute([":idVenta" => $idVenta]);
        $venta["detalles"] = $consultaDetalles->fetchAll();

        if (!$venta["detalles"]) {
            throw new DomainException("La venta no tiene conceptos para facturar");
        }

        return $venta;
    }

    public function crearFactura($idVenta, $observaciones)
    {
        $this->conexion->beginTransaction();

        try {
            $consultaVenta = $this->conexion->prepare("
                SELECT id_venta, id_cliente, estado
                FROM ventas
                WHERE id_venta = :idVenta
                FOR UPDATE
            ");
            $consultaVenta->execute([":idVenta" => $idVenta]);
            $venta = $consultaVenta->fetch();

            if (!$venta) {
                throw new OutOfBoundsException("La venta seleccionada no existe");
            }
            if ($venta["estado"] !== "Completada") {
                throw new DomainException("Solo se pueden facturar ventas completadas");
            }
            if (empty($venta["id_cliente"])) {
                throw new DomainException("La venta debe tener un cliente asociado");
            }

            $consultaFactura = $this->conexion->prepare("
                SELECT numero_factura FROM facturas WHERE id_venta = :idVenta
            ");
            $consultaFactura->execute([":idVenta" => $idVenta]);
            if ($consultaFactura->fetchColumn()) {
                throw new DomainException("Esta venta ya tiene una factura emitida");
            }

            $consultaDetalles = $this->conexion->prepare("
                SELECT COUNT(*) FROM detalle_ventas WHERE id_venta = :idVenta
            ");
            $consultaDetalles->execute([":idVenta" => $idVenta]);
            if ((int) $consultaDetalles->fetchColumn() === 0) {
                throw new DomainException("La venta no tiene conceptos para facturar");
            }

            $numeroFactura = "FAC-" . str_pad((string) $idVenta, 6, "0", STR_PAD_LEFT);
            $insertar = $this->conexion->prepare("
                INSERT INTO facturas (numero_factura, id_venta, estado_dian, observaciones)
                VALUES (:numero, :idVenta, 'Emitida', :observaciones)
            ");
            $insertar->execute([
                ":numero" => $numeroFactura,
                ":idVenta" => $idVenta,
                ":observaciones" => $observaciones !== "" ? $observaciones : null
            ]);

            $idFactura = (int) $this->conexion->lastInsertId();
            $this->conexion->commit();

            return [
                "id_factura" => $idFactura,
                "numero_factura" => $numeroFactura
            ];
        } catch (Throwable $error) {
            if ($this->conexion->inTransaction()) {
                $this->conexion->rollBack();
            }
            throw $error;
        }
    }
}

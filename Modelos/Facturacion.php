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

    public function obtenerFacturaParaEditar($idFactura)
    {
        $consultaFactura = $this->conexion->prepare("
            SELECT
                f.id_factura,
                f.numero_factura,
                f.id_venta,
                f.fecha_emision,
                f.estado_dian,
                f.observaciones,
                v.id_cliente,
                v.subtotal,
                v.impuesto,
                v.total,
                v.metodo_pago,
                COALESCE(c.nombre_razon_social, 'Cliente no registrado') AS cliente
            FROM facturas f
            INNER JOIN ventas v ON v.id_venta = f.id_venta
            LEFT JOIN clientes c ON c.id_cliente = v.id_cliente
            WHERE f.id_factura = :id
        ");
        $consultaFactura->execute([":id" => $idFactura]);
        $factura = $consultaFactura->fetch();
        if (!$factura) {
            throw new OutOfBoundsException("La factura seleccionada no existe");
        }

        $consultaDetalles = $this->conexion->prepare("
            SELECT
                d.id_detalle,
                d.id_producto,
                d.id_servicio,
                d.cantidad,
                d.precio_unitario,
                d.subtotal_linea,
                COALESCE(p.codigo_sku, s.codigo_servicio, CONCAT('ITEM-', d.id_detalle)) AS codigo,
                COALESCE(p.nombre_producto, s.nombre_servicio, 'Concepto') AS descripcion,
                p.stock_actual AS stock
            FROM detalle_ventas d
            LEFT JOIN productos p ON p.id_producto = d.id_producto
            LEFT JOIN servicios s ON s.id_servicio = d.id_servicio
            WHERE d.id_venta = :venta
            ORDER BY d.id_detalle
        ");
        $consultaDetalles->execute([":venta" => $factura["id_venta"]]);
        $factura["detalles"] = $consultaDetalles->fetchAll();

        $ventas = $this->conexion->prepare("
            SELECT
                v.id_venta,
                v.numero_venta,
                v.id_cliente,
                v.subtotal,
                v.impuesto,
                v.total,
                v.metodo_pago,
                COALESCE(c.nombre_razon_social, 'Cliente no registrado') AS cliente
            FROM ventas v
            LEFT JOIN clientes c ON c.id_cliente = v.id_cliente
            LEFT JOIN facturas f ON f.id_venta = v.id_venta
            WHERE v.estado = 'Completada'
                AND (f.id_factura IS NULL OR f.id_factura = :factura)
            ORDER BY v.fecha_venta DESC, v.id_venta DESC
        ");
        $ventas->execute([":factura" => $idFactura]);

        return [
            "factura" => $factura,
            "ventas" => $ventas->fetchAll(),
            "clientes" => $this->conexion->query("
                SELECT id_cliente, nombre_razon_social AS nombre
                FROM clientes
                ORDER BY nombre_razon_social
            ")->fetchAll(),
            "productos" => $this->conexion->query("
                SELECT id_producto, codigo_sku, nombre_producto, precio_venta, stock_actual, estado
                FROM productos
                WHERE estado <> 'Descontinuado'
                ORDER BY nombre_producto
            ")->fetchAll()
        ];
    }

    public function obtenerDetalleVenta($idVenta)
    {
        $consultaVenta = $this->conexion->prepare("
            SELECT
                v.id_venta,
                v.numero_venta,
                v.id_cliente,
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
                d.id_producto,
                d.id_servicio,
                COALESCE(p.codigo_sku, s.codigo_servicio, CONCAT('ITEM-', d.id_detalle)) AS codigo,
                COALESCE(p.nombre_producto, s.nombre_servicio, 'Concepto') AS descripcion,
                d.cantidad,
                d.precio_unitario,
                d.subtotal_linea,
                p.stock_actual AS stock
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

    public function actualizarFacturaCompleta($idFactura, array $datos, $idUsuario)
    {
        $numero = trim((string) ($datos["numero_factura"] ?? ""));
        $fecha = $datos["fecha_emision"] ?? "";
        $idVenta = filter_var($datos["id_venta"] ?? null, FILTER_VALIDATE_INT);
        $idCliente = filter_var($datos["id_cliente"] ?? null, FILTER_VALIDATE_INT);
        $metodo = $datos["metodo_pago"] ?? "";
        $estado = $datos["estado_dian"] ?? "";
        $observaciones = $datos["observaciones"] ?? "";
        $impuesto = $datos["impuesto"] ?? null;
        $detalles = $datos["detalles"] ?? null;
        $estados = ["Emitida", "Anulada"];
        $metodos = ["Efectivo", "Transferencia", "Tarjeta", "Otro"];
        $fechaValidada = is_string($fecha)
            ? DateTime::createFromFormat("!Y-m-d", $fecha)
            : false;

        if ($numero === "" || strlen($numero) > 50 ||
            $idVenta === false || $idVenta <= 0 ||
            $idCliente === false || $idCliente <= 0 ||
            !$fechaValidada || $fechaValidada->format("Y-m-d") !== $fecha ||
            !in_array($metodo, $metodos, true) ||
            !in_array($estado, $estados, true) ||
            !is_string($observaciones) ||
            (function_exists("mb_strlen") ? mb_strlen($observaciones) : strlen($observaciones)) > 2000 ||
            !is_numeric($impuesto) || !is_finite((float) $impuesto) ||
            (float) $impuesto < 0 || (float) $impuesto > 9999999999.99 ||
            !is_array($detalles) || count($detalles) < 1 || count($detalles) > 100) {
            throw new InvalidArgumentException("Revisa los datos de la factura y sus conceptos");
        }

        $normalizados = [];
        $idsDetalle = [];
        $subtotal = 0.0;
        foreach ($detalles as $detalle) {
            if (!is_array($detalle)) {
                throw new InvalidArgumentException("Uno de los conceptos no es válido");
            }
            $idDetalle = empty($detalle["id_detalle"])
                ? null
                : filter_var($detalle["id_detalle"], FILTER_VALIDATE_INT);
            $idProducto = empty($detalle["id_producto"])
                ? null
                : filter_var($detalle["id_producto"], FILTER_VALIDATE_INT);
            $idServicio = empty($detalle["id_servicio"])
                ? null
                : filter_var($detalle["id_servicio"], FILTER_VALIDATE_INT);
            $cantidad = filter_var($detalle["cantidad"] ?? null, FILTER_VALIDATE_INT);
            $precio = $detalle["precio_unitario"] ?? null;

            if (($idDetalle !== null && ($idDetalle === false || $idDetalle <= 0)) ||
                ($idProducto !== null && ($idProducto === false || $idProducto <= 0)) ||
                ($idServicio !== null && ($idServicio === false || $idServicio <= 0)) ||
                ($idProducto === null && $idServicio === null) ||
                ($idProducto !== null && $idServicio !== null) ||
                $cantidad === false || $cantidad <= 0 ||
                !is_numeric($precio) || !is_finite((float) $precio) ||
                (float) $precio < 0 || (float) $precio > 9999999999.99) {
                throw new InvalidArgumentException("Revisa la cantidad, el tipo y el precio de los conceptos");
            }
            if ($idDetalle !== null) {
                if (isset($idsDetalle[$idDetalle])) {
                    throw new InvalidArgumentException("Un concepto está repetido");
                }
                $idsDetalle[$idDetalle] = true;
            }

            $linea = round((float) $precio * $cantidad, 2);
            $subtotal += $linea;
            $normalizados[] = [
                "id_detalle" => $idDetalle,
                "id_producto" => $idProducto,
                "id_servicio" => $idServicio,
                "cantidad" => $cantidad,
                "precio_unitario" => (float) $precio,
                "subtotal_linea" => $linea
            ];
        }
        $subtotal = round($subtotal, 2);
        $impuesto = round((float) $impuesto, 2);
        $total = round($subtotal + $impuesto, 2);

        $this->conexion->beginTransaction();
        try {
            $consultaFactura = $this->conexion->prepare("
                SELECT id_venta
                FROM facturas
                WHERE id_factura = :id
                FOR UPDATE
            ");
            $consultaFactura->execute([":id" => $idFactura]);
            if (!$consultaFactura->fetchColumn()) {
                throw new OutOfBoundsException("La factura seleccionada no existe");
            }

            $consultaVenta = $this->conexion->prepare("
                SELECT id_venta
                FROM ventas
                WHERE id_venta = :id AND estado = 'Completada'
                FOR UPDATE
            ");
            $consultaVenta->execute([":id" => $idVenta]);
            if (!$consultaVenta->fetchColumn()) {
                throw new DomainException("Selecciona una venta completada");
            }

            $facturaExistente = $this->conexion->prepare("
                SELECT id_factura
                FROM facturas
                WHERE id_venta = :venta AND id_factura <> :factura
                LIMIT 1
            ");
            $facturaExistente->execute([
                ":venta" => $idVenta,
                ":factura" => $idFactura
            ]);
            if ($facturaExistente->fetchColumn()) {
                throw new DomainException("La venta seleccionada ya tiene otra factura");
            }

            $cliente = $this->conexion->prepare("SELECT 1 FROM clientes WHERE id_cliente = :id");
            $cliente->execute([":id" => $idCliente]);
            if (!$cliente->fetchColumn()) {
                throw new InvalidArgumentException("El cliente seleccionado no existe");
            }

            $consultaDetalles = $this->conexion->prepare("
                SELECT id_detalle, id_producto, id_servicio, cantidad
                FROM detalle_ventas
                WHERE id_venta = :venta
                FOR UPDATE
            ");
            $consultaDetalles->execute([":venta" => $idVenta]);
            $detallesActuales = $consultaDetalles->fetchAll();
            $porId = [];
            $ajustesStock = [];
            foreach ($detallesActuales as $detalleActual) {
                $porId[(int) $detalleActual["id_detalle"]] = $detalleActual;
                if ($detalleActual["id_producto"] !== null) {
                    $idProductoAnterior = (int) $detalleActual["id_producto"];
                    $ajustesStock[$idProductoAnterior] =
                        ($ajustesStock[$idProductoAnterior] ?? 0) + (int) $detalleActual["cantidad"];
                }
            }

            foreach ($normalizados as $detalle) {
                if ($detalle["id_detalle"] !== null) {
                    $detalleOriginal = $porId[$detalle["id_detalle"]] ?? null;
                    if (!$detalleOriginal ||
                        (int) ($detalleOriginal["id_servicio"] ?? 0) !== (int) ($detalle["id_servicio"] ?? 0)) {
                        throw new InvalidArgumentException("Un concepto no pertenece a la venta seleccionada");
                    }
                } elseif ($detalle["id_servicio"] !== null) {
                    throw new InvalidArgumentException("Solo se pueden agregar conceptos de producto");
                }
                if ($detalle["id_producto"] !== null) {
                    $idProductoNuevo = $detalle["id_producto"];
                    $ajustesStock[$idProductoNuevo] =
                        ($ajustesStock[$idProductoNuevo] ?? 0) - $detalle["cantidad"];
                }
            }

            $idsProductos = array_keys($ajustesStock);
            sort($idsProductos, SORT_NUMERIC);
            $productos = [];
            $consultaProducto = $this->conexion->prepare("
                SELECT id_producto, id_bodega, stock_actual, estado
                FROM productos
                WHERE id_producto = :id
                FOR UPDATE
            ");
            foreach ($idsProductos as $idProducto) {
                $consultaProducto->execute([":id" => $idProducto]);
                $producto = $consultaProducto->fetch();
                if (!$producto) {
                    throw new InvalidArgumentException("Uno de los productos ya no existe");
                }
                $productos[(int) $idProducto] = $producto;
            }

            foreach ($ajustesStock as $idProducto => $ajuste) {
                $producto = $productos[$idProducto];
                if ($ajuste < 0 && $producto["estado"] === "Descontinuado") {
                    throw new DomainException("No se puede vender un producto descontinuado");
                }
                $nuevoStock = (int) $producto["stock_actual"] + $ajuste;
                if ($nuevoStock < 0) {
                    throw new DomainException("No hay suficiente inventario para los conceptos seleccionados");
                }
                if ($nuevoStock > 2147483647) {
                    throw new DomainException("El inventario supera el máximo permitido");
                }
                if ($ajuste === 0) {
                    continue;
                }
                $estadoProducto = $producto["estado"] === "Descontinuado"
                    ? "Descontinuado"
                    : ($nuevoStock > 0 ? "Disponible" : "Agotado");
                $actualizarStock = $this->conexion->prepare("
                    UPDATE productos
                    SET stock_actual = :stock, estado = :estado
                    WHERE id_producto = :id
                ");
                $actualizarStock->execute([
                    ":stock" => $nuevoStock,
                    ":estado" => $estadoProducto,
                    ":id" => $idProducto
                ]);
                $movimiento = $this->conexion->prepare("
                    INSERT INTO movimientos_bodega (
                        id_producto, id_bodega, id_usuario, tipo, cantidad, estado
                    ) VALUES (
                        :producto, :bodega, :usuario, :tipo, :cantidad, 'Completado'
                    )
                ");
                $movimiento->execute([
                    ":producto" => $idProducto,
                    ":bodega" => $producto["id_bodega"],
                    ":usuario" => $idUsuario,
                    ":tipo" => $ajuste > 0 ? "CARGUE" : "DESCARGUE",
                    ":cantidad" => abs($ajuste)
                ]);
            }

            $actualizarDetalle = $this->conexion->prepare("
                UPDATE detalle_ventas
                SET id_producto = :producto,
                    id_servicio = :servicio,
                    cantidad = :cantidad,
                    precio_unitario = :precio,
                    subtotal_linea = :subtotal
                WHERE id_detalle = :id AND id_venta = :venta
            ");
            $insertarDetalle = $this->conexion->prepare("
                INSERT INTO detalle_ventas (
                    id_venta, id_producto, id_servicio, cantidad, precio_unitario, subtotal_linea
                ) VALUES (
                    :venta, :producto, :servicio, :cantidad, :precio, :subtotal
                )
            ");
            foreach ($normalizados as $detalle) {
                $parametros = [
                    ":producto" => $detalle["id_producto"],
                    ":servicio" => $detalle["id_servicio"],
                    ":cantidad" => $detalle["cantidad"],
                    ":precio" => $detalle["precio_unitario"],
                    ":subtotal" => $detalle["subtotal_linea"]
                ];
                if ($detalle["id_detalle"] !== null) {
                    $actualizarDetalle->execute($parametros + [
                        ":id" => $detalle["id_detalle"],
                        ":venta" => $idVenta
                    ]);
                } else {
                    $insertarDetalle->execute($parametros + [":venta" => $idVenta]);
                }
            }

            $idsConservados = array_filter(array_column($normalizados, "id_detalle"));
            $idsEliminados = array_diff(array_keys($porId), $idsConservados);
            if ($idsEliminados) {
                $marcadores = implode(",", array_fill(0, count($idsEliminados), "?"));
                $eliminarDetalles = $this->conexion->prepare("
                    DELETE FROM detalle_ventas
                    WHERE id_venta = ? AND id_detalle IN ($marcadores)
                ");
                $eliminarDetalles->execute(array_merge([$idVenta], array_values($idsEliminados)));
            }

            $actualizarVenta = $this->conexion->prepare("
                UPDATE ventas
                SET id_cliente = :cliente,
                    subtotal = :subtotal,
                    impuesto = :impuesto,
                    total = :total,
                    metodo_pago = :metodo
                WHERE id_venta = :venta
            ");
            $actualizarVenta->execute([
                ":cliente" => $idCliente,
                ":subtotal" => $subtotal,
                ":impuesto" => $impuesto,
                ":total" => $total,
                ":metodo" => $metodo,
                ":venta" => $idVenta
            ]);

            $actualizarFactura = $this->conexion->prepare("
                UPDATE facturas
                SET numero_factura = :numero,
                    id_venta = :venta,
                    fecha_emision = :fecha,
                    estado_dian = :estado,
                    observaciones = :observaciones
                WHERE id_factura = :id
            ");
            $actualizarFactura->execute([
                ":numero" => $numero,
                ":venta" => $idVenta,
                ":fecha" => $fecha,
                ":estado" => $estado,
                ":observaciones" => $observaciones !== "" ? $observaciones : null,
                ":id" => $idFactura
            ]);

            $this->conexion->commit();
            return true;
        } catch (Throwable $error) {
            if ($this->conexion->inTransaction()) {
                $this->conexion->rollBack();
            }
            throw $error;
        }
    }

    public function editarFactura($idFactura, $observaciones, $estado)
    {
        $estados = ["Emitida", "Anulada"];
        if (!in_array($estado, $estados, true)) {
            throw new InvalidArgumentException("El estado de la factura no es válido");
        }
        $actualizar = $this->conexion->prepare("
            UPDATE facturas
            SET observaciones = :observaciones, estado_dian = :estado
            WHERE id_factura = :id
        ");
        $actualizar->execute([
            ":observaciones" => $observaciones !== "" ? $observaciones : null,
            ":estado" => $estado,
            ":id" => $idFactura
        ]);
        if (!$actualizar->rowCount()) {
            $existe = $this->conexion->prepare("SELECT 1 FROM facturas WHERE id_factura = :id");
            $existe->execute([":id" => $idFactura]);
            if (!$existe->fetchColumn()) {
                throw new OutOfBoundsException("La factura no existe");
            }
        }
        return true;
    }

    public function eliminarFactura($idFactura)
    {
        $eliminar = $this->conexion->prepare("DELETE FROM facturas WHERE id_factura = :id");
        $eliminar->execute([":id" => $idFactura]);
        if (!$eliminar->rowCount()) {
            throw new OutOfBoundsException("La factura no existe");
        }
        return true;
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

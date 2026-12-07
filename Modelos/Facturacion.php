<?php
<<<<<<< HEAD
session_start();
header('Content-Type: application/json; charset=utf-8');

function responderFacturacion($estado, array $datos)
{
    http_response_code($estado);
    echo json_encode($datos, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

if (!isset($_SESSION['IdUsuario'])) {
    responderFacturacion(401, ['success' => false, 'mensaje' => 'Debes iniciar sesión']);
}

require_once __DIR__ . '/../Config/Conexion.php';

try {
    $pdo = (new Conexion())->conectar();
    $metodo = $_SERVER['REQUEST_METHOD'] ?? '';

    if ($metodo === 'GET') {
        $ventas = $pdo->query("
            SELECT
                v.id_venta AS idVenta,
                v.numero_venta AS numeroVenta,
                COALESCE(c.nombre_razon_social, 'Cliente eliminado') AS cliente,
                v.fecha_venta AS fechaVenta,
                v.subtotal,
                v.impuesto,
                v.total,
                v.metodo_pago AS metodoPago,
                v.estado,
                f.numero_factura AS numeroFactura,
                f.estado_dian AS estadoFactura,
                f.fecha_emision AS fechaEmision
            FROM ventas v
            LEFT JOIN clientes c ON c.id_cliente = v.id_cliente
            LEFT JOIN facturas f ON f.id_venta = v.id_venta
            ORDER BY v.fecha_venta DESC, v.id_venta DESC
        ")->fetchAll();

        $detalles = $pdo->query("
            SELECT
                dv.id_venta AS idVenta,
                COALESCE(p.codigo_sku, s.codigo_servicio, '') AS codigo,
                COALESCE(p.nombre_producto, s.nombre_servicio, 'Concepto') AS descripcion,
                dv.cantidad,
                dv.precio_unitario AS precioUnitario,
                dv.subtotal_linea AS subtotal
            FROM detalle_ventas dv
            LEFT JOIN productos p ON p.id_producto = dv.id_producto
            LEFT JOIN servicios s ON s.id_servicio = dv.id_servicio
            ORDER BY dv.id_detalle
        ")->fetchAll();

        $detallesPorVenta = [];
        foreach ($detalles as $detalle) {
            $idVentaDetalle = (int) $detalle['idVenta'];
            unset($detalle['idVenta']);
            $detallesPorVenta[$idVentaDetalle][] = $detalle;
        }

        foreach ($ventas as &$venta) {
            $venta['idVenta'] = (int) $venta['idVenta'];
            $venta['subtotal'] = (float) $venta['subtotal'];
            $venta['impuesto'] = (float) $venta['impuesto'];
            $venta['total'] = (float) $venta['total'];
            $venta['detalles'] = $detallesPorVenta[$venta['idVenta']] ?? [];
            $venta['facturable'] = $venta['estado'] === 'Completada' && $venta['numeroFactura'] === null;
        }
        unset($venta);

        responderFacturacion(200, ['success' => true, 'ventas' => $ventas]);
    }

    if ($metodo !== 'POST') {
        responderFacturacion(405, ['success' => false, 'mensaje' => 'Método no permitido']);
    }

    $datos = json_decode(file_get_contents('php://input'), true);
    $idVenta = filter_var(is_array($datos) ? ($datos['idVenta'] ?? null) : null, FILTER_VALIDATE_INT);
    if ($idVenta === false || $idVenta <= 0) {
        responderFacturacion(400, ['success' => false, 'mensaje' => 'Selecciona una venta válida']);
    }

    $pdo->beginTransaction();
    $consultaVenta = $pdo->prepare("
        SELECT id_venta, numero_venta, estado
        FROM ventas
        WHERE id_venta = :id
        FOR UPDATE
    ");
    $consultaVenta->execute([':id' => $idVenta]);
    $venta = $consultaVenta->fetch();
    if (!$venta) {
        throw new InvalidArgumentException('La venta seleccionada no existe');
    }
    if ($venta['estado'] !== 'Completada') {
        throw new InvalidArgumentException('Solo se pueden facturar ventas completadas');
    }

    $verificarFactura = $pdo->prepare('SELECT id_factura FROM facturas WHERE id_venta = :id');
    $verificarFactura->execute([':id' => $idVenta]);
    if ($verificarFactura->fetchColumn()) {
        throw new InvalidArgumentException('Esta venta ya tiene una factura');
    }

    $numeroFactura = 'FAC-' . str_pad((string) $idVenta, 6, '0', STR_PAD_LEFT);
    $insertar = $pdo->prepare("
        INSERT INTO facturas (numero_factura, id_venta, estado_dian, observaciones)
        VALUES (:numero, :venta, 'Pendiente', :observaciones)
    ");
    $insertar->execute([
        ':numero' => $numeroFactura,
        ':venta' => $idVenta,
        ':observaciones' => 'Factura interna pendiente de validación ante la DIAN; venta ' . $venta['numero_venta']
    ]);
    $pdo->commit();

    responderFacturacion(201, [
        'success' => true,
        'mensaje' => 'Factura interna creada; queda pendiente de validación DIAN',
        'numeroFactura' => $numeroFactura
    ]);
} catch (InvalidArgumentException $error) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    responderFacturacion(400, ['success' => false, 'mensaje' => $error->getMessage()]);
} catch (PDOException $error) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log($error->getMessage());
    if ($error->getCode() === '23000') {
        responderFacturacion(409, ['success' => false, 'mensaje' => 'La venta ya tiene una factura registrada']);
    }
    responderFacturacion(500, ['success' => false, 'mensaje' => 'No se pudo guardar la factura']);
} catch (Throwable $error) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log($error->getMessage());
    responderFacturacion(500, ['success' => false, 'mensaje' => 'No se pudo procesar la solicitud']);
}
=======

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
>>>>>>> 603c63f40bfa51629c62865d58178ebd737731c7

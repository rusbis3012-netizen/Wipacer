<?php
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
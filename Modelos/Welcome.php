<?php
session_start();
header('Content-Type: application/json; charset=utf-8');

function responderWelcome($estado, array $datos)
{
    http_response_code($estado);
    echo json_encode($datos, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

if (!isset($_SESSION['IdUsuario'])) {
    responderWelcome(401, ['success' => false, 'mensaje' => 'Debes iniciar sesión']);
}

require_once __DIR__ . '/../Config/Conexion.php';

try {
    $pdo = (new Conexion())->conectar();
    $usuarioConsulta = $pdo->prepare("
        SELECT u.nombre_completo, e.NombreEmpresa
        FROM usuarios u
        LEFT JOIN empresa e ON e.IdEmpresa = u.id_empresa
        WHERE u.id_usuario = :id
    ");
    $usuarioConsulta->execute([':id' => $_SESSION['IdUsuario']]);
    $usuario = $usuarioConsulta->fetch();
    if (!$usuario) {
        responderWelcome(401, ['success' => false, 'mensaje' => 'La sesión ya no es válida']);
    }

    $kpis = $pdo->query("
        SELECT
            (SELECT COALESCE(SUM(total), 0)
             FROM ventas
             WHERE estado = 'Completada'
               AND fecha_venta >= DATE_FORMAT(CURDATE(), '%Y-%m-01')
               AND fecha_venta < DATE_ADD(DATE_FORMAT(CURDATE(), '%Y-%m-01'), INTERVAL 1 MONTH)) AS ventasMes,
            (SELECT COALESCE(SUM(stock_actual), 0) FROM productos) AS unidades,
            (SELECT COUNT(*)
             FROM bodegas
             WHERE estado = 'Activa') AS bodegas,
            (SELECT COUNT(*)
             FROM facturas
             WHERE fecha_emision >= DATE_FORMAT(CURDATE(), '%Y-%m-01')
               AND fecha_emision < DATE_ADD(DATE_FORMAT(CURDATE(), '%Y-%m-01'), INTERVAL 1 MONTH)) AS facturasMes,
            (SELECT COUNT(*)
             FROM productos
             WHERE estado <> 'Descontinuado' AND stock_actual <= stock_minimo) +
            (SELECT COUNT(*)
             FROM documentos
             WHERE estado <> 'Archivado'
               AND fecha_vencimiento BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 30 DAY)) AS alertas
    ")->fetch();

    $actividades = $pdo->query("
        SELECT tipo, titulo, detalle, fecha
        FROM (
            SELECT
                'venta' AS tipo,
                'Nueva venta registrada' AS titulo,
                CONCAT(v.numero_venta, ' · ', COALESCE(c.nombre_razon_social, 'Cliente eliminado')) AS detalle,
                v.fecha_venta AS fecha
            FROM ventas v
            LEFT JOIN clientes c ON c.id_cliente = v.id_cliente
            UNION ALL
            SELECT
                'stock' AS tipo,
                CONCAT('Movimiento de inventario: ', m.tipo) AS titulo,
                CONCAT(p.nombre_producto, ' · ', b.nombre_bodega, ' · ', m.cantidad, ' unidades') AS detalle,
                m.fecha_movimiento AS fecha
            FROM movimientos_bodega m
            INNER JOIN productos p ON p.id_producto = m.id_producto
            INNER JOIN bodegas b ON b.id_bodega = m.id_bodega
        ) actividad
        ORDER BY fecha DESC
        LIMIT 5
    ")->fetchAll();

    responderWelcome(200, [
        'success' => true,
        'usuario' => $usuario['nombre_completo'],
        'empresa' => $usuario['NombreEmpresa'] ?: 'Mi empresa',
        'kpis' => [
            'ventasMes' => (float) $kpis['ventasMes'],
            'unidades' => (int) $kpis['unidades'],
            'bodegas' => (int) $kpis['bodegas'],
            'facturasMes' => (int) $kpis['facturasMes'],
            'alertas' => (int) $kpis['alertas']
        ],
        'actividades' => $actividades
    ]);
} catch (Throwable $error) {
    error_log($error->getMessage());
    responderWelcome(500, ['success' => false, 'mensaje' => 'No se pudo cargar el resumen de la operación']);
}

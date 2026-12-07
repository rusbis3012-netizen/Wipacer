<?php
session_start();
header('Content-Type: application/json; charset=utf-8');

if (!isset($_SESSION['IdUsuario'], $_SESSION['IdEmpresa'])) {
    http_response_code(401);
    echo json_encode(['success' => false, 'mensaje' => 'Debes iniciar sesión']);
    exit;
}

require_once __DIR__ . '/../Config/Conexion.php';

try {
    $pdo = (new Conexion())->conectar();

    $clientes = $pdo->query("
        SELECT id_cliente AS IdCliente, nombre_razon_social AS Nombre
        FROM clientes
        ORDER BY nombre_razon_social
    ")->fetchAll();

    $productos = $pdo->query("
        SELECT
            id_producto AS IdProducto,
            nombre_producto AS Nombre,
            precio_venta AS PrecioVenta,
            stock_actual AS Stock
        FROM productos
        WHERE estado = 'Disponible' AND stock_actual > 0
        ORDER BY nombre_producto
    ")->fetchAll();

    $ventas = $pdo->query("
        SELECT
            v.id_venta,
            v.numero_venta,
            COALESCE(c.nombre_razon_social, 'Cliente eliminado') AS cliente,
            v.fecha_venta,
            v.total,
            v.estado
        FROM ventas v
        LEFT JOIN clientes c ON c.id_cliente = v.id_cliente
        ORDER BY v.fecha_venta DESC, v.id_venta DESC
    ")->fetchAll();

    $resumen = $pdo->query("
        SELECT
            COUNT(*) AS total,
            COALESCE(SUM(CASE WHEN estado = 'Completada' THEN total ELSE 0 END), 0) AS ingresos,
            SUM(CASE WHEN estado = 'Completada' THEN 1 ELSE 0 END) AS pagadas,
            SUM(CASE WHEN estado = 'Pendiente' THEN 1 ELSE 0 END) AS pendientes
        FROM ventas
    ")->fetch();

    echo json_encode([
        'success' => true,
        'clientes' => $clientes,
        'productos' => $productos,
        'ventas' => $ventas,
        'resumen' => [
            'total' => (int) $resumen['total'],
            'ingresos' => (float) $resumen['ingresos'],
            'pagadas' => (int) $resumen['pagadas'],
            'pendientes' => (int) $resumen['pendientes']
        ]
    ], JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
} catch (Throwable $error) {
    error_log($error->getMessage());
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'mensaje' => 'No se pudieron cargar los datos de ventas'
    ]);
}

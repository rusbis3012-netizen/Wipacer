<?php
session_start();
header("Content-Type: application/json");
require_once __DIR__ . "/../Config/Conexion.php";

$datos = json_decode(file_get_contents("php://input"), true);
if (!is_array($datos) ||
    empty($datos["cliente"]) ||
    empty($datos["producto"]) ||
    empty($datos["cantidad"]) ||
    empty($datos["metodoPago"])) {
    http_response_code(400);
    echo json_encode(["success" => false, "mensaje" => "Completa todos los campos"]);
    exit;
}

$cantidad = filter_var($datos["cantidad"], FILTER_VALIDATE_INT);
if ($cantidad === false || $cantidad <= 0) {
    http_response_code(400);
    echo json_encode(["success" => false, "mensaje" => "La cantidad debe ser mayor que cero"]);
    exit;
}

$metodos = [
    "Efectivo" => "Efectivo",
    "Transferencia" => "Transferencia",
    "Tarjeta" => "Tarjeta",
    "Nequi" => "Otro",
    "Daviplata" => "Otro"
];
$metodo = $metodos[$datos["metodoPago"]] ?? null;
if ($metodo === null) {
    http_response_code(400);
    echo json_encode(["success" => false, "mensaje" => "Selecciona un método de pago válido"]);
    exit;
}

try {
    $pdo = (new Conexion())->conectar();
    $pdo->beginTransaction();

    $cliente = $pdo->prepare("SELECT id_cliente FROM clientes WHERE id_cliente = :id");
    $cliente->execute([":id" => $datos["cliente"]]);
    if (!$cliente->fetchColumn()) throw new RuntimeException("El cliente no existe");

    $productoStmt = $pdo->prepare("
        SELECT id_producto, id_bodega, precio_venta, stock_actual
        FROM productos
        WHERE id_producto = :id AND estado = 'Disponible'
        LIMIT 1 FOR UPDATE
    ");
    $productoStmt->execute([":id" => $datos["producto"]]);
    $producto = $productoStmt->fetch();
    if (!$producto || (int) $producto["stock_actual"] < $cantidad) {
        throw new RuntimeException("No hay suficiente inventario");
    }

    $idUsuario = $_SESSION["IdUsuario"] ?? null;
    if (!$idUsuario) {
        $idUsuario = $pdo->query("SELECT id_usuario FROM usuarios WHERE estado = 'Activo' ORDER BY id_usuario LIMIT 1")->fetchColumn();
    }
    if (!$idUsuario) throw new RuntimeException("No hay un usuario disponible");

    $ultimo = (int) $pdo->query("SELECT COALESCE(MAX(id_venta), 0) FROM ventas")->fetchColumn();
    $numeroVenta = "VTA-" . str_pad((string) ($ultimo + 1), 3, "0", STR_PAD_LEFT);
    $precio = (float) $producto["precio_venta"];
    $subtotal = $precio * $cantidad;

    $insertarVenta = $pdo->prepare("
        INSERT INTO ventas (
            numero_venta, id_cliente, id_usuario, subtotal, impuesto, total, metodo_pago, estado
        ) VALUES (
            :numero, :cliente, :usuario, :subtotal, 0, :total, :metodo, 'Completada'
        )
    ");
    $insertarVenta->execute([
        ":numero" => $numeroVenta,
        ":cliente" => $datos["cliente"],
        ":usuario" => $idUsuario,
        ":subtotal" => $subtotal,
        ":total" => $subtotal,
        ":metodo" => $metodo
    ]);
    $idVenta = (int) $pdo->lastInsertId();

    $insertarDetalle = $pdo->prepare("
        INSERT INTO detalle_ventas (
            id_venta, id_producto, cantidad, precio_unitario, subtotal_linea
        ) VALUES (
            :venta, :producto, :cantidad, :precio, :subtotal
        )
    ");
    $insertarDetalle->execute([
        ":venta" => $idVenta,
        ":producto" => $datos["producto"],
        ":cantidad" => $cantidad,
        ":precio" => $precio,
        ":subtotal" => $subtotal
    ]);

    $actualizarStock = $pdo->prepare("
        UPDATE productos
        SET stock_actual = stock_actual - :cantidad,
            estado = IF(stock_actual - :cantidad <= 0, 'Agotado', estado)
        WHERE id_producto = :producto
    ");
    $actualizarStock->execute([
        ":cantidad" => $cantidad,
        ":producto" => $datos["producto"]
    ]);

    $registrarMovimiento = $pdo->prepare("
        INSERT INTO movimientos_bodega (
            id_producto, id_bodega, id_usuario, tipo, cantidad, estado
        ) VALUES (
            :producto, :bodega, :usuario, 'DESCARGUE', :cantidad, 'Completado'
        )
    ");
    $registrarMovimiento->execute([
        ":producto" => $datos["producto"],
        ":bodega" => $producto["id_bodega"],
        ":usuario" => $idUsuario,
        ":cantidad" => $cantidad
    ]);

    $pdo->commit();
    echo json_encode([
        "success" => true,
        "mensaje" => "Venta registrada correctamente",
        "IdVenta" => $idVenta,
        "numeroVenta" => $numeroVenta,
        "total" => $subtotal
    ]);
} catch (Throwable $error) {
    if (isset($pdo) && $pdo->inTransaction()) $pdo->rollBack();
    error_log($error->getMessage());
    http_response_code(500);
    echo json_encode([
        "success" => false,
        "mensaje" => $error instanceof RuntimeException ? $error->getMessage() : "No se pudo registrar la venta"
    ]);
}

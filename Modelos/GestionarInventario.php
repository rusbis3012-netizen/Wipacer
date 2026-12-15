<?php
header('Content-Type: application/json; charset=utf-8');

require_once __DIR__ . '/../Config/Conexion.php';

function responderInventario($estado, $datos)
{
    http_response_code($estado);
    echo json_encode($datos, JSON_UNESCAPED_UNICODE);
    exit;
}

$metodo = $_SERVER['REQUEST_METHOD'] ?? '';
$accion = $_GET['accion'] ?? '';

try {
    $pdo = (new Conexion())->conectar();

    if ($metodo === 'GET' && $accion === 'listar') {
        $productos = $pdo->query("
            SELECT
                p.id_producto,
                p.codigo_sku,
                p.nombre_producto,
                p.descripcion,
                p.categoria,
                p.precio_compra,
                p.precio_venta,
                p.stock_actual,
                p.stock_minimo,
                p.estado,
                p.id_bodega,
                b.nombre_bodega
            FROM productos p
            INNER JOIN bodegas b ON b.id_bodega = p.id_bodega
            ORDER BY p.nombre_producto ASC
        ")->fetchAll();

        $bodegas = $pdo->query("
            SELECT id_bodega, nombre_bodega
            FROM bodegas
            WHERE estado = 'Activa'
            ORDER BY nombre_bodega ASC
        ")->fetchAll();

        responderInventario(200, [
            'success' => true,
            'productos' => $productos,
            'bodegas' => $bodegas
        ]);
    }

    if ($metodo !== 'POST') {
        responderInventario(405, ['success' => false, 'mensaje' => 'Método no permitido']);
    }

    $datos = json_decode(file_get_contents('php://input'), true);
    if (!is_array($datos)) {
        responderInventario(400, ['success' => false, 'mensaje' => 'Los datos enviados no son válidos']);
    }

    if (($datos['accion'] ?? '') === 'crear') {
        foreach (['codigo_sku', 'nombre_producto', 'categoria', 'descripcion'] as $campo) {
            if (isset($datos[$campo]) && !is_string($datos[$campo])) {
                responderInventario(400, ['success' => false, 'mensaje' => 'Los campos de texto no tienen un formato válido']);
            }
        }

        $sku = trim((string) ($datos['codigo_sku'] ?? ''));
        $nombre = trim((string) ($datos['nombre_producto'] ?? ''));
        $categoria = trim((string) ($datos['categoria'] ?? ''));
        $descripcion = trim((string) ($datos['descripcion'] ?? ''));
        $idBodega = filter_var($datos['id_bodega'] ?? null, FILTER_VALIDATE_INT);
        $stock = filter_var($datos['stock_actual'] ?? null, FILTER_VALIDATE_INT);
        $stockMinimo = filter_var($datos['stock_minimo'] ?? null, FILTER_VALIDATE_INT);
        $precioCompra = $datos['precio_compra'] ?? null;
        $precioVenta = $datos['precio_venta'] ?? null;

        $longitud = function ($valor) {
            return function_exists('mb_strlen') ? mb_strlen($valor, 'UTF-8') : strlen($valor);
        };
        $longitudSku = $longitud($sku);
        $longitudNombre = $longitud($nombre);
        $longitudCategoria = $longitud($categoria);
        if ($sku === '' || $longitudSku > 50 || $nombre === '' || $longitudNombre > 120 ||
            $longitudCategoria > 60 || $idBodega === false || $idBodega < 0 ||
            $stock === false || $stock < 0 || $stock > 2147483647 ||
            $stockMinimo === false || $stockMinimo < 0 || $stockMinimo > 2147483647 ||
            !is_numeric($precioCompra) || !is_numeric($precioVenta) ||
            !is_finite((float) $precioCompra) || !is_finite((float) $precioVenta) ||
            (float) $precioCompra < 0 || (float) $precioVenta < 0 ||
            (float) $precioCompra > 9999999999.99 || (float) $precioVenta > 9999999999.99) {
            responderInventario(400, ['success' => false, 'mensaje' => 'Revisa los datos obligatorios y sus valores']);
        }

        if (strlen($descripcion) > 65535) {
            responderInventario(400, ['success' => false, 'mensaje' => 'La descripción es demasiado larga']);
        }

        $pdo->beginTransaction();
        if ($idBodega === 0) {
            $bodegaActiva = $pdo->query("
                SELECT id_bodega
                FROM bodegas
                WHERE estado = 'Activa'
                ORDER BY id_bodega ASC
                LIMIT 1
                FOR UPDATE
            ")->fetchColumn();

            if ($bodegaActiva) {
                $idBodega = (int) $bodegaActiva;
            } else {
                $crearBodega = $pdo->prepare("
                    INSERT INTO bodegas (nombre_bodega, ubicacion, capacidad_maxima)
                    VALUES ('Bodega Principal', 'Sede Central', 5000)
                ");
                $crearBodega->execute();
                $idBodega = (int) $pdo->lastInsertId();
            }
        } else {
            $bodega = $pdo->prepare("
                SELECT id_bodega
                FROM bodegas
                WHERE id_bodega = :id AND estado = 'Activa'
            ");
            $bodega->execute([':id' => $idBodega]);
            if (!$bodega->fetchColumn()) {
                $pdo->rollBack();
                responderInventario(400, ['success' => false, 'mensaje' => 'Selecciona una bodega activa']);
            }
        }

        $insertar = $pdo->prepare("
            INSERT INTO productos (
                codigo_sku, nombre_producto, descripcion, categoria,
                precio_compra, precio_venta, stock_actual, stock_minimo,
                id_bodega, estado
            ) VALUES (
                :sku, :nombre, :descripcion, :categoria,
                :precio_compra, :precio_venta, :stock, :stock_minimo,
                :bodega, :estado
            )
        ");
        $insertar->execute([
            ':sku' => $sku,
            ':nombre' => $nombre,
            ':descripcion' => $descripcion !== '' ? $descripcion : null,
            ':categoria' => $categoria !== '' ? $categoria : null,
            ':precio_compra' => $precioCompra,
            ':precio_venta' => $precioVenta,
            ':stock' => $stock,
            ':stock_minimo' => $stockMinimo,
            ':bodega' => $idBodega,
            ':estado' => $stock > 0 ? 'Disponible' : 'Agotado'
        ]);
        $pdo->commit();

        responderInventario(201, ['success' => true, 'mensaje' => 'Producto agregado al inventario']);
    }

    if (($datos['accion'] ?? '') === 'editar') {
        $idProducto = filter_var($datos['id_producto'] ?? null, FILTER_VALIDATE_INT);
        $nombre = trim((string) ($datos['nombre_producto'] ?? ''));
        $codigo = trim((string) ($datos['codigo_sku'] ?? ''));
        $categoria = trim((string) ($datos['categoria'] ?? ''));
        $descripcion = trim((string) ($datos['descripcion'] ?? ''));
        $idBodega = filter_var($datos['id_bodega'] ?? null, FILTER_VALIDATE_INT);
        $stock = filter_var($datos['stock_actual'] ?? null, FILTER_VALIDATE_INT);
        $stockMinimo = filter_var($datos['stock_minimo'] ?? null, FILTER_VALIDATE_INT);
        $precioCompra = $datos['precio_compra'] ?? null;
        $precioVenta = $datos['precio_venta'] ?? null;

        if ($idProducto === false || $idProducto <= 0 || $nombre === '' || $codigo === '' ||
            $idBodega === false || $idBodega <= 0 || $stock === false || $stock < 0 ||
            $stockMinimo === false || $stockMinimo < 0 ||
            !is_numeric($precioCompra) || !is_numeric($precioVenta)) {
            responderInventario(400, ['success' => false, 'mensaje' => 'Revisa los datos del producto']);
        }

        $estado = $stock > 0 ? 'Disponible' : 'Agotado';
        $actualizar = $pdo->prepare("
            UPDATE productos SET
                codigo_sku = :codigo,
                nombre_producto = :nombre,
                descripcion = :descripcion,
                categoria = :categoria,
                precio_compra = :precio_compra,
                precio_venta = :precio_venta,
                stock_actual = :stock,
                stock_minimo = :stock_minimo,
                id_bodega = :bodega,
                estado = :estado
            WHERE id_producto = :id
        ");
        $actualizar->execute([
            ':codigo' => $codigo,
            ':nombre' => $nombre,
            ':descripcion' => $descripcion !== '' ? $descripcion : null,
            ':categoria' => $categoria !== '' ? $categoria : null,
            ':precio_compra' => $precioCompra,
            ':precio_venta' => $precioVenta,
            ':stock' => $stock,
            ':stock_minimo' => $stockMinimo,
            ':bodega' => $idBodega,
            ':estado' => $estado,
            ':id' => $idProducto
        ]);
        if (!$actualizar->rowCount()) {
            responderInventario(404, ['success' => false, 'mensaje' => 'El producto no existe']);
        }
        responderInventario(200, ['success' => true, 'mensaje' => 'Producto actualizado']);
    }

    if (($datos['accion'] ?? '') === 'eliminar') {
        $idProducto = filter_var($datos['id_producto'] ?? null, FILTER_VALIDATE_INT);
        if ($idProducto === false || $idProducto <= 0) {
            responderInventario(400, ['success' => false, 'mensaje' => 'El producto seleccionado no es válido']);
        }

        $referencias = $pdo->prepare("
            SELECT COUNT(*) FROM detalle_ventas WHERE id_producto = :id
        ");
        $referencias->execute([':id' => $idProducto]);
        if ((int) $referencias->fetchColumn() > 0) {
            responderInventario(409, ['success' => false, 'mensaje' => 'No se puede eliminar un producto asociado a ventas']);
        }

        $eliminar = $pdo->prepare("DELETE FROM productos WHERE id_producto = :id");
        $eliminar->execute([':id' => $idProducto]);
        if (!$eliminar->rowCount()) {
            responderInventario(404, ['success' => false, 'mensaje' => 'El producto no existe']);
        }
        responderInventario(200, ['success' => true, 'mensaje' => 'Producto eliminado']);
    }

    if (($datos['accion'] ?? '') === 'ajustar_stock') {
        $idProducto = filter_var($datos['id_producto'] ?? null, FILTER_VALIDATE_INT);
        $cantidad = filter_var($datos['cantidad'] ?? null, FILTER_VALIDATE_INT);
        $tipo = $datos['tipo'] ?? '';
        if ($idProducto === false || $idProducto <= 0 || $cantidad === false || $cantidad <= 0 ||
            $cantidad > 2147483647 ||
            !in_array($tipo, ['entrada', 'salida'], true)) {
            responderInventario(400, ['success' => false, 'mensaje' => 'Revisa el producto, tipo y cantidad']);
        }

        $pdo->beginTransaction();
        $consulta = $pdo->prepare("
            SELECT stock_actual, estado
            FROM productos
            WHERE id_producto = :id
            FOR UPDATE
        ");
        $consulta->execute([':id' => $idProducto]);
        $producto = $consulta->fetch();
        if (!$producto) {
            $pdo->rollBack();
            responderInventario(404, ['success' => false, 'mensaje' => 'El producto no existe']);
        }

        $stockActual = (int) $producto['stock_actual'];
        if ($tipo === 'salida' && $cantidad > $stockActual) {
            $pdo->rollBack();
            responderInventario(400, ['success' => false, 'mensaje' => 'La salida supera las existencias disponibles']);
        }
        $nuevoStock = $tipo === 'entrada' ? $stockActual + $cantidad : $stockActual - $cantidad;
        if ($nuevoStock > 2147483647) {
            $pdo->rollBack();
            responderInventario(400, ['success' => false, 'mensaje' => 'La cantidad supera el máximo permitido']);
        }
        $estado = $producto['estado'] === 'Descontinuado'
            ? 'Descontinuado'
            : ($nuevoStock > 0 ? 'Disponible' : 'Agotado');

        $actualizar = $pdo->prepare("
            UPDATE productos
            SET stock_actual = :stock, estado = :estado
            WHERE id_producto = :id
        ");
        $actualizar->execute([
            ':stock' => $nuevoStock,
            ':estado' => $estado,
            ':id' => $idProducto
        ]);
        $pdo->commit();

        responderInventario(200, ['success' => true, 'mensaje' => 'Existencias actualizadas']);
    }

    responderInventario(400, ['success' => false, 'mensaje' => 'Acción no válida']);
} catch (PDOException $error) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log($error->getMessage());
    if ($error->getCode() === '23000') {
        responderInventario(409, ['success' => false, 'mensaje' => 'El SKU ya está registrado o los datos relacionados no son válidos']);
    }
    responderInventario(500, ['success' => false, 'mensaje' => 'No se pudo guardar la información del inventario']);
} catch (Throwable $error) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log($error->getMessage());
    responderInventario(500, ['success' => false, 'mensaje' => 'No se pudo procesar la solicitud']);
}

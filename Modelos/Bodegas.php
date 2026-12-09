<?php
session_start();
header('Content-Type: application/json; charset=utf-8');

require_once __DIR__ . '/../Config/Conexion.php';

function responderBodegas($estado, array $datos)
{
    http_response_code($estado);
    echo json_encode($datos, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

$metodo = $_SERVER['REQUEST_METHOD'] ?? '';
$accion = $_GET['accion'] ?? $_POST['accion'] ?? '';

try {
    $pdo = (new Conexion())->conectar();

    if ($metodo === 'GET' && $accion === 'listar') {
        $bodegas = $pdo->query("
            SELECT
                b.id_bodega AS IdBodega,
                b.nombre_bodega AS Nombre,
                b.ubicacion AS Direccion,
                COALESCE(CONCAT(e.nombres, ' ', e.apellidos), '') AS Responsable,
                b.id_responsable AS IdResponsable,
                b.estado AS Estado
            FROM bodegas b
            LEFT JOIN empleados e ON e.id_empleado = b.id_responsable
            WHERE b.estado = 'Activa'
            ORDER BY b.nombre_bodega
        ")->fetchAll();

        $empleados = $pdo->query("
            SELECT
                id_empleado AS IdEmpleado,
                CONCAT(nombres, ' ', apellidos) AS Nombre
            FROM empleados
            WHERE estado = 'Activo'
            ORDER BY nombres, apellidos
        ")->fetchAll();

        $inventario = $pdo->query("
            SELECT
                p.id_producto AS IdProducto,
                p.codigo_sku AS Codigo,
                p.nombre_producto AS producto,
                b.nombre_bodega AS bodega,
                p.stock_actual AS cantidad,
                p.stock_minimo AS CantidadMinima,
                p.id_bodega AS IdBodega
            FROM productos p
            INNER JOIN bodegas b ON b.id_bodega = p.id_bodega
            ORDER BY p.nombre_producto
        ")->fetchAll();

        $movimientos = $pdo->query("
            SELECT
                m.id_movimiento AS IdMovimiento,
                m.tipo,
                p.nombre_producto AS producto,
                b.nombre_bodega AS bodega,
                bd.nombre_bodega AS bodega_destino,
                m.cantidad,
                COALESCE(m.vehiculo_guia, 'N/A') AS vehiculo,
                m.estado,
                m.fecha_movimiento AS FechaMovimiento
            FROM movimientos_bodega m
            INNER JOIN productos p ON p.id_producto = m.id_producto
            INNER JOIN bodegas b ON b.id_bodega = m.id_bodega
            LEFT JOIN bodegas bd ON bd.id_bodega = m.id_bodega_destino
            ORDER BY m.id_movimiento DESC
            LIMIT 50
        ")->fetchAll();

        $stockTotal = (int) $pdo->query("
            SELECT COALESCE(SUM(stock_actual), 0) FROM productos
        ")->fetchColumn();
        $carguesHoy = (int) $pdo->query("
            SELECT COUNT(*) FROM movimientos_bodega
            WHERE tipo = 'CARGUE' AND DATE(fecha_movimiento) = CURDATE()
        ")->fetchColumn();
        $descarguesHoy = (int) $pdo->query("
            SELECT COUNT(*) FROM movimientos_bodega
            WHERE tipo IN ('DESCARGUE', 'TRASLADO') AND DATE(fecha_movimiento) = CURDATE()
        ")->fetchColumn();

        responderBodegas(200, [
            'ok' => true,
            'bodegas' => $bodegas,
            'empleados' => $empleados,
            'inventario' => $inventario,
            'movimientos' => $movimientos,
            'kpis' => [
                'bodegas' => count($bodegas),
                'stock' => $stockTotal,
                'cargues' => $carguesHoy,
                'descargues' => $descarguesHoy
            ]
        ]);
    }

    if ($metodo !== 'POST') {
        responderBodegas(405, ['ok' => false, 'error' => 'Método HTTP no permitido']);
    }

    if ($accion === 'crear_bodega') {
        $nombre = trim((string) ($_POST['nombre'] ?? ''));
        $direccion = trim((string) ($_POST['direccion'] ?? ''));
        $responsable = $_POST['responsable'] ?? '';
        $idResponsable = $responsable === '' ? null : filter_var($responsable, FILTER_VALIDATE_INT);

        $longitud = function ($valor) {
            return function_exists('mb_strlen') ? mb_strlen($valor, 'UTF-8') : strlen($valor);
        };
        if ($nombre === '' || $longitud($nombre) > 100 || $direccion === '' || $longitud($direccion) > 150 ||
            ($responsable !== '' && ($idResponsable === false || $idResponsable <= 0))) {
            responderBodegas(400, ['ok' => false, 'error' => 'Revisa el nombre, ubicación y responsable de la bodega']);
        }

        if ($idResponsable !== null) {
            $consultaResponsable = $pdo->prepare("
                SELECT id_empleado FROM empleados
                WHERE id_empleado = :id AND estado = 'Activo'
            ");
            $consultaResponsable->execute([':id' => $idResponsable]);
            if (!$consultaResponsable->fetchColumn()) {
                responderBodegas(400, ['ok' => false, 'error' => 'Selecciona un empleado activo']);
            }
        }

        $crear = $pdo->prepare("
            INSERT INTO bodegas (nombre_bodega, ubicacion, id_responsable, estado)
            VALUES (:nombre, :ubicacion, :responsable, 'Activa')
        ");
        $crear->execute([
            ':nombre' => $nombre,
            ':ubicacion' => $direccion,
            ':responsable' => $idResponsable
        ]);

        responderBodegas(201, ['ok' => true, 'mensaje' => 'Bodega creada correctamente']);
    }

    if ($accion === 'editar_bodega') {
        $id = filter_var($_POST['id_bodega'] ?? null, FILTER_VALIDATE_INT);
        $nombre = trim((string) ($_POST['nombre'] ?? ''));
        $direccion = trim((string) ($_POST['direccion'] ?? ''));
        $responsable = $_POST['responsable'] ?? '';
        $idResponsable = $responsable === '' ? null : filter_var($responsable, FILTER_VALIDATE_INT);

        if ($id === false || $id <= 0 || $nombre === '' || $direccion === '' ||
            ($responsable !== '' && ($idResponsable === false || $idResponsable <= 0))) {
            responderBodegas(400, ['ok' => false, 'error' => 'Revisa los datos de la bodega']);
        }

        $actualizar = $pdo->prepare("
            UPDATE bodegas
            SET nombre_bodega = :nombre, ubicacion = :direccion, id_responsable = :responsable
            WHERE id_bodega = :id AND estado = 'Activa'
        ");
        $actualizar->execute([
            ':nombre' => $nombre,
            ':direccion' => $direccion,
            ':responsable' => $idResponsable,
            ':id' => $id
        ]);
        if (!$actualizar->rowCount()) {
            responderBodegas(404, ['ok' => false, 'error' => 'La bodega no existe']);
        }
        responderBodegas(200, ['ok' => true, 'mensaje' => 'Bodega actualizada correctamente']);
    }

    if ($accion === 'eliminar_bodega') {
        $id = filter_var($_POST['id_bodega'] ?? null, FILTER_VALIDATE_INT);
        if ($id === false || $id <= 0) {
            responderBodegas(400, ['ok' => false, 'error' => 'La bodega seleccionada no es válida']);
        }

        $productos = $pdo->prepare("SELECT COUNT(*) FROM productos WHERE id_bodega = :id");
        $productos->execute([':id' => $id]);
        if ((int) $productos->fetchColumn() > 0) {
            responderBodegas(409, ['ok' => false, 'error' => 'No se puede eliminar una bodega con productos asociados']);
        }

        $eliminar = $pdo->prepare("DELETE FROM bodegas WHERE id_bodega = :id");
        $eliminar->execute([':id' => $id]);
        if (!$eliminar->rowCount()) {
            responderBodegas(404, ['ok' => false, 'error' => 'La bodega no existe']);
        }
        responderBodegas(200, ['ok' => true, 'mensaje' => 'Bodega eliminada correctamente']);
    }

    if ($accion === 'registrar_movimiento') {
        $tipo = strtoupper(trim((string) ($_POST['tipo_movimiento'] ?? '')));
        $idBodega = filter_var($_POST['bodega_id'] ?? null, FILTER_VALIDATE_INT);
        $productoTexto = trim((string) ($_POST['producto'] ?? ''));
        $cantidad = filter_var($_POST['cantidad'] ?? null, FILTER_VALIDATE_INT);
        $idBodegaDestino = filter_var($_POST['bodega_destino_id'] ?? null, FILTER_VALIDATE_INT);
        $vehiculo = trim((string) ($_POST['vehiculo'] ?? ''));

        if (!in_array($tipo, ['CARGUE', 'DESCARGUE', 'TRASLADO'], true) ||
            $idBodega === false || $idBodega <= 0 || $productoTexto === '' ||
            $cantidad === false || $cantidad <= 0 || $cantidad > 2147483647 ||
            strlen($vehiculo) > 100 ||
            ($tipo === 'TRASLADO' && ($idBodegaDestino === false || $idBodegaDestino <= 0 || $idBodegaDestino === $idBodega))) {
            responderBodegas(400, ['ok' => false, 'error' => 'Verifica el tipo, bodegas, producto y cantidad']);
        }

        $pdo->beginTransaction();
        $consultaBodega = $pdo->prepare("
            SELECT id_bodega FROM bodegas WHERE id_bodega = :id AND estado = 'Activa'
        ");
        $consultaBodega->execute([':id' => $idBodega]);
        if (!$consultaBodega->fetchColumn()) {
            throw new InvalidArgumentException('La bodega seleccionada no está activa');
        }

        if ($tipo === 'TRASLADO') {
            $consultaBodega->execute([':id' => $idBodegaDestino]);
            if (!$consultaBodega->fetchColumn()) {
                throw new InvalidArgumentException('La bodega de destino no está activa');
            }
        }

        $consultaProducto = $pdo->prepare("
            SELECT id_producto, id_bodega, stock_actual, estado
            FROM productos
            WHERE codigo_sku = :codigo OR nombre_producto = :nombre
            ORDER BY (codigo_sku = :codigo_orden) DESC
            LIMIT 1
            FOR UPDATE
        ");
        $consultaProducto->execute([
            ':codigo' => $productoTexto,
            ':nombre' => $productoTexto,
            ':codigo_orden' => $productoTexto
        ]);
        $producto = $consultaProducto->fetch();
        if (!$producto) {
            throw new InvalidArgumentException('No se encontró el producto; créalo primero desde Inventario');
        }
        if ((int) $producto['id_bodega'] !== $idBodega) {
            throw new InvalidArgumentException('El producto no pertenece a la bodega seleccionada');
        }
        if ($producto['estado'] === 'Descontinuado') {
            throw new InvalidArgumentException('No se pueden mover productos descontinuados');
        }

        $stock = (int) $producto['stock_actual'];
        $idProducto = (int) $producto['id_producto'];
        $idBodegaDestinoGuardar = null;

        if ($tipo === 'CARGUE') {
            if ($stock + $cantidad > 2147483647) {
                throw new InvalidArgumentException('La cantidad supera el stock máximo permitido');
            }
            $stock += $cantidad;
        } elseif ($tipo === 'DESCARGUE') {
            if ($cantidad > $stock) {
                throw new InvalidArgumentException('La salida supera las existencias disponibles');
            }
            $stock -= $cantidad;
        } else {
            if ($cantidad !== $stock) {
                throw new InvalidArgumentException('Este producto solo puede trasladarse completo porque está asignado a una sola bodega');
            }
            $idBodegaDestinoGuardar = $idBodegaDestino;
        }

        if ($tipo !== 'TRASLADO') {
            $estadoProducto = $stock > 0 ? 'Disponible' : 'Agotado';
            $actualizarProducto = $pdo->prepare("
                UPDATE productos SET stock_actual = :stock, estado = :estado
                WHERE id_producto = :id
            ");
            $actualizarProducto->execute([
                ':stock' => $stock,
                ':estado' => $estadoProducto,
                ':id' => $idProducto
            ]);
        } else {
            $actualizarProducto = $pdo->prepare("
                UPDATE productos SET id_bodega = :bodega
                WHERE id_producto = :id
            ");
            $actualizarProducto->execute([
                ':bodega' => $idBodegaDestino,
                ':id' => $idProducto
            ]);
        }

        $registrarMovimiento = $pdo->prepare("
            INSERT INTO movimientos_bodega (
                id_producto, id_bodega, id_bodega_destino, id_usuario,
                tipo, cantidad, vehiculo_guia, estado
            ) VALUES (
                :producto, :bodega, :destino, :usuario,
                :tipo, :cantidad, :vehiculo, 'Completado'
            )
        ");
        $registrarMovimiento->execute([
            ':producto' => $idProducto,
            ':bodega' => $idBodega,
            ':destino' => $idBodegaDestinoGuardar,
            ':usuario' => $_SESSION['IdUsuario'] ?? null,
            ':tipo' => $tipo,
            ':cantidad' => $cantidad,
            ':vehiculo' => $vehiculo !== '' ? $vehiculo : null
        ]);
        $pdo->commit();

        responderBodegas(200, ['ok' => true, 'mensaje' => 'Movimiento registrado e inventario actualizado']);
    }

    responderBodegas(400, ['ok' => false, 'error' => 'Acción no válida']);
} catch (InvalidArgumentException $error) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    responderBodegas(400, ['ok' => false, 'error' => $error->getMessage()]);
} catch (PDOException $error) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log($error->getMessage());
    responderBodegas(500, ['ok' => false, 'error' => 'No se pudo guardar la información de bodegas']);
} catch (Throwable $error) {
    if (isset($pdo) && $pdo->inTransaction()) {
        $pdo->rollBack();
    }
    error_log($error->getMessage());
    responderBodegas(500, ['ok' => false, 'error' => 'No se pudo procesar la solicitud']);
}

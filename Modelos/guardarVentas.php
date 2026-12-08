<?php
session_start();
header("Content-Type: application/json");
require_once __DIR__ . "/../Config/Conexion.php";

$datos = json_decode(file_get_contents("php://input"), true);
if (!is_array($datos)) {
    http_response_code(400);
    echo json_encode(["success" => false, "mensaje" => "Datos inválidos"]);
    exit;
}

$accion = $datos["accion"] ?? "crear";
if (!in_array($accion, ["crear", "editar", "eliminar"], true)) {
    http_response_code(400);
    echo json_encode(["success" => false, "mensaje" => "Acción no válida"]);
    exit;
}

if ($accion === "crear") {
    if (empty($datos["cliente"]) ||
        empty($datos["producto"]) ||
        empty($datos["cantidad"]) ||
        empty($datos["metodoPago"]) ||
        empty($datos["estado"])) {
        http_response_code(400);
        echo json_encode(["success" => false, "mensaje" => "Completa todos los campos"]);
        exit;
    }

    $estadosPermitidos = ["Completada", "Pendiente", "Anulada"];
    if (!in_array($datos["estado"], $estadosPermitidos, true)) {
        http_response_code(400);
        echo json_encode(["success" => false, "mensaje" => "Selecciona un estado válido"]);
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
}

try {
    $pdo = (new Conexion())->conectar();

    if (isset($datos["accion"])) {
        $accion = $datos["accion"];

        if ($accion === "editar") {
            $idVenta = filter_var($datos["id_venta"] ?? null, FILTER_VALIDATE_INT);
            $idCliente = filter_var($datos["cliente"] ?? null, FILTER_VALIDATE_INT);
            $idProducto = filter_var($datos["producto"] ?? null, FILTER_VALIDATE_INT);
            $cantidadNueva = filter_var($datos["cantidad"] ?? null, FILTER_VALIDATE_INT);
            $estadosPermitidos = ["Completada", "Pendiente", "Anulada"];
            $metodos = [
                "Efectivo" => "Efectivo",
                "Transferencia" => "Transferencia",
                "Tarjeta" => "Tarjeta",
                "Otro" => "Otro",
                "Nequi" => "Otro",
                "Daviplata" => "Otro"
            ];
            $metodo = $metodos[$datos["metodoPago"] ?? ""] ?? null;
            if ($idVenta === false || $idVenta <= 0 ||
                $idCliente === false || $idCliente <= 0 ||
                $idProducto === false || $idProducto <= 0 ||
                $cantidadNueva === false || $cantidadNueva <= 0 ||
                !in_array($datos["estado"] ?? "", $estadosPermitidos, true) ||
                $metodo === null) {
                throw new RuntimeException("Revisa los datos de la venta");
            }

            $pdo->beginTransaction();
            $consultaVenta = $pdo->prepare("
                SELECT id_cliente, estado, impuesto
                FROM ventas
                WHERE id_venta = :id
                FOR UPDATE
            ");
            $consultaVenta->execute([":id" => $idVenta]);
            $ventaActual = $consultaVenta->fetch();
            if (!$ventaActual) {
                throw new RuntimeException("La venta no existe");
            }

            $consultaCliente = $pdo->prepare("SELECT 1 FROM clientes WHERE id_cliente = :id");
            $consultaCliente->execute([":id" => $idCliente]);
            if (!$consultaCliente->fetchColumn()) {
                throw new RuntimeException("El cliente seleccionado no existe");
            }

            $consultaFactura = $pdo->prepare("SELECT 1 FROM facturas WHERE id_venta = :id LIMIT 1");
            $consultaFactura->execute([":id" => $idVenta]);
            if ($consultaFactura->fetchColumn()) {
                throw new RuntimeException("No se puede editar una venta que ya tiene factura");
            }

            $consultaDetalle = $pdo->prepare("
                SELECT id_detalle, id_producto, id_servicio, cantidad, precio_unitario
                FROM detalle_ventas
                WHERE id_venta = :id
                FOR UPDATE
            ");
            $consultaDetalle->execute([":id" => $idVenta]);
            $detalles = $consultaDetalle->fetchAll();
            if (count($detalles) !== 1 || empty($detalles[0]["id_producto"]) ||
                !empty($detalles[0]["id_servicio"])) {
                throw new RuntimeException("Solo se pueden editar ventas con un único producto");
            }

            $detalleActual = $detalles[0];
            $idProductoAnterior = (int) $detalleActual["id_producto"];
            $idsProductos = array_values(array_unique([$idProductoAnterior, $idProducto]));
            sort($idsProductos, SORT_NUMERIC);
            $productosBloqueados = [];
            $consultaProducto = $pdo->prepare("
                SELECT id_producto, id_bodega, precio_venta, stock_actual, estado
                FROM productos
                WHERE id_producto = :id
                FOR UPDATE
            ");
            foreach ($idsProductos as $idProductoBloqueado) {
                $consultaProducto->execute([":id" => $idProductoBloqueado]);
                $productoBloqueado = $consultaProducto->fetch();
                if (!$productoBloqueado) {
                    throw new RuntimeException("Uno de los productos de la venta ya no existe");
                }
                $productosBloqueados[(int) $productoBloqueado["id_producto"]] = $productoBloqueado;
            }

            $productoNuevo = $productosBloqueados[$idProducto];
            if ($productoNuevo["estado"] === "Descontinuado" &&
                ($idProducto !== $idProductoAnterior ||
                    $cantidadNueva > (int) $detalleActual["cantidad"])) {
                throw new RuntimeException("No se puede asignar un producto descontinuado a la venta");
            }

            $ajustesStock = [];
            $ajustesStock[$idProductoAnterior] = (int) $detalleActual["cantidad"];
            $ajustesStock[$idProducto] = ($ajustesStock[$idProducto] ?? 0) - $cantidadNueva;

            foreach ($ajustesStock as $idProductoAjustado => $ajuste) {
                $productoAjustado = $productosBloqueados[$idProductoAjustado];
                $nuevoStock = (int) $productoAjustado["stock_actual"] + $ajuste;
                if ($nuevoStock < 0) {
                    throw new RuntimeException("No hay suficiente inventario para la cantidad solicitada");
                }
                if ($nuevoStock > 2147483647) {
                    throw new RuntimeException("El inventario supera el máximo permitido");
                }

                if ($ajuste !== 0) {
                    $nuevoEstadoProducto = $productoAjustado["estado"] === "Descontinuado"
                        ? "Descontinuado"
                        : ($nuevoStock > 0 ? "Disponible" : "Agotado");
                    $actualizarStock = $pdo->prepare("
                        UPDATE productos
                        SET stock_actual = :stock, estado = :estado
                        WHERE id_producto = :id
                    ");
                    $actualizarStock->execute([
                        ":stock" => $nuevoStock,
                        ":estado" => $nuevoEstadoProducto,
                        ":id" => $idProductoAjustado
                    ]);

                    $registrarMovimiento = $pdo->prepare("
                        INSERT INTO movimientos_bodega (
                            id_producto, id_bodega, id_usuario, tipo, cantidad, estado
                        ) VALUES (
                            :producto, :bodega, :usuario, :tipo, :cantidad, 'Completado'
                        )
                    ");
                    $registrarMovimiento->execute([
                        ":producto" => $idProductoAjustado,
                        ":bodega" => $productoAjustado["id_bodega"],
                        ":usuario" => $_SESSION["IdUsuario"] ?? null,
                        ":tipo" => $ajuste > 0 ? "CARGUE" : "DESCARGUE",
                        ":cantidad" => abs($ajuste)
                    ]);
                }
            }

            $precio = $idProducto === $idProductoAnterior
                ? (float) $detalleActual["precio_unitario"]
                : (float) $productoNuevo["precio_venta"];
            $subtotal = $precio * $cantidadNueva;
            $impuesto = (float) $ventaActual["impuesto"];
            $actualizarVenta = $pdo->prepare("
                UPDATE ventas
                SET id_cliente = :cliente,
                    subtotal = :subtotal,
                    total = :total,
                    metodo_pago = :metodo,
                    estado = :estado
                WHERE id_venta = :id
            ");
            $actualizarVenta->execute([
                ":cliente" => $idCliente,
                ":subtotal" => $subtotal,
                ":total" => $subtotal + $impuesto,
                ":metodo" => $metodo,
                ":estado" => $datos["estado"],
                ":id" => $idVenta
            ]);

            $actualizarDetalle = $pdo->prepare("
                UPDATE detalle_ventas
                SET id_producto = :producto,
                    id_servicio = NULL,
                    cantidad = :cantidad,
                    precio_unitario = :precio,
                    subtotal_linea = :subtotal
                WHERE id_detalle = :id
            ");
            $actualizarDetalle->execute([
                ":producto" => $idProducto,
                ":cantidad" => $cantidadNueva,
                ":precio" => $precio,
                ":subtotal" => $subtotal,
                ":id" => $detalleActual["id_detalle"]
            ]);

            $pdo->commit();
            echo json_encode(["success" => true, "mensaje" => "Venta actualizada correctamente"]);
            exit;
        }

        if ($accion === "eliminar") {
            $idVenta = filter_var($datos["id_venta"] ?? null, FILTER_VALIDATE_INT);
            if ($idVenta === false || $idVenta <= 0) {
                throw new RuntimeException("La venta seleccionada no es válida");
            }

            $pdo->beginTransaction();
            $venta = $pdo->prepare("SELECT estado FROM ventas WHERE id_venta = :id FOR UPDATE");
            $venta->execute([":id" => $idVenta]);
            $registro = $venta->fetch();
            if (!$registro) {
                throw new RuntimeException("La venta no existe");
            }

            $factura = $pdo->prepare("SELECT id_factura FROM facturas WHERE id_venta = :id LIMIT 1");
            $factura->execute([":id" => $idVenta]);
            if ($factura->fetch()) {
                throw new RuntimeException("No se puede eliminar una venta que ya tiene factura");
            }

            $detalles = $pdo->prepare("
                SELECT id_producto, cantidad
                FROM detalle_ventas
                WHERE id_venta = :id AND id_producto IS NOT NULL
            ");
            $detalles->execute([":id" => $idVenta]);
            foreach ($detalles->fetchAll() as $detalle) {
                $restaurar = $pdo->prepare("
                    UPDATE productos
                    SET stock_actual = stock_actual + :cantidad_suma,
                        estado = CASE
                            WHEN estado = 'Descontinuado' THEN estado
                            WHEN stock_actual + :cantidad_estado > 0 THEN 'Disponible'
                            ELSE 'Agotado'
                        END
                    WHERE id_producto = :producto
                ");
                $restaurar->execute([
                    ":cantidad_suma" => (int) $detalle["cantidad"],
                    ":cantidad_estado" => (int) $detalle["cantidad"],
                    ":producto" => (int) $detalle["id_producto"]
                ]);
            }

            $pdo->prepare("DELETE FROM detalle_ventas WHERE id_venta = :id")
                ->execute([":id" => $idVenta]);
            $eliminar = $pdo->prepare("DELETE FROM ventas WHERE id_venta = :id");
            $eliminar->execute([":id" => $idVenta]);
            $pdo->commit();
            echo json_encode(["success" => true, "mensaje" => "Venta eliminada correctamente"]);
            exit;
        }
    }

    // Inicia la transacción
    $pdo->beginTransaction();
    
    $cliente = $pdo->prepare("SELECT id_cliente FROM clientes WHERE id_cliente = :id");
    // Verifica si el cliente existe
    $cliente->execute([":id" => $datos["cliente"]]); //confirmo que el id del cliente existe en la base de datos
    // Si no existe, lanza una excepción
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

    $idUsuario = $_SESSION["IdUsuario"] ?? null; // Obtiene el ID del usuario de la sesión
    
    if (!$idUsuario) {
        // Si no hay un usuario en sesión, selecciona un usuario activo de la base de datos
        $idUsuario = $pdo->query("SELECT id_usuario FROM usuarios WHERE estado = 'Activo' ORDER BY id_usuario LIMIT 1")->fetchColumn();
        
    }
    if (!$idUsuario) throw new RuntimeException("No hay un usuario disponible");

    
    $ultimo = (int) $pdo->query("SELECT COALESCE(MAX(id_venta), 0) FROM ventas")->fetchColumn();
    //busca el numero de venta mas alto en la base de datos y le suma 1 para generar el nuevo numero de venta
    $numeroVenta = "VTA-" . // asigno el prefijo VTA- al numero de venta
    str_pad((string) // convierte el numero de venta a string para poder usar str_pad
    ($ultimo + 1), 3, "0", STR_PAD_LEFT); // le agrega ceros a la izquierda para que tenga 3 digitos
    
    $precio = (float) $producto["precio_venta"]; // obtengo el precio de venta del producto
    $subtotal = $precio * $cantidad;

    $insertarVenta = $pdo->prepare("
        INSERT INTO ventas (
            numero_venta, id_cliente, id_usuario, subtotal, impuesto, total, metodo_pago, estado
        ) VALUES (
            :numero, :cliente, :usuario, :subtotal, 0, :total, :metodo, :estado
        )
    ");
    $insertarVenta->execute([
        ":numero" => $numeroVenta,
        ":cliente" => $datos["cliente"],
        ":usuario" => $idUsuario,
        ":subtotal" => $subtotal,
        ":total" => $subtotal,
        ":metodo" => $metodo,
        ":estado" => $datos["estado"]
    ]);
    $idVenta = (int) $pdo->lastInsertId(); 
    // obtengo el id de la venta recien insertada para usarlo en la tabla detalle_ventas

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

    // Registra el movimiento de bodega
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

    $pdo->commit(); // Confirma la transacción
    echo json_encode([
        "success" => true,
        "mensaje" => "Venta registrada correctamente",
        "IdVenta" => $idVenta,
        "numeroVenta" => $numeroVenta,
        "total" => $subtotal
    ]);
} catch (Throwable $error) {
    if (isset($pdo) && $pdo->inTransaction()) $pdo->rollBack(); // Si hay un error, revierte la transacción
    error_log($error->getMessage()); // Registra el error en el log = archivo de errores del servidor 
    http_response_code(500);
    echo json_encode([
        "success" => false,
        "mensaje" => $error instanceof RuntimeException ? $error->getMessage() : "No se pudo registrar la venta"
        //si es un error de validacion, muestra el mensaje del error, si es otro tipo de error, muestra un mensaje generico
    ]);
}

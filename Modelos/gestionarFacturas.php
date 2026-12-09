<?php

session_start();
header("Content-Type: application/json; charset=UTF-8");

require_once __DIR__ . "/Facturacion.php";

function responder($estado, $datos)
{
    http_response_code($estado);
    echo json_encode($datos, JSON_UNESCAPED_UNICODE); 
    
}

if (!isset($_SESSION["IdUsuario"])) {
    responder(401, ["success" => false, "mensaje" => "Debes iniciar sesión"]);
    exit;
}

function validarIdVenta($valor)
{
    $idVenta = filter_var($valor, FILTER_VALIDATE_INT, [
        "options" => ["min_range" => 1]
    ]);

    if ($idVenta === false) {
        throw new InvalidArgumentException("La venta seleccionada no es válida");
    }

    return $idVenta;
}

try {
    $facturacion = new Facturacion();
    $metodo = $_SERVER["REQUEST_METHOD"] ?? "GET";

    if ($metodo === "GET") {
        if (isset($_GET["factura"])) {
            $idFactura = filter_var($_GET["factura"], FILTER_VALIDATE_INT, [
                "options" => ["min_range" => 1]
            ]);
            if ($idFactura === false) {
                throw new InvalidArgumentException("La factura seleccionada no es válida");
            }
            responder(200, array_merge(
                ["success" => true],
                $facturacion->obtenerFacturaParaEditar($idFactura)
            ));
            exit;
        }
        if (isset($_GET["venta"])) {
            $venta = $facturacion->obtenerDetalleVenta(validarIdVenta($_GET["venta"]));
            responder(200, ["success" => true, "venta" => $venta]);
        } else {
            responder(200, array_merge(
                ["success" => true],
                $facturacion->obtenerDatos()
            ));
        }
        exit;
    }

    if ($metodo !== "POST") {
        header("Allow: GET, POST");
        responder(405, ["success" => false, "mensaje" => "Método HTTP no permitido"]);
        exit;
    }

    $datos = json_decode(file_get_contents("php://input"), true);
    if (!is_array($datos)) {
        responder(400, ["success" => false, "mensaje" => "La solicitud no contiene datos válidos"]);
        exit;
    }

    $accion = $datos["accion"] ?? "crear";
    if ($accion === "editar_completa") {
        $idFactura = filter_var($datos["id_factura"] ?? null, FILTER_VALIDATE_INT, [ // Valida que el ID de la factura sea un entero positivo
            "options" => ["min_range" => 1]
        ]);
        if ($idFactura === false) {
            throw new InvalidArgumentException("La factura seleccionada no es válida"); // Lanza una excepción si el ID de la factura no es válido
        }
        $facturacion->actualizarFacturaCompleta(
            $idFactura,
            $datos,
            $_SESSION["IdUsuario"] ?? null
        );
        responder(200, ["success" => true, "mensaje" => "Factura y venta actualizadas correctamente"]);
        exit;
    }
    if ($accion === "editar") {
        $idFactura = filter_var($datos["id_factura"] ?? null, FILTER_VALIDATE_INT);
        $observaciones = $datos["observaciones"] ?? "";
        $estado = $datos["estado_dian"] ?? "";
        if ($idFactura === false) throw new InvalidArgumentException("La factura seleccionada no es válida");
        if (!is_string($observaciones) || mb_strlen($observaciones) > 2000) {
            throw new InvalidArgumentException("Las observaciones no son válidas");
        }
        $facturacion->editarFactura($idFactura, trim($observaciones), $estado);
        responder(200, ["success" => true, "mensaje" => "Factura actualizada correctamente"]);
        exit;
    }
    if ($accion === "eliminar") {
        $idFactura = filter_var($datos["id_factura"] ?? null, FILTER_VALIDATE_INT);
        if ($idFactura === false) throw new InvalidArgumentException("La factura seleccionada no es válida");
        $facturacion->eliminarFactura($idFactura);
        responder(200, ["success" => true, "mensaje" => "Factura eliminada correctamente"]);
        exit;
    }

    $idVenta = validarIdVenta($datos["id_venta"] ?? null);
    $observaciones = $datos["observaciones"] ?? "";
    if (!is_string($observaciones) || mb_strlen($observaciones) > 2000) {
        responder(400, ["success" => false, "mensaje" => "Las observaciones no son válidas"]);
        exit;
    }

    $factura = $facturacion->crearFactura($idVenta, trim($observaciones));
    responder(201, [
        "success" => true,
        "mensaje" => "Factura creada correctamente",
        "factura" => $factura
    ]);
} catch (InvalidArgumentException $error) {
    responder(400, ["success" => false, "mensaje" => $error->getMessage()]);
} catch (OutOfBoundsException $error) {
    responder(404, ["success" => false, "mensaje" => $error->getMessage()]);
} catch (DomainException $error) {
    responder(409, ["success" => false, "mensaje" => $error->getMessage()]);
} catch (PDOException $error) {
    error_log($error->getMessage());
    responder(500, ["success" => false, "mensaje" => "No se pudo completar la operación de facturación"]);
} catch (Throwable $error) {
    error_log($error->getMessage());
    responder(500, ["success" => false, "mensaje" => "Ocurrió un error al procesar la factura"]);
}

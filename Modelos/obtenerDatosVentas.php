<?php
session_start();
header("Content-Type: application/json");

if(
    !isset($_SESSION['IdUsuario']) ||
    !isset($_SESSION['IdEmpresa'])
){
    http_response_code(401);

    echo json_encode([
        "success" => false,
        "mensaje" => "Debes iniciar sesion"
    ]);
    exit;
}

require_once "../Config/Conexion.php";

try{
    $conexion = new Conexion();
    $pdo = $conexion->conectar();

      $consultaClientes = $pdo->prepare("
        SELECT IdCliente, Nombre, Apellido
        FROM cliente
        WHERE IdEmpresa = :IdEmpresa
        ORDER BY Nombre ASC
    ");

    $consultaClientes->execute([
        ':IdEmpresa' => $_SESSION['IdEmpresa']
    ]);

    $clientes = $consultaClientes->fetchAll();

    //Consultar los productos que tengan inventario disponible
    $consultaProductos = $pdo->prepare("
        SELECT DISTINCT p.IdProducto, p.Nombre, p.PrecioVenta
        FROM producto p
        INNER JOIN inventario i ON p.IdProducto = i.IdProducto
        WHERE p.IdEmpresa = :IdEmpresa
        AND i.CantidadDisponible > 0
        ORDER BY p.Nombre ASC
    ");

    $consultaProductos->execute([
        ':IdEmpresa' => $_SESSION['IdEmpresa']
    ]);

    $productos = $consultaProductos->fetchAll();

    //Enviar los datos a JavaScript
    echo json_encode([
        "success" => true,
        "clientes" => $clientes,
        "productos" => $productos
    ]);

} catch (Exception $error) {

    error_log($error->getMessage());

    http_response_code(500);

    echo json_encode([
        "success" => false,
        "mensaje" => "No se pudieron cargar los datos"
    ]);
}

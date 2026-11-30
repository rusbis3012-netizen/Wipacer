<?php
session_start();

header("Content-Type: application/json"); //la respuesta sera en formato json

if (
    !isset($_SESSION['IdUsuario']) || // verifica que exista no sea null, y que si tengamos al usuario identificado
    !isset($_SESSION['IdEmpresa'])
){
    http_response_code(401);
    echo json_encode([
        "success" => false,
        "mensaje" => "Debes iniciar sesion para registrar ventas"
    ]);
    exit;
}
require_once "../Config/Conexion.php";


$conexion = new Conexion();
$pdo = $conexion->conectar();



$datos = json_decode(file_get_contents("php://input"), true);
// file_get_contents("php://input" lee la peticion de http

if(!$datos){
    echo json_encode([
        "success" => false,
        "mensaje" => "No se recibieron los datos correctamente"
    ]);
    exit;
}

if (
    empty($datos["cliente"]) ||
    empty($datos["producto"]) ||
    empty($datos["cantidad"]) ||
    empty($datos["metodoPago"])
){
    echo json_encode([
         
        "success" => false,
        "mensaje" => "Todos los campos son obligatorios"
     ]);
    exit;
   
}

if(
    !is_numeric($datos["cantidad"]) || //comprueba que sea numerico
    (int)$datos["cantidad"] != $datos["cantidad"] || 
    $datos["cantidad"] <= 0 // || = o

){
    echo json_encode([
        "success"=> false,
        "mensaje" => "La cantidad y el precio deben ser mayores a cero"
    ]);
    exit;

  
  
}

$consultaCliente = $pdo->prepare("
SELECT IdCliente
FROM cliente
WHERE IdCliente = :IdCliente
AND IdEmpresa = :IdEmpresa
");

$consultaCliente->execute([
    ':IdCliente' => $datos["cliente"],
    ':IdEmpresa' => $_SESSION['IdEmpresa']
]);

$cliente = $consultaCliente->fetch();

if (!$cliente){
    echo json_encode([
        "success" => false,
        "mensaje" => "El cliente no exite o no pertenece a tu empresa"
    ]);
    exit;
}
try{


$pdo->beginTransaction();
// protege el registro de la venta 
//agrupa las operaciones en la bd y si algo falla los podemos deshacer
$consultaProducto = $pdo->prepare("
SELECT 
        i.IdInventario,
        i.CantidadDisponible,
        p.PrecioVenta
    FROM producto p
    INNER JOIN inventario i ON p.IdProducto = i.IdProducto
    WHERE p.IdProducto = :IdProducto
    AND p.IdEmpresa = :IdEmpresa
    AND i.CantidadDisponible >= :Cantidad
    LIMIT 1 FOR UPDATE

");
$consultaProducto->execute([
    ':IdProducto' => $datos["producto"],
    ':IdEmpresa' => $_SESSION['IdEmpresa'],
    ':Cantidad' => $datos["cantidad"]

]);

$producto = $consultaProducto->fetch();
if(!$producto){

$pdo-> rollback();

    echo json_encode([
        "success" => false,
        "mensaje" => "El producto no exite o no tiene suficiente inventario"
    ]);
    exit;
}

$precioReal = $producto['PrecioVenta']; //obtiene el precio de sql
$total = $datos["cantidad"] * $precioReal;



$consultaVenta = $pdo->prepare("
    INSERT INTO venta (
        IdEmpresa,
        IdCliente,
        IdUsuario,
        MetodoPago,
        Estado,
        Total
    ) VALUES (
        :IdEmpresa,
        :IdCliente,
        :IdUsuario,
        :MetodoPago,
        :Estado,
        :Total
    )
");

$consultaVenta->execute([
    ':IdEmpresa' => $_SESSION['IdEmpresa'],
    ':IdCliente' => $datos["cliente"],
    ':IdUsuario' => $_SESSION['IdUsuario'],
    ':MetodoPago' => $datos["metodoPago"],
    ':Estado' => 'Pagada',
    ':Total' => $total
]);

$IdVenta = $pdo->lastInsertId(); // recupera IdVenta y la relaciona con detalle venta 

$consultaDetalle = $pdo->prepare("
    INSERT INTO detalleventa (
        IdVenta,
        IdProducto,
        IdInventario,
        Cantidad,
        PrecioUnitario,
        Subtotal
    ) VALUES (
        :IdVenta,
        :IdProducto,
        :IdInventario,
        :Cantidad,
        :PrecioUnitario,
        :Subtotal
    )
");


$consultaDetalle->execute([
    ':IdVenta' => $IdVenta,
    ':IdProducto' => $datos["producto"],
    ':IdInventario' => $producto['IdInventario'],
    ':Cantidad' => $datos["cantidad"],
    ':PrecioUnitario' => $precioReal,
    ':Subtotal' => $total
]);

$actualizarInventario = $pdo->prepare("
    UPDATE inventario
    SET CantidadDisponible = CantidadDisponible - :Cantidad,
        FechaActualizacion = NOW()
    WHERE IdInventario = :IdInventario
");

$actualizarInventario->execute([
    ':Cantidad' => $datos["cantidad"],
    ':IdInventario' => $producto['IdInventario']
]);

$pdo->commit(); // confirmar los cambios realizados en la transaction

echo json_encode([
    "success" => true,
    "mensaje" => "Venta registrada correctamente",
    "IdVenta" => $IdVenta
]);

}catch (Exception $error){
    if($pdo->inTransaction()){ // verifica que haya una transactiona activa
        $pdo->rollBack(); // deshace los cambios de la transaccion
    }

    error_log($error->getMessage()); 

    http_response_code(500);

    echo json_encode([
        "success" => false,
        "mensaje" => "No se pudo registrar la venta"
    ]);

}

?>
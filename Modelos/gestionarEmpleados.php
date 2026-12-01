<?php

session_start();

header("Content-Type: application/json; charset=UTF-8");

function leerDatos(){
    $datos = json_decode(file_get_contents("php://input"), true);

    if(json_last_error()!== JSON_ERROR_NONE){
        http_response_code(400);
        throw new Exception ("Error al decodificar JSON: " . json_last_error_msg());
    }

    return $datos;
}

function validarEmpleado($datos){
    $documento = $datos ['Documento'] ?? null;
    $fecha = $datos['FechaIngreso'] ?? null;
    $salario = $datos['Salario'] ?? null;
    $estado = $datos['Estado'] ?? null;

    if (
        !is_string($documento) ||
        trim ($documento) === "" ||
        !is_string($fecha) ||
        trim ($fecha) === "" ||
        !is_numeric($salario) ||
        $salario < 0 ||
        !is_string($estado) ||
        trim ($estado) === ""
    ){
        http_response_code(400);
        throw new Exception ("Ingresa los datos del empleado correctamente");
    }

    return [
        "Documento" => trim($documento),
        "FechaIngreso" => $fecha,
        "Salario" => $salario,
        "Estado" => trim($estado)
    ];
}

function validarId($Id){
    $IdEmpleado = filter_var(
        $Id, FILTER_VALIDATE_INT,
        ["options"=> ["min_range" => 1]]
    );

    if($IdEmpleado === false){
        http_response_code(400);
        throw new Exception ("El identificador del empleado no es válido");
    }

    return $IdEmpleado;
}

try{
    if (!isset($_SESSION["IdUsuario"], $_SESSION["IdEmpresa"])){
        http_response_code(401);
        throw new Exception("Inicia sesión para consultar los empleados");
    }

    $metodo = $_SERVER["REQUEST_METHOD"];

    if (!in_array($metodo, ["GET","POST","PUT","DELETE"],true)){
        http_response_code(405);
        throw new Exception ("Metodo HTTP no permitido");
    }

    require_once __DIR__ ."/Empleados.php";

    $empleados = new Empleados();

    if ($metodo !== "GET" && strtolower((string) ($_SESSION["rol"] ?? "")) !== "admin"){
        http_response_code(403);
        throw new Exception ("No tienes permisos para realizar esta accion");
    }

    switch ($metodo){
        case "GET":
            $resultado = [
                "success" => true,
                "rol" => $_SESSION["rol"] ?? "",
                "empleados" =>$empleados->obtenerEmpleados($_SESSION["IdEmpresa"])
            ];

            http_response_code(200);
            break;

        case "POST":
            $datos = validarEmpleado(leerDatos());
            $empleados->guardar($datos, $_SESSION["IdEmpresa"]);
            $resultado =[
                "success" => true,
                "mensaje" => "Empleado creado exitosamente"
            ];

            http_response_code(201);
            break;
        case "PUT":
            $datos = leerDatos();
            $datos["IdEmpleado"] = validarId($datos["IdEmpleado"] ?? null
            );

            $datos = array_merge($datos, validarEmpleado($datos));

            if(!$empleados->editar($datos, $_SESSION["IdEmpresa"])){
                http_response_code(404);
                throw new Exception ("No se encontro el empleado");
            }

            $resultado = [
                "success" => true,
                "mensaje" => "Empleado actualizado correctamente"
            ];

            http_response_code(200);
            break;

        case "DELETE":
            $datos = leerDatos();
            $IdEmpleado = validarId($datos["IdEmpleado"] ?? null
            );
            
            if(!$empleados->eliminar($IdEmpleado, $_SESSION["IdEmpresa"])){
                http_response_code(404);
                throw new Exception("No se encontro el empleado");
            }

            $resultado =[
                "success" => true,
                "mensaje" => "Empleado eliminado correctamente"
            ];

            http_response_code(200);
            break;
    }

    echo json_encode($resultado);
}catch (PDOException $e){
    http_response_code(500);
    echo json_encode([
        "success" => false,
        "mensaje" => "Error en la base de datos"
    ]);

}catch(Exception $e){
    echo json_encode([
        "success" => false,
        "mensaje" => $e->getMessage()
    ]);
}
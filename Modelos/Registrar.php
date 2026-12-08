<?php
require_once __DIR__ . '/../Config/Conexion.php';

header('Content-Type: application/json; charset=utf-8');

function responder($estado, array $respuesta)
{
    http_response_code($estado);

    echo json_encode($respuesta, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
}

$metodo = $_SERVER['REQUEST_METHOD'] ?? '';

try {
    $conexion = (new Conexion())->conectar();

    if ($metodo === 'GET' && isset($_GET['empresas'])) {
        $consulta = $conexion->query(
            "SELECT IdEmpresa, NombreEmpresa
             FROM empresa
             WHERE Estado = 'Activo'
             ORDER BY NombreEmpresa"
        );

        responder(200, ['success' => true, 'empresas' => $consulta->fetchAll()]);
        exit;
    }

    if ($metodo !== 'POST') {
        responder(405, ['success' => false, 'mensaje' => 'Método no permitido.']);
        exit;
    }

    try {
        $datos = json_decode(file_get_contents('php://input'), true, 512, JSON_THROW_ON_ERROR);
    } catch (JsonException $error) {
        responder(400, ['success' => false, 'mensaje' => 'El contenido enviado no es JSON válido.']);
        exit;
    }

    if (!is_array($datos)) {
        responder(400, ['success' => false, 'mensaje' => 'Los datos enviados no son válidos.']);
        exit;
    }

    foreach (['Nombre', 'Apellido', 'Correo', 'Contrasena'] as $campo) {
        if (!isset($datos[$campo]) || !is_string($datos[$campo]) || trim($datos[$campo]) === '') {
            responder(400, ['success' => false, 'mensaje' => 'Completa los campos obligatorios.']);
            exit;
        }
    }

    $nombre = trim($datos['Nombre']);
    $apellido = trim($datos['Apellido']);
    $nombreCompleto = trim($nombre . ' ' . $apellido);
    $longitudNombre = function ($valor) {
        return function_exists('mb_strlen') ? mb_strlen($valor, 'UTF-8') : strlen($valor);
           //mb_strlen("José", "UTF-8") devuelve 4.
           // strlen("José") devuelve 5, porque la é ocupa dos bytes en UTF-8.
    };

    if ($longitudNombre($nombreCompleto) > 120) {
        responder(400, ['success' => false, 'mensaje' => 'El nombre completo no puede superar 120 caracteres.']);
        exit;
    }

    if (strlen($datos['Contrasena']) < 8 || strlen($datos['Contrasena']) > 100) {
        responder(400, ['success' => false, 'mensaje' => 'La contraseña debe tener entre 8 y 100 caracteres.']);
        exit;
    }

    foreach (['Direccion' => 150, 'Telefono' => 20, 'Documento' => 30] as $campo => $maximo) {
        if (isset($datos[$campo]) && !is_string($datos[$campo])) {
            responder(400, ['success' => false, 'mensaje' => 'Los datos de contacto no son válidos.']);
            exit;
        }
        if (isset($datos[$campo]) && $longitudNombre(trim($datos[$campo])) > $maximo) {
            responder(400, ['success' => false, 'mensaje' => 'Revisa la longitud de los datos de contacto.']);
            exit;
        }
    }

    $correo = strtolower(trim($datos['Correo']));
    if ($longitudNombre($correo) > 100 || !filter_var($correo, FILTER_VALIDATE_EMAIL)) {
        responder(400, ['success' => false, 'mensaje' => 'Ingresa un correo válido.']);
        exit;
    }

    $idEmpresa = filter_var($datos['IdEmpresa'] ?? null, FILTER_VALIDATE_INT);
    if ($idEmpresa === false || $idEmpresa === null || $idEmpresa < 1) {
        responder(400, ['success' => false, 'mensaje' => 'Selecciona una empresa válida.']);
        exit;
    }

    $consulta = $conexion->prepare(
        "SELECT 1 FROM empresa WHERE IdEmpresa = :IdEmpresa AND Estado = 'Activo'"
    );
    $consulta->execute([':IdEmpresa' => $idEmpresa]);
    if (!$consulta->fetchColumn()) {
        responder(400, ['success' => false, 'mensaje' => 'La empresa seleccionada no existe o está inactiva.']);
        exit;
    }

    $consulta = $conexion->prepare('SELECT 1 FROM usuarios WHERE correo = :correo');
    $consulta->execute([':correo' => $correo]);
    if ($consulta->fetchColumn()) {
        responder(409, ['success' => false, 'mensaje' => 'Ya existe una cuenta con ese correo.']);
        exit;
    }

    $consulta = $conexion->prepare("SELECT id_rol FROM roles WHERE nombre_rol = 'Empleado'");
    $consulta->execute();
    $idRol = $consulta->fetchColumn();
    if (!$idRol) {
        responder(500, ['success' => false, 'mensaje' => 'No está configurado el rol de empleado.']);
        exit;
    }

    $telefono = isset($datos['Telefono']) && trim($datos['Telefono']) !== '' ? trim($datos['Telefono']) : null;
    $direccion = isset($datos['Direccion']) && trim($datos['Direccion']) !== '' ? trim($datos['Direccion']) : null;
    $documento = isset($datos['Documento']) && trim($datos['Documento']) !== '' ? trim($datos['Documento']) : null;
    $contrasenaHash = password_hash($datos['Contrasena'], PASSWORD_DEFAULT);

    $consulta = $conexion->prepare(
        'INSERT INTO usuarios (
            id_empresa, nombre_completo, correo, password, id_rol, telefono, direccion, documento
         ) VALUES (
            :id_empresa, :nombre_completo, :correo, :password, :id_rol, :telefono, :direccion, :documento
         )'
    );
    $consulta->execute([
        ':id_empresa' => $idEmpresa,
        ':nombre_completo' => $nombreCompleto,
        ':correo' => $correo,
        ':password' => $contrasenaHash,
        ':id_rol' => $idRol,
        ':telefono' => $telefono,
        ':direccion' => $direccion,
        ':documento' => $documento
    ]);

    responder(201, ['success' => true, 'mensaje' => 'La cuenta se registró correctamente.']);
} catch (PDOException $error) {
    error_log($error->getMessage());
    if ($error->getCode() === '23000') {
        //23000 es codigo SQLSTATE para violación de restricción 
        // de integridad (por ejemplo, clave duplicada)
        responder(409, ['success' => false, 'mensaje' => 'Ya existe una cuenta con ese correo.']);
        exit;
    }

    responder(500, ['success' => false, 'mensaje' => 'Error interno al registrar la cuenta.']);
} catch (Throwable $error) {
    //Permite capturar exepciones y errores 
    error_log($error->getMessage());
    responder(500, ['success' => false, 'mensaje' => 'Error interno al registrar la cuenta.']);
}

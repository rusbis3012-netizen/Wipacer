<?php
session_start();
header('Content-Type: application/json; charset=utf-8');

try {
    if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST') {
        http_response_code(405);
        echo json_encode(['success' => false, 'mensaje' => 'Método HTTP no permitido.']);
        exit;
    }

    try {
        $datos = json_decode(file_get_contents('php://input'), true, 512, JSON_THROW_ON_ERROR);
    } catch (JsonException $error) {
        http_response_code(400);
        echo json_encode(['success' => false, 'mensaje' => 'Los datos enviados no son válidos.']);
        exit;
    }

    if (!is_array($datos)) {
        http_response_code(400);
        echo json_encode(['success' => false, 'mensaje' => 'Los datos enviados no son válidos.']);
        exit;
    }

    $correo = $datos['Correo'] ?? null;
    $contrasena = $datos['Contrasena'] ?? null;
    if (!is_string($correo) || !is_string($contrasena) ||
        trim($correo) === '' || $contrasena === '') {
        http_response_code(400);
        echo json_encode(['success' => false, 'mensaje' => 'Correo o contraseña inválidos.']);
        exit;
    }

    require_once __DIR__ . '/../Config/Conexion.php';
    $conexion = (new Conexion())->conectar();
    $consulta = $conexion->prepare("
        SELECT
            u.id_usuario,
            u.id_empresa,
            u.nombre_completo,
            u.password,
            r.nombre_rol
        FROM usuarios u
        INNER JOIN roles r ON r.id_rol = u.id_rol
        WHERE u.correo = :correo AND u.estado = 'Activo'
        LIMIT 1
    ");
    $consulta->execute([':correo' => strtolower(trim($correo))]);
   
    $usuario = $consulta->fetch();//guarda los datos recibidos en usuario 
    
    if (!$usuario || !password_verify($contrasena, $usuario['password'])) {
        http_response_code(401);
        echo json_encode(['success' => false, 'mensaje' => 'Correo o contraseña incorrectos.']);
        exit;
    }


    session_regenerate_id(true);
    $_SESSION['rol'] = strtolower((string) $usuario['nombre_rol']);
    // Almacena el ID del usuario y el ID de la empresa en la sesión
    $_SESSION['IdUsuario'] = (int) $usuario['id_usuario'];
    $_SESSION['IdEmpresa'] = (int) $usuario['id_empresa'];

    echo json_encode([
        'success' => true,
        'rol' => $_SESSION['rol'],
        'nombre' => $usuario['nombre_completo']
    ], JSON_UNESCAPED_UNICODE);// permite enviar caracteres especiales

} catch (PDOException $error) {
    error_log($error->getMessage());
    http_response_code(500);
    echo json_encode(['success' => false, 'mensaje' => 'Error interno al iniciar sesión.']);
} catch (Throwable $error) {
    error_log($error->getMessage());
    http_response_code(500);
    echo json_encode(['success' => false, 'mensaje' => 'Error interno al iniciar sesión.']);
}

<?php
session_start();
$_SESSION = [];
// Destruye la sesión actual
if (ini_get('session.use_cookies')) {
    // Obtiene los parámetros de la cookie de sesión
    $parametros = session_get_cookie_params();
    setcookie(
        session_name(),
        '',
        time() - 42000,
        //coloca una fecha de expira ción en el pasado 
        // para que el navegador elimine la cookie
        $parametros['path'], //ruta de la cookie
        $parametros['domain'],//dominio de la cookie
        $parametros['secure'],//mira si solo se envía a través de HTTPS
        $parametros['httponly']//impide que js acceda a la cookie
    );
}

session_destroy();
header('Location: ../Vistas/Login.html');
exit;

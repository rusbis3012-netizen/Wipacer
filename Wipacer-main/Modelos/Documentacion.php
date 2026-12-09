<?php
session_start();
header('Content-Type: application/json; charset=utf-8');

function responderDocumentacion($estado, array $datos)
{
    http_response_code($estado);
    echo json_encode($datos, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    exit;
}

if (!isset($_SESSION['IdUsuario'])) {
    responderDocumentacion(401, ['success' => false, 'mensaje' => 'Debes iniciar sesión']);
}

require_once __DIR__ . '/../Config/Conexion.php';

try {
    $pdo = (new Conexion())->conectar();
    $metodo = $_SERVER['REQUEST_METHOD'] ?? '';

    if ($metodo === 'GET') {
        $documentos = $pdo->query("
            SELECT
                id_documento AS id,
                codigo_documento AS codigo,
                titulo,
                categoria,
                responsable,
                fecha_emision AS fechaEmision,
                fecha_vencimiento AS fechaVencimiento,
                estado,
                notas
            FROM documentos
            ORDER BY fecha_subida DESC, id_documento DESC
        ")->fetchAll();

        $kpis = $pdo->query("
            SELECT
                COUNT(*) AS total,
                SUM(CASE WHEN estado = 'Por renovar' THEN 1 ELSE 0 END) AS porRenovar,
                SUM(CASE WHEN estado = 'Vigente' THEN 1 ELSE 0 END) AS vigentes,
                SUM(CASE WHEN categoria IN ('Contratista', 'Contabilidad') THEN 1 ELSE 0 END) AS operativos
            FROM documentos
        ")->fetch();

        responderDocumentacion(200, [
            'success' => true,
            'documentos' => $documentos,
            'kpis' => [
                'total' => (int) $kpis['total'],
                'porRenovar' => (int) $kpis['porRenovar'],
                'vigentes' => (int) $kpis['vigentes'],
                'operativos' => (int) $kpis['operativos']
            ]
        ]);
    }

    if ($metodo !== 'POST') {
        responderDocumentacion(405, ['success' => false, 'mensaje' => 'Método no permitido']);
    }

    $datos = json_decode(file_get_contents('php://input'), true);
    if (!is_array($datos)) {
        responderDocumentacion(400, ['success' => false, 'mensaje' => 'Los datos enviados no son válidos']);
    }

    if (($datos['accion'] ?? '') === 'crear') {
        $codigo = trim((string) ($datos['codigo'] ?? ''));
        $titulo = trim((string) ($datos['titulo'] ?? ''));
        $categoria = trim((string) ($datos['categoria'] ?? ''));
        $responsable = trim((string) ($datos['responsable'] ?? ''));
        $fechaEmision = trim((string) ($datos['fechaEmision'] ?? ''));
        $fechaVencimiento = trim((string) ($datos['fechaVencimiento'] ?? ''));
        $estado = trim((string) ($datos['estado'] ?? 'Vigente'));
        $notas = trim((string) ($datos['notas'] ?? ''));
        $categorias = ['Carta de Renovación', 'Contrato', 'Contabilidad', 'Contratista'];
        $estados = ['Vigente', 'Por renovar', 'En revisión', 'Archivado'];
        $esFechaValida = function ($fecha) {
            $objetoFecha = DateTime::createFromFormat('!Y-m-d', $fecha);
            return $objetoFecha && $objetoFecha->format('Y-m-d') === $fecha;
        };
        $longitud = function ($valor) {
            return function_exists('mb_strlen') ? mb_strlen($valor, 'UTF-8') : strlen($valor);
        };

        if ($codigo === '' || $longitud($codigo) > 50 || $titulo === '' || $longitud($titulo) > 150 ||
            !in_array($categoria, $categorias, true) || $responsable === '' || $longitud($responsable) > 150 ||
            !$esFechaValida($fechaEmision) ||
            ($fechaVencimiento !== '' && !$esFechaValida($fechaVencimiento)) ||
            !in_array($estado, $estados, true) || $longitud($notas) > 65535) {
            responderDocumentacion(400, ['success' => false, 'mensaje' => 'Revisa los datos del documento']);
        }

        if ($fechaVencimiento !== '' && $fechaVencimiento < $fechaEmision) {
            responderDocumentacion(400, ['success' => false, 'mensaje' => 'El vencimiento no puede ser anterior a la emisión']);
        }

        $tiposDocumento = [
            'Contrato' => 'Contrato',
            'Contabilidad' => 'Reporte',
            'Contratista' => 'Certificado',
            'Carta de Renovación' => 'Otro'
        ];
        $insertar = $pdo->prepare("
            INSERT INTO documentos (
                codigo_documento, titulo, tipo_documento, categoria, responsable,
                fecha_emision, fecha_vencimiento, estado, notas, id_usuario_subida
            ) VALUES (
                :codigo, :titulo, :tipo, :categoria, :responsable,
                :emision, :vencimiento, :estado, :notas, :usuario
            )
        ");
        $insertar->execute([
            ':codigo' => $codigo,
            ':titulo' => $titulo,
            ':tipo' => $tiposDocumento[$categoria],
            ':categoria' => $categoria,
            ':responsable' => $responsable,
            ':emision' => $fechaEmision,
            ':vencimiento' => $fechaVencimiento !== '' ? $fechaVencimiento : null,
            ':estado' => $estado,
            ':notas' => $notas !== '' ? $notas : null,
            ':usuario' => $_SESSION['IdUsuario']
        ]);

        responderDocumentacion(201, ['success' => true, 'mensaje' => 'Documento registrado correctamente']);
    }

    if (($datos['accion'] ?? '') === 'editar') {
        $id = filter_var($datos['id'] ?? null, FILTER_VALIDATE_INT);
        $titulo = trim((string) ($datos['titulo'] ?? ''));
        $categoria = trim((string) ($datos['categoria'] ?? ''));
        $responsable = trim((string) ($datos['responsable'] ?? ''));
        $fechaEmision = trim((string) ($datos['fechaEmision'] ?? ''));
        $fechaVencimiento = trim((string) ($datos['fechaVencimiento'] ?? ''));
        $estado = trim((string) ($datos['estado'] ?? ''));
        $notas = trim((string) ($datos['notas'] ?? ''));
        $categorias = ['Carta de Renovación', 'Contrato', 'Contabilidad', 'Contratista'];
        $estados = ['Vigente', 'Por renovar', 'En revisión', 'Archivado'];

        if ($id === false || $id <= 0 || $titulo === '' || $responsable === '' ||
            !in_array($categoria, $categorias, true) || !in_array($estado, $estados, true)) {
            responderDocumentacion(400, ['success' => false, 'mensaje' => 'Revisa los datos del documento']);
        }

        $actualizar = $pdo->prepare("
            UPDATE documentos SET
                titulo = :titulo,
                categoria = :categoria,
                responsable = :responsable,
                fecha_emision = :emision,
                fecha_vencimiento = :vencimiento,
                estado = :estado,
                notas = :notas
            WHERE id_documento = :id
        ");
        $actualizar->execute([
            ':titulo' => $titulo,
            ':categoria' => $categoria,
            ':responsable' => $responsable,
            ':emision' => $fechaEmision,
            ':vencimiento' => $fechaVencimiento !== '' ? $fechaVencimiento : null,
            ':estado' => $estado,
            ':notas' => $notas !== '' ? $notas : null,
            ':id' => $id
        ]);
        if (!$actualizar->rowCount()) {
            responderDocumentacion(404, ['success' => false, 'mensaje' => 'El documento no existe']);
        }
        responderDocumentacion(200, ['success' => true, 'mensaje' => 'Documento actualizado']);
    }

    if (($datos['accion'] ?? '') === 'eliminar') {
        $id = filter_var($datos['id'] ?? null, FILTER_VALIDATE_INT);
        if ($id === false || $id <= 0) {
            responderDocumentacion(400, ['success' => false, 'mensaje' => 'El documento seleccionado no es válido']);
        }

        $eliminar = $pdo->prepare('DELETE FROM documentos WHERE id_documento = :id');
        $eliminar->execute([':id' => $id]);
        if ($eliminar->rowCount() === 0) {
            responderDocumentacion(404, ['success' => false, 'mensaje' => 'El documento ya no existe']);
        }

        responderDocumentacion(200, ['success' => true, 'mensaje' => 'Documento eliminado']);
    }

    responderDocumentacion(400, ['success' => false, 'mensaje' => 'Acción no válida']);
} catch (PDOException $error) {
    error_log($error->getMessage());
    if ($error->getCode() === '23000') {
        responderDocumentacion(409, ['success' => false, 'mensaje' => 'Ese código de documento ya está registrado']);
    }
    responderDocumentacion(500, ['success' => false, 'mensaje' => 'No se pudo guardar la documentación']);
} catch (Throwable $error) {
    error_log($error->getMessage());
    responderDocumentacion(500, ['success' => false, 'mensaje' => 'No se pudo procesar la solicitud']);
}

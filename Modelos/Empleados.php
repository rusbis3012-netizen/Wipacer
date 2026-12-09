<?php

require_once __DIR__ . '/../Config/Conexion.php';

class Empleados{
    private $conexion;
    private $tabla;
    private $columnas = [];
    private $tieneIdEmpresa = false;
    private $tipoEstado = "";

    public function __construct()
    {
        $conexionDB = new Conexion();
        $this->conexion = $conexionDB->conectar();

        $tablas = $this->conexion->query("SHOW TABLES")->fetchAll(PDO::FETCH_COLUMN);
        $tablasNormalizadas = array_map("strtolower", $tablas);
        $indiceTabla = array_search("empleado", $tablasNormalizadas, true);

        if ($indiceTabla === false) {
            $indiceTabla = array_search("empleados", $tablasNormalizadas, true);
        }

        if ($indiceTabla === false) {
            throw new RuntimeException("No se encontró la tabla de empleados");
        }

        $this->tabla = $tablas[$indiceTabla];
        $columnasTabla = $this->conexion
            ->query("SHOW COLUMNS FROM `" . $this->tabla . "`")
            ->fetchAll();

        $nombresColumnas = [
            "IdEmpleado" => ["idempleado", "id_empleado"],
            "IdEmpresa" => ["idempresa", "id_empresa"],
            "Documento" => ["documento"],
            "Nombres" => ["nombres", "nombre"],
            "Apellidos" => ["apellidos", "apellido"],
            "Telefono" => ["telefono"],
            "Cargo" => ["cargo"],
            "FechaIngreso" => ["fechaingreso", "fecha_ingreso"],
            "Salario" => ["salario"],
            "Estado" => ["estado"]
        ];

        foreach ($nombresColumnas as $nombreCanonico => $alternativas) {
            foreach ($columnasTabla as $columna) {
                if (in_array(strtolower($columna["Field"]), $alternativas, true)) {
                    $this->columnas[$nombreCanonico] = $columna["Field"];
                    if ($nombreCanonico === "Estado") {
                        $this->tipoEstado = $columna["Type"];
                    }
                    break;
                }
            }
        }

        foreach (["IdEmpleado", "Documento", "FechaIngreso", "Salario", "Estado"] as $requerida) {
            if (!isset($this->columnas[$requerida])) {
                throw new RuntimeException("Falta la columna requerida de empleados: " . $requerida);
            }
        }

        $this->tieneIdEmpresa = isset($this->columnas["IdEmpresa"]);
    }

    private function columna($nombreCanonico)
    {
        return "`" . $this->columnas[$nombreCanonico] . "`";
    }

    private function normalizarEmpleado($empleado)
    {
        $normalizado = [
            "IdEmpleado" => $empleado["IdEmpleado"],
            "Documento" => $empleado["Documento"],
            "Nombres" => $empleado["Nombres"],
            "Apellidos" => $empleado["Apellidos"],
            "Telefono" => $empleado["Telefono"],
            "Cargo" => $empleado["Cargo"],
            "FechaIngreso" => $empleado["FechaIngreso"],
            "Salario" => $empleado["Salario"],
            "Estado" => $empleado["Estado"]
        ];

        if ($normalizado["Estado"] === "Inacivo") {
            $normalizado["Estado"] = "Inactivo";
        }

        return $normalizado;
    }

    public function obtenerEmpleados($idEmpresa)
    {
        $campos = [];
        foreach (["IdEmpleado", "Documento", "Nombres", "Apellidos", "Telefono", "Cargo", "FechaIngreso", "Salario", "Estado"] as $nombre) {
            $campos[] = isset($this->columnas[$nombre])
                ? $this->columna($nombre) . " AS `" . $nombre . "`"
                : "NULL AS `" . $nombre . "`";
        }

        $sql = "SELECT " . implode(", ", $campos) . " FROM `" . $this->tabla . "`";
        $parametros = [];

        if ($this->tieneIdEmpresa) {
            $sql .= " WHERE " . $this->columna("IdEmpresa") . " = :IdEmpresa";
            $parametros[":IdEmpresa"] = $idEmpresa;
        }

        $sql .= " ORDER BY " . $this->columna("IdEmpleado") . " ASC";
        $consulta = $this->conexion->prepare($sql);
        $consulta->execute($parametros);
        $empleados = $consulta->fetchAll();

        foreach ($empleados as &$empleado) {
            $empleado = $this->normalizarEmpleado($empleado);
        }
        unset($empleado);

        return $empleados;
    }

    private function estadoParaBase($estado)
    {
        $usaInacivo = stripos($this->tipoEstado, "'Inacivo'") !== false;
        $usaInactivo = stripos($this->tipoEstado, "'Inactivo'") !== false;

        return $estado === "Inactivo" && $usaInacivo && !$usaInactivo
            ? "Inacivo"
            : $estado;
    }

    public function guardar($datos, $idEmpresa)
    {
        $campos = ["Documento", "Nombres", "Apellidos", "Telefono", "Cargo", "FechaIngreso", "Salario", "Estado"];
        $columnas = [];
        $valores = [];
        $parametros = [];

        if ($this->tieneIdEmpresa) {
            $columnas[] = $this->columna("IdEmpresa");
            $valores[] = ":IdEmpresa";
            $parametros[":IdEmpresa"] = $idEmpresa;
        }

        foreach ($campos as $campo) {
            if (!isset($this->columnas[$campo])) {
                continue;
            }

            $columnas[] = $this->columna($campo);
            $valores[] = ":" . $campo;
            $parametros[":" . $campo] = $campo === "Estado"
                ? $this->estadoParaBase($datos[$campo])
                : ($datos[$campo] ?? null);
        }

        $sql = "INSERT INTO `" . $this->tabla . "` (" . implode(", ", $columnas) . ")
                VALUES (" . implode(", ", $valores) . ")";

        $consulta = $this->conexion->prepare($sql);
        return $consulta->execute($parametros);
    }

    public function eliminar($idEmpleado, $idEmpresa)
    {
        $sql = "DELETE FROM `" . $this->tabla . "` WHERE " . $this->columna("IdEmpleado") . " = :IdEmpleado";
        $parametros = [":IdEmpleado" => $idEmpleado];

        if ($this->tieneIdEmpresa) {
            $sql .= " AND " . $this->columna("IdEmpresa") . " = :IdEmpresa";
            $parametros[":IdEmpresa"] = $idEmpresa;
        }

        $consulta = $this->conexion->prepare($sql);
        $consulta->execute($parametros);
        return $consulta->rowCount() > 0;
    }

    public function editar($datos, $idEmpresa){
        $campos = ["Documento", "Nombres", "Apellidos", "Telefono", "Cargo", "FechaIngreso", "Salario", "Estado"];
        $actualizaciones = [];
        $parametros = [":IdEmpleado" => $datos["IdEmpleado"]];

        foreach ($campos as $campo) {
            if (!isset($this->columnas[$campo])) {
                continue;
            }

            $actualizaciones[] = $this->columna($campo) . " = :" . $campo;
            $parametros[":" . $campo] = $campo === "Estado"
                ? $this->estadoParaBase($datos[$campo])
                : ($datos[$campo] ?? null);
        }

        $sql = "UPDATE `" . $this->tabla . "` SET " . implode(", ", $actualizaciones)
            . " WHERE " . $this->columna("IdEmpleado") . " = :IdEmpleado";

        if ($this->tieneIdEmpresa) {
            $sql .= " AND " . $this->columna("IdEmpresa") . " = :IdEmpresa";
            $parametros[":IdEmpresa"] = $idEmpresa;
        }

        $consulta  = $this->conexion->prepare($sql);
        $consulta->execute($parametros);

        if ($consulta->rowCount() > 0){
            return true;
        }

        $sqlVerificar = "SELECT " . $this->columna("IdEmpleado") . " FROM `" . $this->tabla
            . "` WHERE " . $this->columna("IdEmpleado") . " = :IdEmpleado";
        $parametrosVerificar = [":IdEmpleado" => $datos["IdEmpleado"]];
        if ($this->tieneIdEmpresa) {
            $sqlVerificar .= " AND " . $this->columna("IdEmpresa") . " = :IdEmpresa";
            $parametrosVerificar[":IdEmpresa"] = $idEmpresa;
        }
        $verificar = $this->conexion->prepare($sqlVerificar);

        $verificar->execute($parametrosVerificar);
        return (bool) $verificar->fetchColumn();
    }
}
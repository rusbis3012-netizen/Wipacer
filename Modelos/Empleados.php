<?php

require_once __DIR__ . '/../Config/Conexion.php';

class Empleados{
    private $conexion;
    private $tieneIdEmpresa = false;
    private $tipoEstado = "";

    public function __construct()
    {
        $conexionDB = new Conexion();
        $this->conexion = $conexionDB->conectar();

        foreach ($this->conexion->query("SHOW COLUMNS FROM empleado")->fetchAll() as $columna) {
            if ($columna["Field"] === "IdEmpresa") {
                $this->tieneIdEmpresa = true;
            }
            if ($columna["Field"] === "Estado") {
                $this->tipoEstado = $columna["Type"];
            }
        }
    }

    public function obtenerEmpleados($idEmpresa)
    {
        $sql = "SELECT * FROM empleado";
        $parametros = [];

        if ($this->tieneIdEmpresa) {
            $sql .= " WHERE IdEmpresa = :IdEmpresa";
            $parametros[":IdEmpresa"] = $idEmpresa;
        }

        $sql .= " ORDER BY IdEmpleado ASC";
        $consulta = $this->conexion->prepare($sql);
        $consulta->execute($parametros);
        $empleados = $consulta->fetchAll();

        foreach ($empleados as &$empleado) {
            if ($empleado["Estado"] === "Inacivo") {
                $empleado["Estado"] = "Inactivo";
            }
        }
        unset($empleado);

        return $empleados;
    }

    private function estadoParaBase($estado)
    {
        $usaInacivo = strpos($this->tipoEstado, "'Inacivo'") !== false;
        $usaInactivo = strpos($this->tipoEstado, "'Inactivo'") !== false;

        return $estado === "Inactivo" && $usaInacivo && !$usaInactivo
            ? "Inacivo"
            : $estado;
    }

    public function guardar($datos, $idEmpresa)
    {
        $columnas = ["Documento", "FechaIngreso", "Salario", "Estado"];
        $parametros = [
            ":Documento" => $datos["Documento"],
            ":FechaIngreso" => $datos["FechaIngreso"],
            ":Salario" => $datos["Salario"],
            ":Estado" => $this->estadoParaBase($datos["Estado"])
        ];

        if ($this->tieneIdEmpresa) {
            array_unshift($columnas, "IdEmpresa");
            $parametros[":IdEmpresa"] = $idEmpresa;
        }

        $valores = array_map(function ($columna) {
            return ":" . $columna;
        }, $columnas);
        $sql = "INSERT INTO empleado (" . implode(", ", $columnas) . ")
                VALUES (" . implode(", ", $valores) . ")";

        $consulta = $this->conexion->prepare($sql);
        return $consulta->execute($parametros);
    }

    public function eliminar($idEmpleado, $idEmpresa)
    {
        $sql = "DELETE FROM empleado WHERE IdEmpleado = :IdEmpleado";
        $parametros = [":IdEmpleado" => $idEmpleado];

        if ($this->tieneIdEmpresa) {
            $sql .= " AND IdEmpresa = :IdEmpresa";
            $parametros[":IdEmpresa"] = $idEmpresa;
        }

        $consulta = $this->conexion->prepare($sql);
        $consulta->execute($parametros);
        return $consulta->rowCount() > 0;
    }

    public function editar($datos, $idEmpresa){
        $sql = "UPDATE empleado SET 
        Documento = :Documento,
        FechaIngreso = :FechaIngreso,
        Salario = :Salario,
        Estado = :Estado
        WHERE IdEmpleado = :IdEmpleado";

        $parametros = [
            ":Documento" => $datos["Documento"],
            ":FechaIngreso" => $datos["FechaIngreso"],
            ":Salario" => $datos["Salario"],
            ":Estado" => $this->estadoParaBase($datos["Estado"]),
            ":IdEmpleado" => $datos["IdEmpleado"]
        ];

        if ($this->tieneIdEmpresa) {
            $sql .= " AND IdEmpresa = :IdEmpresa";
            $parametros[":IdEmpresa"] = $idEmpresa;
        }

        $consulta  = $this->conexion->prepare($sql);
        $consulta->execute($parametros);

        if ($consulta->rowCount()>0){
            return true;
        }

        $sqlVerificar = "SELECT IdEmpleado FROM empleado WHERE IdEmpleado = :IdEmpleado";
        $parametrosVerificar = [":IdEmpleado" => $datos["IdEmpleado"]];
        if ($this->tieneIdEmpresa) {
            $sqlVerificar .= " AND IdEmpresa = :IdEmpresa";
            $parametrosVerificar[":IdEmpresa"] = $idEmpresa;
        }
        $verificar = $this->conexion->prepare($sqlVerificar);

        $verificar->execute($parametrosVerificar);
        return (bool) $verificar->fetchColumn();
    }
}
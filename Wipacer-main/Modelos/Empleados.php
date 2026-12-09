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
        $columnas = [];//almacenara los nombres reales de las columnas de la tabla.
        $valores = [];//almacenara los marcadores de parametros para la consulta preparada.
        $parametros = [];//almacenara los valores reales del empleado.

        if ($this->tieneIdEmpresa) {//$this->tieneIdEmpresa:indica si la tabla de empleados tiene la columna IdEmpresa.
            $columnas[] = $this->columna("IdEmpresa");//llamada al metodo columna para obtener el nombre real de la columna IdEmpresa.
            $valores[] = ":IdEmpresa";//agrega un marcador de parametro para la columna IdEmpresa.
            $parametros[":IdEmpresa"] = $idEmpresa;//Guarda el valor del IdEmpresa en el arreglo de parametros.
        }

        foreach ($campos as $campo) {//foreach recorre uno por uno los elementos del areglo $campos.
            if (!isset($this->columnas[$campo])) {
                //isset():verifica si esta definida.
                //!:significa negacion, si no esta definida la columna, se omite y se continua con el siguiente campo..
                //continue:hace que salte ese campo y continue con el siguiente
                continue;
            }

            $columnas[] = $this->columna($campo);//agrega el nombre real de la columna al arreglo de columnas
            $valores[] = ":" . $campo;//agrega un marcador de parametro para la columna al arreglo de valores.
            $parametros[":" . $campo] = $campo === "Estado"//Si el campo actual es exactamente Estado
                ? $this->estadoParaBase($datos[$campo])//Adapta el estado al valor que acepta la base de datos
                : ($datos[$campo] ?? null);//Si el campo no es Estado, se asigna el valor del campo del empleado o null si no existe.
        }
       
       
        //$this->tabla:contiene el nombre de l tabla donde se guardara el empleado.
        $sql = "INSERT INTO `" . $this->tabla . "` (" . implode(", ", $columnas) . ")
                VALUES (" . implode(", ", $valores) . ")";
        //implode(",", $columnas):convierte el arreglo de columnas en una cadena separada por comaas.
        //values: indica los valores que se van a insertar.
        //implode(",",$valores):convierte los marcadores en una cadena separada por comas.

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

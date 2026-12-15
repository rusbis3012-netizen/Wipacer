<?php
class Conexion
{
    private $host;
    private $puerto;
    private $baseDatos;
    private $user;
    private $password;

    public function __construct()
    {
        $this->host = getenv('WIPACER_DB_HOST') ?: '127.0.0.1';
        $this->puerto = getenv('WIPACER_DB_PORT') ?: '3306';
        $this->baseDatos = getenv('WIPACER_DB_NAME') ?: 'bd_wipacer';
        $this->user = getenv('WIPACER_DB_USER') ?: 'root';
        $password = getenv('WIPACER_DB_PASSWORD');
        $this->password = $password === false ? '' : $password;
    }

    public function conectar()
    {
        $dsn = "mysql:host={$this->host};port={$this->puerto};dbname={$this->baseDatos};charset=utf8mb4";

        return new PDO($dsn, $this->user, $this->password, [
            PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES => false,
        ]);
    }
}
document.addEventListener("DOMContentLoaded", cargarResumen);

function escaparHTML(valor) {
    const elemento = document.createElement("span");
    elemento.textContent = valor ?? "";
    return elemento.innerHTML;
}

function tiempoRelativo(fecha) {
    const minutos = Math.max(0, Math.floor((Date.now() - new Date(fecha).getTime()) / 60000));
    if (!Number.isFinite(minutos)) return "";
    if (minutos < 1) return "Ahora";
    if (minutos < 60) return `Hace ${minutos} min`;
    const horas = Math.floor(minutos / 60);
    if (horas < 24) return `Hace ${horas} h`;
    return `Hace ${Math.floor(horas / 24)} días`;
}

function fechaEnEspañol(fecha) {
    return new Intl.DateTimeFormat("es-CO", {
        weekday: "long",
        day: "numeric",
        month: "long"
    }).format(fecha);
}

async function cargarResumen() {
    const conexion = document.getElementById("estadoConexion");
    try {
        const respuesta = await fetch("../Modelos/Welcome.php");
        const resultado = await respuesta.json();
        if (!respuesta.ok || !resultado.success) {
            throw new Error(resultado.mensaje || "No se pudo cargar el resumen");
        }

        const nombre = resultado.usuario || "Usuario";
        const empresa = resultado.empresa || "Mi empresa";
        const nombreCorto = nombre.split(/\s+/)[0];
        const ahora = new Date();
        document.getElementById("welcomeSaludo").textContent =
            `${ahora.getHours() < 12 ? "Buenos días" : ahora.getHours() < 19 ? "Buenas tardes" : "Buenas noches"}, ${nombreCorto}`;
        document.getElementById("welcomeFecha").textContent =
            `${fechaEnEspañol(ahora)} · ${empresa}`;
        document.getElementById("nombreEmpresa").textContent = empresa;
        document.getElementById("nombreUsuario").textContent = nombre;
        document.getElementById("empresaUsuario").textContent = empresa;

        const kpis = resultado.kpis;
        document.getElementById("kpiVentasMes").textContent =
            Number(kpis.ventasMes || 0).toLocaleString("es-CO", { style: "currency", currency: "COP", maximumFractionDigits: 0 });
        document.getElementById("kpiUnidades").textContent = Number(kpis.unidades || 0).toLocaleString("es-CO");
        document.getElementById("detalleInventario").textContent =
            `En ${Number(kpis.bodegas || 0)} bodegas activas`;
        document.getElementById("kpiFacturas").textContent = Number(kpis.facturasMes || 0).toLocaleString("es-CO");
        document.getElementById("kpiAlertas").textContent = Number(kpis.alertas || 0).toLocaleString("es-CO");

        const actividades = Array.isArray(resultado.actividades) ? resultado.actividades : [];
        const contenedor = document.getElementById("actividadReciente");
        contenedor.innerHTML = actividades.length
            ? actividades.map(actividad => {
                const clase = actividad.tipo === "venta" ? "activity-sale" : "activity-stock";
                return `<div class="activity-row">
                    <span class="activity-dot ${clase}"></span>
                    <span><strong>${escaparHTML(actividad.titulo)}</strong><small>${escaparHTML(actividad.detalle)}</small></span>
                    <time>${escaparHTML(tiempoRelativo(actividad.fecha))}</time>
                </div>`;
            }).join("")
            : `<div class="activity-row">
                <span class="activity-dot activity-sale"></span>
                <span><strong>Sin actividad reciente</strong><small>Las ventas y movimientos aparecerán aquí.</small></span>
            </div>`;

        document.getElementById("ultimaSincronizacion").textContent =
            new Intl.DateTimeFormat("es-CO", { hour: "2-digit", minute: "2-digit" }).format(ahora);
        document.getElementById("estadoSistema").innerHTML =
            '<span class="app-branch-dot"></span>Datos actualizados';
        conexion.textContent = "Estable";
    } catch (error) {
        console.error(error);
        conexion.textContent = "Sin conexión";
        document.getElementById("estadoSistema").textContent = "No se pudo actualizar";
    }
}

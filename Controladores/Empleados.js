const listaEmpleados = document.getElementById("listaEmpleados");
const formularioEmpleado = document.getElementById("formEmpleado");
const mensajeEmpleado = document.getElementById("mensajeEmpleado");
const buscarEmpleado = document.getElementById("buscarEmpleado");
const filtroEstado = document.getElementById("filtroEstado");

let empleados = [];
let empleadoEnEdicion = null;

const formatoMoneda = new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0
});

async function solicitarApi(metodo, datos) {
    const opciones = {
        method: metodo,
        headers:{"Content-Type": "application/json"}
    };

    if (datos){
        opciones.body = JSON.stringify(datos);
    }

    const respuesta = await fetch("../Modelos/gestionarEmpleados.php", opciones);
    const resultado = await respuesta.json();
    
    if(!respuesta.ok || !resultado.success){
        throw new Error(resultado.mensaje || "Error en la solicitud");
    }

    return resultado;
}

async function cargarEmpleados(){
    try{
        const resultado = await solicitarApi("GET");
        empleados = Array.isArray(resultado.empleados) ? resultado.empleados : [];
        actualizarMetricas();
        renderizarEmpleados();
    }catch(error){
        console.error(error);
        listaEmpleados.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-danger">No se pudieron cargar los empleados.</td></tr>';
    }
}

function actualizarMetricas() {
    const activos = empleados.filter(empleado => empleado.Estado === "Activo").length;
    const inactivos = empleados.length - activos;
    const totalSalarios = empleados.reduce((total, empleado) => {
        return total + (Number(empleado.Salario) || 0);
    }, 0);

    const metricas = {
        empleadosTotales: empleados.length,
        empleadosActivos: activos,
        empleadosInactivos: inactivos,
        salariosRegistrados: formatoMoneda.format(totalSalarios)
    };

    Object.entries(metricas).forEach(([id, valor]) => {
        const elemento = document.getElementById(id);
        if (elemento) elemento.textContent = valor;
    });
}

function crearBotonAccion(icono, clase, titulo, idEmpleado) {
    const boton = document.createElement("button");
    boton.type = "button";
    boton.className = `btn btn-sm ${clase} me-1`;
    boton.title = titulo;
    boton.setAttribute("aria-label", titulo);
    boton.dataset.idEmpleado = idEmpleado;

    const iconoElemento = document.createElement("i");
    iconoElemento.className = icono;
    iconoElemento.setAttribute("aria-hidden", "true");
    boton.appendChild(iconoElemento);
    return boton;
}

function renderizarEmpleados() {
    listaEmpleados.replaceChildren();

    const textoBusqueda = buscarEmpleado?.value.trim().toLowerCase() || "";
    const estadoSeleccionado = filtroEstado?.value || "";
    const empleadosFiltrados = empleados.filter(empleado => {
        const coincideDocumento = String(empleado.Documento || "").toLowerCase().includes(textoBusqueda);
        const coincideEstado = !estadoSeleccionado || empleado.Estado === estadoSeleccionado;
        return coincideDocumento && coincideEstado;
    });

    if (empleadosFiltrados.length === 0) {
        const fila = document.createElement("tr");
        const celda = document.createElement("td");
        celda.colSpan = 6;
        celda.className = "text-center py-4 text-muted";
        celda.textContent = empleados.length === 0
            ? "No hay empleados para mostrar."
            : "No se encontraron empleados con esos filtros.";
        fila.appendChild(celda);
        listaEmpleados.appendChild(fila);
        return;
    }

    empleadosFiltrados.forEach((empleado, indice) => {
        const fila = document.createElement("tr");

        const numero = document.createElement("td");
        numero.textContent = indice + 1;

        const documento = document.createElement("td");
        documento.textContent = empleado.Documento || "";

        const fecha = document.createElement("td");
        fecha.textContent = empleado.FechaIngreso || "";

        const salario = document.createElement("td");
        salario.textContent = formatoMoneda.format(Number(empleado.Salario) || 0);

        const estado = document.createElement("td");
        const estadoTexto = empleado.Estado === "Activo" ? "Activo" : "Inactivo";
        const insignia = document.createElement("span");
        insignia.className = estadoTexto === "Activo"
            ? "badge bg-success-subtle text-success"
            : "badge bg-secondary-subtle text-secondary";
        insignia.textContent = estadoTexto;
        estado.appendChild(insignia);

        const acciones = document.createElement("td");
        acciones.appendChild(crearBotonAccion(
            "bi bi-eye",
            "Ver empleado",
            "btn-outline-secondary",
            empleado.IdEmpleado
        ));
        acciones.appendChild(crearBotonAccion(
            "bi bi-pencil-square",
            "btn-outline-primary",
            "Editar empleado",
            empleado.IdEmpleado
        ));
        acciones.appendChild(crearBotonAccion(
            "bi bi-trash",
            "btn-outline-danger",
            "Eliminar empleado",
            empleado.IdEmpleado
        ));

        fila.append(numero, documento, fecha, salario, estado, acciones);
        listaEmpleados.appendChild(fila);
    });
}

formularioEmpleado.addEventListener("submit", async event => {
    event.preventDefault();
    mensajeEmpleado.textContent = "";

    const botonGuardar = document.querySelector('button[form="formEmpleado"][type="submit"]');
    botonGuardar.disabled = true;

    try {
        const datos = Object.fromEntries(new FormData(formularioEmpleado).entries());
        datos.Salario = Number(datos.Salario);

        let resultado;
        if (empleadoEnEdicion) {
            resultado = await solicitarApi("PUT", {
                ...datos,
                IdEmpleado: empleadoEnEdicion
            });
        } else {
            resultado = await solicitarApi("POST", datos);
        }

        mensajeEmpleado.textContent = resultado.mensaje;
        await cargarEmpleados();
        formularioEmpleado.reset();
        bootstrap.Modal.getOrCreateInstance(document.getElementById("modalEmpleado")).hide();
        empleadoEnEdicion = null;
    } catch (error) {
        console.error(error);
        mensajeEmpleado.textContent = error.message || "No se pudo guardar el empleado.";
    } finally {
        botonGuardar.disabled = false;
    }
});

listaEmpleados.addEventListener("click", async event => {
    const boton = event.target.closest("button[data-id-empleado]");
    if (!boton) return;

    const idEmpleado = boton.dataset.idEmpleado;
    const empleado = empleados.find(item => String(item.IdEmpleado) === String(idEmpleado));
    if (!empleado) return;

    if (boton.title === "Ver empleado") {
        window.alert(
            `Empleado: ${empleado.Nombres} ${empleado.Apellidos}\n` +
            `Documento: ${empleado.Documento}\n` +
            `Cargo: ${empleado.Cargo}\n` +
            `Teléfono: ${empleado.Telefono || "No registrado"}\n` +
            `Estado: ${empleado.Estado}`
        );
        return;
    }

    if (boton.title === "Editar empleado") {
        empleadoEnEdicion = idEmpleado;
        document.getElementById("modalEmpleadoTitulo").textContent = "Editar empleado";
        document.getElementById("Documento").value = empleado.Documento || "";
        document.getElementById("Nombres").value = empleado.Nombres || "";
        document.getElementById("Apellidos").value = empleado.Apellidos || "";
        document.getElementById("Telefono").value = empleado.Telefono || "";
        document.getElementById("Cargo").value = empleado.Cargo || "";
        document.getElementById("FechaIngreso").value = empleado.FechaIngreso || "";
        document.getElementById("Salario").value = empleado.Salario || 0;
        document.getElementById("Estado").value = empleado.Estado || "Activo";
        mensajeEmpleado.textContent = "";
        bootstrap.Modal.getOrCreateInstance(document.getElementById("modalEmpleado")).show();
        return;
    }

    if (boton.title === "Eliminar empleado") {
        if (!window.confirm(`¿Eliminar al empleado con documento ${empleado.Documento}?`)) return;

        try {
            const resultado = await solicitarApi("DELETE", { IdEmpleado: idEmpleado });
            await cargarEmpleados();
            window.alert(resultado.mensaje);
        } catch (error) {
            console.error(error);
            window.alert(error.message || "No se pudo eliminar el empleado.");
        }
    }
});

document.querySelector('[data-bs-target="#modalEmpleado"]')?.addEventListener("click", () => {
    empleadoEnEdicion = null;
    formularioEmpleado.reset();
    document.getElementById("modalEmpleadoTitulo").textContent = "Registrar empleado";
    mensajeEmpleado.textContent = "";
});

buscarEmpleado?.addEventListener("input", renderizarEmpleados);
filtroEstado?.addEventListener("change", renderizarEmpleados);

cargarEmpleados();
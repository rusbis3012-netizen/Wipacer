const API_DOCUMENTACION = "../Modelos/Documentacion.php";
const PREFIJOS_DOCUMENTO = {
    "Carta de Renovación": "REN",
    "Contrato": "CONTR",
    "Contabilidad": "CONTAB",
    "Contratista": "TERC"
};
let documentos = [];
let empleadosRegistrados = [];
let resumenDocumentacion = { total: 0, porRenovar: 0, vigentes: 0, operativos: 0 };
let siguienteSecuenciaDocumento = 1;

let documentoEnEdicion = null;


document.addEventListener("DOMContentLoaded", () => {//cuando el DOM se ha cargado completamente
    establecerFechaPorDefecto();
    enlazarEventos();
    cargarDocumentos().catch(error => mostrarEstado(error.message, "danger"));
});

function mostrarEstado(mensaje, tipo = "success") {
    const estado = document.getElementById("estadoDocumentacion");
    estado.textContent = mensaje;
    estado.className = `alert alert-${tipo}`;
}

function ocultarEstado() {
    const estado = document.getElementById("estadoDocumentacion");
    estado.textContent = "";
    estado.className = "alert d-none";
}

function escaparHTML(valor) {
    const elemento = document.createElement("span");
    elemento.textContent = valor ?? "";
    return elemento.innerHTML;
}

function establecerFechaPorDefecto() {
    const inputEmision = document.getElementById("docEmision");
    if (!inputEmision || inputEmision.value) return;
    const hoy = new Date();
    inputEmision.value = [
        hoy.getFullYear(),
        String(hoy.getMonth() + 1).padStart(2, "0"),
        String(hoy.getDate()).padStart(2, "0")
    ].join("-");
}

function enlazarEventos() {
    document.querySelectorAll('[data-bs-target="#modalNuevoDocumento"]').forEach(boton => {
        boton.addEventListener("click", () => {
            documentoEnEdicion = null;
            document.getElementById("formNuevoDocumento").reset();
            establecerFechaPorDefecto();
        });
    });
    document.getElementById("inputBuscarDoc").addEventListener("input", renderizarTabla);
    document.getElementById("filtroCategoria").addEventListener("change", renderizarTabla);
    document.getElementById("filtroEstado").addEventListener("change", renderizarTabla);
    document.getElementById("docCategoria").addEventListener("change", () => {
        actualizarCampoResponsable();
        actualizarCodigoDocumento();
    });
    actualizarCampoResponsable();
    actualizarCodigoDocumento();
    document.getElementById("modalNuevoDocumento").addEventListener("show.bs.modal", () => {
        cargarDocumentos().catch(error => mostrarEstadoFormulario(error.message, "danger"));
    });

    document.getElementById("formNuevoDocumento").addEventListener("submit", async event => {
        event.preventDefault();
        const formulario = event.currentTarget;
        ocultarEstado();
        ocultarEstadoFormulario();
        const boton = formulario.querySelector('button[type="submit"]');
        boton.disabled = true;

        const datosFormulario = new FormData(formulario);
        const datos = Object.fromEntries(datosFormulario.entries());
        datos.accion = documentoEnEdicion ? "editar" : "crear";
        if (documentoEnEdicion) datos.id = documentoEnEdicion;

        try {
            const respuesta = await fetch(API_DOCUMENTACION, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(datos)
            });
            const resultado = await respuesta.json();
            if (!respuesta.ok || !resultado.success) {
                throw new Error(resultado.mensaje || "No se pudo guardar el documento");
            }

            formulario.reset();
            documentoEnEdicion = null;

            establecerFechaPorDefecto();
            actualizarCampoResponsable();
            actualizarCodigoDocumento();
            await cargarDocumentos();
            const modal = document.getElementById("modalNuevoDocumento");
            modal.addEventListener("hidden.bs.modal", () => {
                mostrarEstado(`${resultado.mensaje} Código asignado: ${resultado.codigo}`);
            }, { once: true });
            bootstrap.Modal.getOrCreateInstance(modal).hide();
        } catch (error) {
            mostrarEstadoFormulario(error.message, "danger");
        } finally {
            boton.disabled = false;
        }
    });

    document.getElementById("tablaDocumentosBody").addEventListener("click", async event => {
        const boton = event.target.closest("button[data-accion]");
        if (!boton) return;
        const documento = documentos.find(item => Number(item.id) === Number(boton.dataset.id));
        if (!documento) return;

        if (boton.dataset.accion === "ver") {
            verDetalle(documento);
            return;
        }
        if (boton.dataset.accion === "editar") {
            documentoEnEdicion = documento.id;
            document.getElementById("docTitulo").value = documento.titulo || "";
            document.getElementById("docCategoria").value = documento.categoria || "";
            actualizarCampoResponsable();
            if (documento.categoria === "Carta de Renovación") {
                const empleado = empleadosRegistrados.find(item =>
                    nombreCompletoEmpleado(item) === documento.responsable
                );
                document.getElementById("docEmpleado").value = empleado ? empleado.id : "";
            } else {
                document.getElementById("docResponsable").value = documento.responsable || "";
            }
            document.getElementById("docEmision").value = documento.fechaEmision || "";
            document.getElementById("docVencimiento").value = documento.fechaVencimiento || "";
            document.getElementById("docEstado").value = documento.estado || "Vigente";
            document.getElementById("docNotas").value = documento.notas || "";
            actualizarCodigoDocumento();
            bootstrap.Modal.getOrCreateInstance(document.getElementById("modalNuevoDocumento")).show();
            return;
        }
        if (boton.dataset.accion !== "eliminar" ||
            !window.confirm(`¿Eliminar el documento ${documento.codigo}?`)) return;

        boton.disabled = true;
        try {
            const respuesta = await fetch(API_DOCUMENTACION, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ accion: "eliminar", id: documento.id })
            });
            const resultado = await respuesta.json();
            if (!respuesta.ok || !resultado.success) {
                throw new Error(resultado.mensaje || "No se pudo eliminar el documento");
            }
            await cargarDocumentos();
            mostrarEstado(resultado.mensaje);
        } catch (error) {
            mostrarEstado(error.message, "danger");
            boton.disabled = false;
        }
    });
}

function mostrarEstadoFormulario(mensaje, tipo = "success") {
    const estado = document.getElementById("estadoFormularioDocumento");
    estado.textContent = mensaje;
    estado.className = `alert alert-${tipo} mb-3`;
}

function ocultarEstadoFormulario() {
    const estado = document.getElementById("estadoFormularioDocumento");
    estado.textContent = "";
    estado.className = "alert d-none mb-3";
}

function actualizarCodigoDocumento() {
    const categoria = document.getElementById("docCategoria").value;
    const prefijo = PREFIJOS_DOCUMENTO[categoria];
    const secuencia = String(siguienteSecuenciaDocumento).padStart(4, "0");
    document.getElementById("docCodigo").value = `${prefijo}-${secuencia}`;
    document.getElementById("docCodigoAyuda").textContent =
        "Vista previa; el código definitivo se confirma al guardar.";
}

function actualizarCampoResponsable() {
    const esCartaRenovacion = document.getElementById("docCategoria").value === "Carta de Renovación";
    const selectorEmpleado = document.getElementById("docEmpleado");
    const responsableTexto = document.getElementById("docResponsable");

    document.getElementById("docEmpleadoResponsableContenedor").classList.toggle("d-none", !esCartaRenovacion);
    document.getElementById("docResponsableTextoContenedor").classList.toggle("d-none", esCartaRenovacion);
    selectorEmpleado.disabled = !esCartaRenovacion;
    selectorEmpleado.required = esCartaRenovacion;
    responsableTexto.disabled = esCartaRenovacion;
    responsableTexto.required = !esCartaRenovacion;
}

function nombreCompletoEmpleado(empleado) {
    return `${empleado.nombres || ""} ${empleado.apellidos || ""}`.trim();
}

function renderizarEmpleadosRegistrados() {
    const selector = document.getElementById("docEmpleado");
    const empleadoSeleccionado = selector.value;
    selector.replaceChildren(new Option("Selecciona un empleado registrado", ""));

    empleadosRegistrados.forEach(empleado => {
        selector.add(new Option(nombreCompletoEmpleado(empleado), empleado.id));
    });

    if (empleadosRegistrados.length === 0) {
        selector.options[0].textContent = "No hay empleados registrados";
    } else if (empleadosRegistrados.some(empleado => String(empleado.id) === empleadoSeleccionado)) {
        selector.value = empleadoSeleccionado;
    }
}

async function cargarDocumentos() {
    const respuesta = await fetch(API_DOCUMENTACION);
    const resultado = await respuesta.json();
    if (!respuesta.ok || !resultado.success) {
        throw new Error(resultado.mensaje || "No se pudieron cargar los documentos");
    }

    documentos = Array.isArray(resultado.documentos) ? resultado.documentos : [];
    if (!Array.isArray(resultado.empleados)) {
        throw new Error("No se pudo cargar el directorio de empleados registrados");
    }
    empleadosRegistrados = resultado.empleados;
    renderizarEmpleadosRegistrados();
    siguienteSecuenciaDocumento = Number(resultado.siguienteSecuencia);
    if (!Number.isInteger(siguienteSecuenciaDocumento) || siguienteSecuenciaDocumento < 1) {
        throw new Error("No se pudo obtener el siguiente código de documento");
    }
    resumenDocumentacion = resultado.kpis || resumenDocumentacion;
    actualizarCodigoDocumento();
    renderizarTodo();
}

function renderizarTodo() {
    document.getElementById("kpiTotalDocs").textContent = resumenDocumentacion.total;
    document.getElementById("kpiPorRenovar").textContent = resumenDocumentacion.porRenovar;
    document.getElementById("kpiVigentes").textContent = resumenDocumentacion.vigentes;
    document.getElementById("kpiOperativos").textContent = resumenDocumentacion.operativos;
    renderizarTabla();
}

function obtenerBadgeEstado(estado) {
    const clases = {
        "Vigente": "bg-success-subtle text-success border border-success-subtle",
        "Por renovar": "bg-warning-subtle text-warning-emphasis border border-warning-subtle",
        "En revisión": "bg-info-subtle text-info-emphasis border border-info-subtle",
        "Archivado": "bg-secondary-subtle text-secondary border border-secondary-subtle"
    };
    const clase = clases[estado] || clases.Archivado;
    return `<span class="badge ${clase}">${escaparHTML(estado)}</span>`;
}

function renderizarTabla() {
    const texto = document.getElementById("inputBuscarDoc").value.trim().toLowerCase();
    const categoria = document.getElementById("filtroCategoria").value;
    const estado = document.getElementById("filtroEstado").value;
    const tbody = document.getElementById("tablaDocumentosBody");

    const filtrados = documentos.filter(documento => {
        const coincideTexto = !texto || [
            documento.codigo,
            documento.titulo,
            documento.responsable,
            documento.categoria
        ].some(valor => String(valor ?? "").toLowerCase().includes(texto));
        return coincideTexto &&
            (!categoria || documento.categoria === categoria) &&
            (!estado || documento.estado === estado);
    });

    if (!filtrados.length) {
        tbody.innerHTML = `
            <tr>
                <td colspan="8" class="text-center text-muted py-4">
                    No se encontraron documentos con los filtros actuales.
                </td>
            </tr>`;
        return;
    }

    tbody.innerHTML = filtrados.map(documento => `
        <tr>
            <td class="fw-semibold">${escaparHTML(documento.codigo)}</td>
            <td>
                <div class="fw-semibold">${escaparHTML(documento.titulo)}</div>
                <small class="text-muted">${escaparHTML(documento.notas)}</small>
            </td>
            <td><span class="badge bg-light text-dark border badge-cat">${escaparHTML(documento.categoria)}</span></td>
            <td>${escaparHTML(documento.responsable)}</td>
            <td>${escaparHTML(documento.fechaEmision || "-")}</td>
            <td>${escaparHTML(documento.fechaVencimiento || "No aplica")}</td>
            <td>${obtenerBadgeEstado(documento.estado)}</td>
            <td class="text-end">
                <button class="btn btn-sm btn-outline-primary me-1" data-accion="ver" data-id="${Number(documento.id)}" title="Ver detalle">
                    <i class="bi bi-eye"></i>
                </button>
                <button class="btn btn-sm btn-outline-warning me-1" data-accion="editar" data-id="${Number(documento.id)}" title="Editar">
                    <i class="bi bi-pencil-square"></i>
                </button>
                <button class="btn btn-sm btn-outline-danger" data-accion="eliminar" data-id="${Number(documento.id)}" title="Eliminar">
                    <i class="bi bi-trash"></i>
                </button>
            </td>
        </tr>`).join("");
}

function verDetalle(documento) {
    document.getElementById("detalleTitulo").textContent = `${documento.codigo} — ${documento.titulo}`;
    document.getElementById("detalleCuerpo").innerHTML = `
        <p class="mb-2"><strong>Categoría:</strong> ${escaparHTML(documento.categoria)}</p>
        <p class="mb-2"><strong>Responsable / Tercero:</strong> ${escaparHTML(documento.responsable)}</p>
        <p class="mb-2"><strong>Fecha de emisión:</strong> ${escaparHTML(documento.fechaEmision || "-")}</p>
        <p class="mb-2"><strong>Fecha de vencimiento:</strong> ${escaparHTML(documento.fechaVencimiento || "No aplica")}</p>
        <p class="mb-2"><strong>Estado:</strong> ${obtenerBadgeEstado(documento.estado)}</p>
        <hr>
        <p class="mb-0"><strong>Observaciones:</strong><br>${escaparHTML(documento.notas)}</p>
    `;
    bootstrap.Modal.getOrCreateInstance(document.getElementById("modalDetalleDocumento")).show();
}

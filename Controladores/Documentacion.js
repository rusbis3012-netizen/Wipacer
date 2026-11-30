const STORAGE_KEY = "wipacer_documentacion_demo_v1";

const DOCUMENTOS_INICIALES = [
    {
        id: 1,
        codigo: "REN-2026-014",
        titulo: "Carta de renovación — Contrato Laboral Auxiliar Logístico",
        categoria: "Carta de Renovación",
        responsable: "Andrés Felipe Torres",
        fechaEmision: "2026-11-01",
        fechaVencimiento: "2026-12-15",
        estado: "Por renovar",
        notas: "Notificación de renovación por 6 meses con preaviso reglamentario."
    },
    {
        id: 2,
        codigo: "CTR-2026-008",
        titulo: "Contrato de Arrendamiento — Bodega Norte",
        categoria: "Contrato",
        responsable: "Inversiones del Norte Ltda.",
        fechaEmision: "2026-01-15",
        fechaVencimiento: "2027-01-14",
        estado: "Vigente",
        notas: "Incluye cláusulas de mantenimiento preventivo y acceso de vehículos de carga."
    },
    {
        id: 3,
        codigo: "CNT-2026-102",
        titulo: "Conciliación Contable y Cierre Mensual — Octubre 2026",
        categoria: "Contabilidad",
        responsable: "Área Contable Wipacer",
        fechaEmision: "2026-11-05",
        fechaVencimiento: "",
        estado: "Vigente",
        notas: "Soporte interno de cuentas por cobrar, retenciones y movimiento de inventarios."
    },
    {
        id: 4,
        codigo: "EXT-2026-021",
        titulo: "Póliza y Seguridad Social — Contratista Transporte y Carga",
        categoria: "Contratista",
        responsable: "Transportes Boyacá Express S.A.S.",
        fechaEmision: "2026-10-10",
        fechaVencimiento: "2026-12-05",
        estado: "En revisión",
        notas: "Validación de planilla vigente, ARL y cobertura de mercancía en tránsito."
    }
];

let documentos = [];

document.addEventListener("DOMContentLoaded", () => {
    cargarDocumentos();
    establecerFechaPorDefecto();
    enlazarEventos();
    renderizarTodo();
});

function cargarDocumentos() {
    const guardados = localStorage.getItem(STORAGE_KEY);
    if (guardados) {
        try {
            documentos = JSON.parse(guardados);
            return;
        } catch {
            documentos = [...DOCUMENTOS_INICIALES];
        }
    } else {
        documentos = [...DOCUMENTOS_INICIALES];
        guardarDocumentos();
    }
}

function guardarDocumentos() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(documentos));
}

function establecerFechaPorDefecto() {
    const inputEmision = document.getElementById("docEmision");
    if (inputEmision && !inputEmision.value) {
        inputEmision.value = new Date().toISOString().split("T")[0];
    }
}

function enlazarEventos() {
    document.getElementById("inputBuscarDoc").addEventListener("input", renderizarTabla);
    document.getElementById("filtroCategoria").addEventListener("change", renderizarTabla);
    document.getElementById("filtroEstado").addEventListener("change", renderizarTabla);

    document.getElementById("formNuevoDocumento").addEventListener("submit", (e) => {
        e.preventDefault();

        const nuevoDoc = {
            id: Date.now(),
            codigo: document.getElementById("docCodigo").value.trim(),
            titulo: document.getElementById("docTitulo").value.trim(),
            categoria: document.getElementById("docCategoria").value,
            responsable: document.getElementById("docResponsable").value.trim(),
            fechaEmision: document.getElementById("docEmision").value,
            fechaVencimiento: document.getElementById("docVencimiento").value,
            estado: document.getElementById("docEstado").value,
            notas: document.getElementById("docNotas").value.trim() || "Sin observaciones adicionales."
        };

        documentos.unshift(nuevoDoc);
        guardarDocumentos();
        renderizarTodo();

        e.target.reset();
        establecerFechaPorDefecto();

        const modalEl = document.getElementById("modalNuevoDocumento");
        const modalInstance = bootstrap.Modal.getInstance(modalEl);
        if (modalInstance) modalInstance.hide();
    });

    document.getElementById("btnRestaurarDemo").addEventListener("click", () => {
        documentos = [...DOCUMENTOS_INICIALES];
        guardarDocumentos();
        renderizarTodo();
    });
}

function renderizarTodo() {
    renderizarKPIs();
    renderizarTabla();
}

function renderizarKPIs() {
    const total = documentos.length;
    const porRenovar = documentos.filter((d) => d.estado === "Por renovar").length;
    const vigentes = documentos.filter((d) => d.estado === "Vigente").length;
    const operativos = documentos.filter(
        (d) => d.categoria === "Contratista" || d.categoria === "Contabilidad"
    ).length;

    document.getElementById("kpiTotalDocs").textContent = total;
    document.getElementById("kpiPorRenovar").textContent = porRenovar;
    document.getElementById("kpiVigentes").textContent = vigentes;
    document.getElementById("kpiOperativos").textContent = operativos;
}

function obtenerBadgeEstado(estado) {
    switch (estado) {
        case "Vigente":
            return `<span class="badge bg-success-subtle text-success border border-success-subtle">Vigente</span>`;
        case "Por renovar":
            return `<span class="badge bg-warning-subtle text-warning-emphasis border border-warning-subtle">Por renovar</span>`;
        case "En revisión":
            return `<span class="badge bg-info-subtle text-info-emphasis border border-info-subtle">En revisión</span>`;
        default:
            return `<span class="badge bg-secondary-subtle text-secondary border border-secondary-subtle">Archivado</span>`;
    }
}

function renderizarTabla() {
    const texto = document.getElementById("inputBuscarDoc").value.trim().toLowerCase();
    const categoria = document.getElementById("filtroCategoria").value;
    const estado = document.getElementById("filtroEstado").value;
    const tbody = document.getElementById("tablaDocumentosBody");

    const filtrados = documentos.filter((doc) => {
        const coincideTexto =
            !texto ||
            doc.codigo.toLowerCase().includes(texto) ||
            doc.titulo.toLowerCase().includes(texto) ||
            doc.responsable.toLowerCase().includes(texto) ||
            doc.categoria.toLowerCase().includes(texto);

        const coincideCategoria = !categoria || doc.categoria === categoria;
        const coincideEstado = !estado || doc.estado === estado;

        return coincideTexto && coincideCategoria && coincideEstado;
    });

    if (filtrados.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="8" class="text-center text-muted py-4">
                    No se encontraron documentos con los filtros actuales.
                </td>
            </tr>`;
        return;
    }

    tbody.innerHTML = filtrados
        .map(
            (doc) => `
        <tr>
            <td class="fw-semibold">${escaparHTML(doc.codigo)}</td>
            <td>
                <div class="fw-semibold">${escaparHTML(doc.titulo)}</div>
                <small class="text-muted">${escaparHTML(doc.notas)}</small>
            </td>
            <td><span class="badge bg-light text-dark border badge-cat">${escaparHTML(doc.categoria)}</span></td>
            <td>${escaparHTML(doc.responsable)}</td>
            <td>${doc.fechaEmision || "-"}</td>
            <td>${doc.fechaVencimiento || "No aplica"}</td>
            <td>${obtenerBadgeEstado(doc.estado)}</td>
            <td class="text-end">
                <button class="btn btn-sm btn-outline-primary me-1" onclick="verDetalle(${doc.id})" title="Ver detalle">
                    <i class="bi bi-eye"></i>
                </button>
                <button class="btn btn-sm btn-outline-danger" onclick="eliminarDocumento(${doc.id})" title="Eliminar">
                    <i class="bi bi-trash"></i>
                </button>
            </td>
        </tr>`
        )
        .join("");
}

function verDetalle(id) {
    const doc = documentos.find((item) => item.id === id);
    if (!doc) return;

    document.getElementById("detalleTitulo").textContent = `${doc.codigo} — ${doc.titulo}`;
    document.getElementById("detalleCuerpo").innerHTML = `
        <p class="mb-2"><strong>Categoría:</strong> ${escaparHTML(doc.categoria)}</p>
        <p class="mb-2"><strong>Responsable / Tercero:</strong> ${escaparHTML(doc.responsable)}</p>
        <p class="mb-2"><strong>Fecha de emisión:</strong> ${doc.fechaEmision || "-"}</p>
        <p class="mb-2"><strong>Fecha de vencimiento:</strong> ${doc.fechaVencimiento || "No aplica"}</p>
        <p class="mb-2"><strong>Estado:</strong> ${obtenerBadgeEstado(doc.estado)}</p>
        <hr>
        <p class="mb-0"><strong>Observaciones:</strong><br>${escaparHTML(doc.notas)}</p>
    `;

    const modal = new bootstrap.Modal(document.getElementById("modalDetalleDocumento"));
    modal.show();
}

function eliminarDocumento(id) {
    documentos = documentos.filter((item) => item.id !== id);
    guardarDocumentos();
    renderizarTodo();
}

function escaparHTML(valor) {
    const div = document.createElement("div");
    div.textContent = valor ?? "";
    return div.innerHTML;
}
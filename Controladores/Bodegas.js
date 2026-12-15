document.addEventListener("DOMContentLoaded", () => {
    const API_URL = "../Modelos/Bodegas.php";
    //LIBRERIA : LEAFLET

    const btnToggle = document.getElementById("btnToggleSidebar"); 
    const sidebar = document.getElementById("sidebar");
    if (btnToggle && sidebar) {
        btnToggle.addEventListener("click", () => sidebar.classList.toggle("open"));
    }

    let bodegasLista = [];
    let movimientos = [];
    let inventario = [];
    let bodegaEnEdicion = null;

    const ciudadesCoords = {
        duitama: [5.8267, -73.0333],
        tunja: [5.5353, -73.3678],
        sogamoso: [5.7144, -72.9339],
        paipa: [5.7801, -73.1171],
        bogota: [4.7110, -74.0721]
    };

    function resolverCoordenadas(bodega, index) {
        if (bodega.coords) return bodega.coords;
        const texto = `${bodega.Nombre || ""} ${bodega.Direccion || ""}`.toLowerCase();
        for (const [ciudad, coords] of Object.entries(ciudadesCoords)) {
            if (texto.includes(ciudad)) return coords;
        }
        return [5.75 + (index * 0.04), -73.08 - (index * 0.04)];
    }

    function escaparHTML(valor) {
        const elemento = document.createElement("span");
        elemento.textContent = valor ?? "";
        return elemento.innerHTML;
    }

    const map = L.map("mapaBodegas").setView([5.69, -73.12], 10);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "&copy; OpenStreetMap",
        maxZoom: 19
    }).addTo(map);

    const marcadores = [];
    function renderMapa(filtro = "todos") { 
        marcadores.forEach(m => map.removeLayer(m)); 
         //removeLayer elimina una capa de una mapa 
        marcadores.length = 0;

        const puntos = [];

        if (filtro === "todos" || filtro === "bodega") {
            bodegasLista.forEach((b, idx) => { 
                //b es el num de la direccion
                //idx num de bodega
                const coords = resolverCoordenadas(b, idx);
                puntos.push(coords);
                const marker = L.circleMarker(coords, {
                    //circleMarker es un marcador circulas en una ubi espcific
                    radius: 10,
                    fillColor: "#3b82f6",
                    color: "#ffffff",
                    weight: 2.5,
                    fillOpacity: 0.95
                }).addTo(map);

                //bindpopud asocia a una ventana emergente para mostrar los datos de la direcciom
                marker.bindPopup(`
                    <strong>${escaparHTML(b.Nombre)}</strong><br>
                    <small>${escaparHTML(b.Direccion || "Sede registrada")}</small><br>
                    <span style="color:#2563eb;font-weight:600;">Resp: ${escaparHTML(b.Responsable || "Sin asignar")}</span><br>
                    <button type="button" data-bodega-ver="${b.IdBodega}" class="btn btn-sm btn-link p-0 me-2">Ver</button>
                    <button type="button" data-bodega-editar="${b.IdBodega}" class="btn btn-sm btn-link p-0 me-2">Editar</button>
                    <button type="button" data-bodega-eliminar="${b.IdBodega}" class="btn btn-sm btn-link text-danger p-0">Eliminar</button>
                `);
                marcadores.push(marker);
            });
        }
        if (puntos.length) map.fitBounds(puntos, { padding: [30, 30], maxZoom: 12 });
        //fitBounds ajusta el zoom y la posicion del mapa dentro de un area visible
    }

    renderMapa();

    document.getElementById("btnCentrarMapa")?.addEventListener("click", () => {
        map.setView([5.69, -73.12], 10);
    });

    function actualizarSelectsBodegas() {
        const selOrigen = document.getElementById("bodegaOrigen");
        const selDestino = document.getElementById("bodegaDestino");
        if (!selOrigen || !selDestino) return;

        const crearOpcion = (bodega) => {
            const opcion = document.createElement("option");
            opcion.value = bodega.IdBodega;
            opcion.textContent = bodega.Nombre;
            return opcion;
        };
        selOrigen.replaceChildren(...bodegasLista.map(crearOpcion));
        selDestino.replaceChildren(...bodegasLista.map(crearOpcion));
        if (!bodegasLista.length) {
            selOrigen.add(new Option("No hay bodegas activas", ""));
            selDestino.add(new Option("No hay bodegas activas", ""));
        }
        if (bodegasLista.length > 1) selDestino.selectedIndex = 1;
    }

    actualizarSelectsBodegas();

    const tipoMovSelect = document.getElementById("tipoMovimiento");
    const grupoDestino = document.getElementById("grupoBodegaDestino");
    const labelOrigen = document.getElementById("labelBodegaOrigen");

    tipoMovSelect?.addEventListener("change", () => {
        const esTraslado = tipoMovSelect.value === "TRASLADO";
        grupoDestino?.classList.toggle("d-none", !esTraslado);
        labelOrigen.textContent = esTraslado ? "Bodega Origen" : "Bodega";
    });

    document.querySelectorAll(".tab-btn").forEach(tab => {
        tab.addEventListener("click", () => {
            document.querySelectorAll(".tab-btn").forEach(t => t.classList.remove("active"));
            tab.classList.add("active");

            document.getElementById("tab-movimientos").classList.toggle("d-none", tab.dataset.tab !== "tab-movimientos");
            document.getElementById("tab-stock").classList.toggle("d-none", tab.dataset.tab !== "tab-stock");
        });
    });

    const tbodyMov = document.getElementById("tablaMovimientosBody");
    const tbodyStock = document.getElementById("tablaStockBody");
    const tbodyBodegas = document.getElementById("tablaBodegasBody");
    const buscarInput = document.getElementById("buscarTabla");

    function mostrarDetalleBodega(bodega) {
        document.getElementById("detalleContenidoBodega").innerHTML = `
            <p><strong>Nombre:</strong> ${escaparHTML(bodega.Nombre)}</p>
            <p><strong>Dirección:</strong> ${escaparHTML(bodega.Direccion || "No registrada")}</p>
            <p><strong>Responsable:</strong> ${escaparHTML(bodega.Responsable || "Sin asignar")}</p>
            <p class="mb-0"><strong>Estado:</strong> ${escaparHTML(bodega.Estado || "Activa")}</p>
        `;
        bootstrap.Modal.getOrCreateInstance(document.getElementById("modalDetalleBodega")).show();
    }

    function abrirEdicionBodega(bodega) {
        bodegaEnEdicion = String(bodega.IdBodega);
        document.querySelector("#modalNuevaBodega .modal-title").textContent = "Editar Bodega";
        formNuevaBodega.elements.nombre.value = bodega.Nombre || "";
        formNuevaBodega.elements.direccion.value = bodega.Direccion || "";
        formNuevaBodega.elements.responsable.value =
            bodega.IdResponsable ? String(bodega.IdResponsable) : "";
        bootstrap.Modal.getOrCreateInstance(document.getElementById("modalNuevaBodega")).show();
    }

    async function eliminarBodega(bodega) {
        if (!window.confirm(`¿Eliminar la bodega ${bodega.Nombre}?`)) return;
        const formData = new FormData();
        formData.append("accion", "eliminar_bodega");
        formData.append("id_bodega", bodega.IdBodega);
        try {
            const respuesta = await fetch(API_URL, { method: "POST", body: formData });
            const resultado = await respuesta.json();
            if (!respuesta.ok || !resultado.ok) throw new Error(resultado.error || "No se pudo eliminar");
            await cargarDatosServidor();
            alert(resultado.mensaje);
        } catch (error) {
            alert(error.message);
        }
    }

    function renderizarBodegas() {
        if (!tbodyBodegas) return;
        tbodyBodegas.innerHTML = bodegasLista.length
            ? bodegasLista.map(bodega => `
                <tr>
                    <td class="fw-semibold">${escaparHTML(bodega.Nombre)}</td>
                    <td>${escaparHTML(bodega.Direccion || "—")}</td>
                    <td>${escaparHTML(bodega.Responsable || "Sin asignar")}</td>
                    <td><span class="badge bg-success-subtle text-success">${escaparHTML(bodega.Estado || "Activa")}</span></td>
                    <td class="text-end">
                        <button type="button" class="btn btn-sm btn-outline-primary me-1" data-bodega-accion="ver" data-bodega-id="${bodega.IdBodega}" title="Ver bodega">
                            <i class="bi bi-eye"></i>
                        </button>
                        <button type="button" class="btn btn-sm btn-outline-warning me-1" data-bodega-accion="editar" data-bodega-id="${bodega.IdBodega}" title="Editar bodega">
                            <i class="bi bi-pencil-square"></i>
                        </button>
                        <button type="button" class="btn btn-sm btn-outline-danger" data-bodega-accion="eliminar" data-bodega-id="${bodega.IdBodega}" title="Eliminar bodega">
                            <i class="bi bi-trash"></i>
                        </button>
                    </td>
                </tr>
            `).join("")
            : '<tr><td colspan="5" class="text-center text-muted py-4">No hay bodegas registradas.</td></tr>';
    }

    function renderTablas(filtro = "") {
        const q = filtro.trim().toLowerCase();

        const movFiltrados = movimientos.filter(m =>
            (m.producto || "").toLowerCase().includes(q) ||
            (m.bodega || "").toLowerCase().includes(q) ||
            (m.tipo || "").toLowerCase().includes(q) ||
            (m.vehiculo || "").toLowerCase().includes(q)
        );

        tbodyMov.innerHTML = movFiltrados.length
            ? movFiltrados.map(item => {
                const clase = item.tipo === "CARGUE" ? "badge-cargue"
                    : item.tipo === "DESCARGUE" ? "badge-descargue"
                    : "badge-traslado";
                return `
                    <tr>
                        <td><span class="badge-tipo ${clase}">${item.tipo}</span></td>
                        <td class="fw-semibold">${escaparHTML(item.producto)}</td>
                        <td>${escaparHTML(item.bodega)}</td>
                        <td class="fw-bold">${item.cantidad}</td>
                        <td>${escaparHTML(item.vehiculo || "—")}</td>
                        <td><span class="text-muted small">${escaparHTML(item.estado || "Registrado")}</span></td>
                    </tr>
                `;
            }).join("")
            : `<tr><td colspan="6" class="text-center text-muted py-4">Sin movimientos registrados.</td></tr>`;

        const stockFiltrado = inventario.filter(i =>
            (i.producto || "").toLowerCase().includes(q) ||
            (i.bodega || "").toLowerCase().includes(q) ||
            (i.Codigo || "").toLowerCase().includes(q)
        );

        tbodyStock.innerHTML = stockFiltrado.length
            ? stockFiltrado.map(item => {
                const bajo = Number(item.cantidad) <= Number(item.CantidadMinima || 0);
                return `
                    <tr>
                        <td class="text-muted small">${escaparHTML(item.Codigo || "—")}</td>
                        <td class="fw-semibold">${escaparHTML(item.producto)}</td>
                        <td>${escaparHTML(item.bodega)}</td>
                        <td class="fw-bold">${item.cantidad}</td>
                        <td>${item.CantidadMinima ?? 0}</td>
                        <td><span class="badge ${bajo ? "bg-danger-subtle text-danger" : "bg-success-subtle text-success"}">${bajo ? "Stock bajo" : "Óptimo"}</span></td>
                    </tr>
                `;
            }).join("")
            : `<tr><td colspan="6" class="text-center text-muted py-4">Aún no hay registros en inventario.</td></tr>`;
    }

    renderTablas();
    renderizarBodegas();
    buscarInput?.addEventListener("input", e => renderTablas(e.target.value));
    tbodyBodegas?.addEventListener("click", event => {
        const boton = event.target.closest("button[data-bodega-accion]");
        if (!boton) return;
        const bodega = bodegasLista.find(item =>
            String(item.IdBodega) === String(boton.dataset.bodegaId)
        );
        if (!bodega) return;

        if (boton.dataset.bodegaAccion === "ver") {
            mostrarDetalleBodega(bodega);
        } else if (boton.dataset.bodegaAccion === "editar") {
            abrirEdicionBodega(bodega);
        } else if (boton.dataset.bodegaAccion === "eliminar") {
            eliminarBodega(bodega);
        }
    });

    async function cargarDatosServidor() {
        try {
            const res = await fetch(`${API_URL}?accion=listar`);
            if (!res.ok) throw new Error("No se pudieron cargar los datos de bodegas");
            const data = await res.json();
            if (!data.ok) throw new Error(data.error || "No se pudieron cargar los datos de bodegas");

            bodegasLista = Array.isArray(data.bodegas) ? data.bodegas : [];
            movimientos = Array.isArray(data.movimientos) ? data.movimientos : [];
            inventario = Array.isArray(data.inventario) ? data.inventario : [];
            actualizarSelectsBodegas();
            renderMapa();
            const datalist = document.getElementById("listaProductosSugeridos");
            if (datalist) {
                datalist.replaceChildren(...inventario.flatMap(item => {
                    const opcion = document.createElement("option");
                    opcion.value = item.producto;
                    const opcionCodigo = document.createElement("option");
                    opcionCodigo.value = item.Codigo;
                    return [opcion, opcionCodigo];
                }));
            }
            const selectorResponsable = document.querySelector('#formNuevaBodega [name="responsable"]');
            if (selectorResponsable && selectorResponsable.tagName === "SELECT") {
                const empleados = Array.isArray(data.empleados) ? data.empleados : [];
                selectorResponsable.replaceChildren(new Option("Sin responsable", ""));
                empleados.forEach(empleado => selectorResponsable.add(new Option(empleado.Nombre, empleado.IdEmpleado)));
            }
            if (data.kpis) {
                document.getElementById("kpiBodegas").textContent = data.kpis.bodegas ?? bodegasLista.length;
                document.getElementById("kpiStock").textContent = Number(data.kpis.stock ?? 0).toLocaleString();
                document.getElementById("kpiCargues").textContent = data.kpis.cargues ?? 0;
                document.getElementById("kpiDescargues").textContent = data.kpis.descargues ?? 0;
            }
            renderizarBodegas();
            renderTablas(buscarInput?.value || "");
        } catch (err) {
            const estado = document.getElementById("estadoMovimiento");
            if (estado) estado.textContent = err.message;
            throw err;
        }
    }

    cargarDatosServidor().catch(() => {});

    document.querySelectorAll('[data-bs-target="#modalNuevaBodega"]').forEach(boton => {
        boton.addEventListener("click", () => {
            bodegaEnEdicion = null;
            formNuevaBodega?.reset();
            document.querySelector("#modalNuevaBodega .modal-title").textContent = "Registrar Nueva Bodega";
        });
    });

    document.getElementById("mapaBodegas")?.addEventListener("click", event => {
        const botonVer = event.target.closest("[data-bodega-ver]");
        const botonEditar = event.target.closest("[data-bodega-editar]");
        const botonEliminar = event.target.closest("[data-bodega-eliminar]");
        const id = botonVer?.dataset.bodegaVer ||
            botonEditar?.dataset.bodegaEditar ||
            botonEliminar?.dataset.bodegaEliminar;
        if (!id) return;
        const bodega = bodegasLista.find(item => String(item.IdBodega) === String(id));
        if (!bodega) return;

        if (botonVer) {
            mostrarDetalleBodega(bodega);
            return;
        }

        if (botonEditar) {
            abrirEdicionBodega(bodega);
            return;
        }

        if (botonEliminar) {
            eliminarBodega(bodega);
        }
    });

    const formMov = document.getElementById("formMovimientoBodega");
    const estadoMov = document.getElementById("estadoMovimiento");

    formMov?.addEventListener("submit", async e => {
        e.preventDefault();
        const formData = new FormData(formMov);
        formData.append("accion", "registrar_movimiento");

        try {
            const resp = await fetch(API_URL, { method: "POST", body: formData });
            const json = await resp.json();

            if (resp.ok && json.ok) {
                estadoMov.innerHTML = `<span class="text-success fw-semibold">✓ ${json.mensaje}</span>`;
                formMov.reset();
                grupoDestino.classList.add("d-none");
                await cargarDatosServidor();
            } else {
                estadoMov.innerHTML = `<span class="text-danger fw-semibold">${json.error || "No se pudo registrar."}</span>`;
            }
        } catch (err) {
            estadoMov.innerHTML = `<span class="text-danger fw-semibold">${escaparHTML(err.message || "Error de conexión con bodegas")}</span>`;
        }
    });

    const formNuevaBodega = document.getElementById("formNuevaBodega");
    formNuevaBodega?.addEventListener("submit", async e => {
        e.preventDefault();
        const formData = new FormData(formNuevaBodega);
        formData.append("accion", bodegaEnEdicion ? "editar_bodega" : "crear_bodega");
        if (bodegaEnEdicion) formData.append("id_bodega", bodegaEnEdicion);

        try {
            const resp = await fetch(API_URL, { method: "POST", body: formData });
            const json = await resp.json();
            if (resp.ok && json.ok) {
                formNuevaBodega.reset();
                bodegaEnEdicion = null;
                bootstrap.Modal.getInstance(document.getElementById("modalNuevaBodega"))?.hide();
                await cargarDatosServidor();
            } else {
                alert(json.error || "No se pudo crear la bodega");
            }
        } catch (err) {
            alert(err.message || "Error de conexión al crear la bodega");
        }
    });
});

document.addEventListener("DOMContentLoaded", () => {
    const API_URL = "../Modelos/Bodegas.php";

    const btnToggle = document.getElementById("btnToggleSidebar");
    const sidebar = document.getElementById("sidebar");
    if (btnToggle && sidebar) {
        btnToggle.addEventListener("click", () => sidebar.classList.toggle("open"));
    }

    let bodegasLista = [];
    let movimientos = [];
    let inventario = [];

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
        marcadores.length = 0;

        const puntos = [];

        if (filtro === "todos" || filtro === "bodega") {
            bodegasLista.forEach((b, idx) => {
                const coords = resolverCoordenadas(b, idx);
                puntos.push(coords);
                const marker = L.circleMarker(coords, {
                    radius: 10,
                    fillColor: "#3b82f6",
                    color: "#ffffff",
                    weight: 2.5,
                    fillOpacity: 0.95
                }).addTo(map);

                marker.bindPopup(`
                    <strong>${escaparHTML(b.Nombre)}</strong><br>
                    <small>${escaparHTML(b.Direccion || "Sede registrada")}</small><br>
                    <span style="color:#2563eb;font-weight:600;">Resp: ${escaparHTML(b.Responsable || "Sin asignar")}</span>
                `);
                marcadores.push(marker);
            });
        }
        if (puntos.length) map.fitBounds(puntos, { padding: [30, 30], maxZoom: 12 });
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
    const buscarInput = document.getElementById("buscarTabla");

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
    buscarInput?.addEventListener("input", e => renderTablas(e.target.value));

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
            renderTablas(buscarInput?.value || "");
        } catch (err) {
            const estado = document.getElementById("estadoMovimiento");
            if (estado) estado.textContent = err.message;
            throw err;
        }
    }

    cargarDatosServidor().catch(() => {});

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
        formData.append("accion", "crear_bodega");

        try {
            const resp = await fetch(API_URL, { method: "POST", body: formData });
            const json = await resp.json();
            if (resp.ok && json.ok) {
                formNuevaBodega.reset();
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

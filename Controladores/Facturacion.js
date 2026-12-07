<<<<<<< HEAD
const API_FACTURACION = "../Modelos/Facturacion.php";
let ventasFacturacion = [];

document.addEventListener("DOMContentLoaded", () => {
    document.getElementById("ventaFactura").addEventListener("change", actualizarDetalleVenta);
    document.getElementById("btnEmitirFactura").addEventListener("click", crearFactura);
    cargarFacturacion().catch(error => mostrarEstado(error.message, "danger"));
});

function escaparHTML(valor) {
    const elemento = document.createElement("span");
    elemento.textContent = valor ?? "";
    return elemento.innerHTML;
}

function formatoDinero(valor) {
    return Number(valor || 0).toLocaleString("es-CO", {
        style: "currency",
        currency: "COP",
        maximumFractionDigits: 0
    });
}

function mostrarEstado(mensaje, tipo = "success") {
    const estado = document.getElementById("estadoFacturacion");
    estado.textContent = mensaje;
    estado.className = `alert alert-${tipo}`;
}

function limpiarEstado() {
    const estado = document.getElementById("estadoFacturacion");
    estado.textContent = "";
    estado.className = "alert d-none";
}

async function cargarFacturacion() {
    const respuesta = await fetch(API_FACTURACION);
    const resultado = await respuesta.json();
    if (!respuesta.ok || !resultado.success) {
        throw new Error(resultado.mensaje || "No se pudieron cargar las ventas");
    }

    ventasFacturacion = Array.isArray(resultado.ventas) ? resultado.ventas : [];
    renderizarVentas();
    actualizarDetalleVenta();
}

function renderizarVentas() {
    const selector = document.getElementById("ventaFactura");
    selector.replaceChildren(new Option("Selecciona una venta", ""));

    ventasFacturacion.forEach(venta => {
        const estado = venta.numeroFactura
            ? `Facturada: ${venta.numeroFactura}`
            : venta.estado;
        const opcion = new Option(
            `${venta.numeroVenta} — ${venta.cliente} — ${formatoDinero(venta.total)} (${estado})`,
            venta.idVenta
        );
        opcion.disabled = !venta.facturable;
        selector.add(opcion);
    });

    const tbody = document.getElementById("tablaFacturas");
    if (!ventasFacturacion.length) {
        tbody.innerHTML = '<tr><td colspan="6" class="text-center text-muted">Aún no hay ventas registradas.</td></tr>';
        return;
    }

    tbody.innerHTML = ventasFacturacion.map(venta => `
        <tr>
            <td>${escaparHTML(venta.numeroVenta)}</td>
            <td>${escaparHTML(venta.cliente)}</td>
            <td>${escaparHTML(venta.fechaVenta || "")}</td>
            <td>${formatoDinero(venta.total)}</td>
            <td>${escaparHTML(venta.numeroFactura || "—")}</td>
            <td>${escaparHTML(venta.numeroFactura ? venta.estadoFactura : venta.estado)}</td>
        </tr>`).join("");
}

function actualizarDetalleVenta() {
    const selector = document.getElementById("ventaFactura");
    const venta = ventasFacturacion.find(item => Number(item.idVenta) === Number(selector.value));
    const tabla = document.getElementById("tablaProductos");
    const boton = document.getElementById("btnEmitirFactura");

    document.getElementById("clienteFactura").value = venta?.cliente || "";
    document.getElementById("metodoPagoFactura").value = venta?.metodoPago || "";
    document.getElementById("fechaEmisionFactura").value = venta?.fechaVenta
        ? String(venta.fechaVenta).slice(0, 10)
        : "";
    document.getElementById("numeroVentaFactura").value = venta?.numeroVenta || "";
    boton.disabled = !venta?.facturable;

    if (!venta) {
        tabla.innerHTML = `
            <tr class="invoice-empty-state">
                <td colspan="10" class="text-center text-muted py-4">
                    Selecciona una venta disponible para revisar sus conceptos.
                </td>
            </tr>`;
        actualizarTotales(null);
        return;
    }

    if (!venta.detalles.length) {
        tabla.innerHTML = `
            <tr class="invoice-empty-state">
                <td colspan="10" class="text-center text-muted py-4">
                    Esta venta no tiene conceptos registrados.
                </td>
            </tr>`;
    } else {
        tabla.innerHTML = venta.detalles.map((detalle, index) => `
            <tr>
                <td>${index + 1}</td>
                <td>${escaparHTML(detalle.codigo)}</td>
                <td>${escaparHTML(detalle.descripcion)}</td>
                <td>${Number(detalle.cantidad)}</td>
                <td>${formatoDinero(detalle.precioUnitario)}</td>
                <td>${formatoDinero(detalle.subtotal)}</td>
                <td>${formatoDinero(0)}</td>
                <td>${formatoDinero(0)}</td>
                <td>${formatoDinero(detalle.subtotal)}</td>
                <td>—</td>
            </tr>`).join("");
    }
    actualizarTotales(venta);
}

function actualizarTotales(venta) {
    const subtotal = Number(venta?.subtotal || 0);
    const impuesto = Number(venta?.impuesto || 0);
    const total = Number(venta?.total || 0);
    document.getElementById("subtotalFactura").textContent = formatoDinero(subtotal);
    document.getElementById("descuentosFactura").textContent = formatoDinero(0);
    document.getElementById("gravableFactura").textContent = formatoDinero(subtotal);
    document.getElementById("ivaFactura").textContent = formatoDinero(impuesto);
    document.getElementById("reteFuenteFactura").textContent = formatoDinero(0);
    document.getElementById("reteIcaFactura").textContent = formatoDinero(0);
    document.getElementById("granTotalFactura").textContent = formatoDinero(total);
}

async function crearFactura() {
    const selector = document.getElementById("ventaFactura");
    const venta = ventasFacturacion.find(item => Number(item.idVenta) === Number(selector.value));
    if (!venta?.facturable) {
        mostrarEstado("Selecciona una venta completada que aún no tenga factura", "warning");
        return;
    }

    const boton = document.getElementById("btnEmitirFactura");
    boton.disabled = true;
    limpiarEstado();
    try {
        const respuesta = await fetch(API_FACTURACION, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ idVenta: venta.idVenta })
        });
        const resultado = await respuesta.json();
        if (!respuesta.ok || !resultado.success) {
            throw new Error(resultado.mensaje || "No se pudo crear la factura");
        }

        await cargarFacturacion();
        mostrarEstado(`${resultado.mensaje}: ${resultado.numeroFactura}`);
    } catch (error) {
        mostrarEstado(error.message, "danger");
        boton.disabled = false;
    }
}
=======
const API_FACTURACION = "../Modelos/gestionarFacturas.php";
const formularioFactura = document.getElementById("formFactura");
const ventaFactura = document.getElementById("ventaFactura");
const tablaProductos = document.getElementById("tablaProductos");
const tablaFacturas = document.getElementById("tablaFacturas");
const mensajeFactura = document.getElementById("mensajeFactura");
const botonCrearFactura = document.getElementById("crearFactura");
const buscarFactura = document.getElementById("buscarFactura");
const filtroEstadoFactura = document.getElementById("filtroEstadoFactura");

let facturas = [];
let facturaSeleccionada = null;

const formatoMoneda = new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0
});

async function solicitarFacturacion(url, opciones = {}) {
    const respuesta = await fetch(url, opciones);
    let resultado;

    try {
        resultado = await respuesta.json();
    } catch {
        throw new Error("El servidor devolvió una respuesta no válida.");
    }

    if (!respuesta.ok || !resultado.success) {
        throw new Error(resultado.mensaje || "No se pudo completar la operación.");
    }

    return resultado;
}

function mostrarMensaje(texto, tipo = "danger") {
    mensajeFactura.textContent = texto;
    mensajeFactura.className = `alert alert-${tipo}`;
}

function limpiarMensaje() {
    mensajeFactura.textContent = "";
    mensajeFactura.className = "alert d-none";
}

function formatearFecha(fecha) {
    if (!fecha) return "—";
    const normalizada = String(fecha).replace(" ", "T");
    const valor = new Date(normalizada);
    return Number.isNaN(valor.getTime())
        ? String(fecha)
        : valor.toLocaleDateString("es-CO");
}

function agregarCelda(fila, valor, clase = "") {
    const celda = document.createElement("td");
    celda.textContent = valor ?? "";
    if (clase) celda.className = clase;
    fila.appendChild(celda);
    return celda;
}

function mostrarConceptos(detalles) {
    tablaProductos.replaceChildren();

    if (!detalles.length) {
        tablaProductos.innerHTML = `
            <tr class="invoice-empty-state">
                <td colspan="6">
                    <span class="invoice-empty-icon"><i class="bi bi-receipt"></i></span>
                    <strong>La venta no tiene conceptos</strong>
                    <small>No se puede crear una factura sin conceptos.</small>
                </td>
            </tr>`;
        return;
    }

    detalles.forEach((detalle, indice) => {
        const fila = document.createElement("tr");
        agregarCelda(fila, String(indice + 1), "text-center");
        agregarCelda(fila, detalle.codigo || "—");
        agregarCelda(fila, detalle.descripcion || "Concepto");
        agregarCelda(fila, detalle.cantidad, "text-end");
        agregarCelda(fila, formatoMoneda.format(Number(detalle.precio_unitario) || 0), "text-end");
        agregarCelda(fila, formatoMoneda.format(Number(detalle.subtotal_linea) || 0), "text-end");
        tablaProductos.appendChild(fila);
    });
}

function mostrarTotales(venta) {
    document.getElementById("subtotalFactura").textContent =
        formatoMoneda.format(Number(venta.subtotal) || 0);
    document.getElementById("ivaFactura").textContent =
        formatoMoneda.format(Number(venta.impuesto) || 0);
    document.getElementById("granTotalFactura").textContent =
        formatoMoneda.format(Number(venta.total) || 0);
}

function limpiarDetalle() {
    facturaSeleccionada = null;
    document.getElementById("clienteFactura").textContent = "Selecciona una venta";
    document.getElementById("documentoClienteFactura").textContent = "";
    document.getElementById("metodoPagoFactura").textContent = "—";
    document.getElementById("referenciaVenta").textContent =
        "Selecciona una venta para ver sus conceptos.";
    mostrarConceptos([]);
    document.getElementById("subtotalFactura").textContent = formatoMoneda.format(0);
    document.getElementById("ivaFactura").textContent = formatoMoneda.format(0);
    document.getElementById("granTotalFactura").textContent = formatoMoneda.format(0);
    botonCrearFactura.disabled = true;
}

async function cargarDetalleVenta(idVenta) {
    limpiarMensaje();
    limpiarDetalle();
    if (!idVenta) return;

    ventaFactura.disabled = true;
    try {
        const url = `${API_FACTURACION}?venta=${encodeURIComponent(idVenta)}`;
        const resultado = await solicitarFacturacion(url);
        const venta = resultado.venta;

        facturaSeleccionada = venta;
        document.getElementById("clienteFactura").textContent =
            venta.cliente || "Cliente no registrado";
        const identificacion = [venta.tipo_documento, venta.numero_documento]
            .filter(Boolean)
            .join(" ");
        document.getElementById("documentoClienteFactura").textContent = identificacion;
        document.getElementById("metodoPagoFactura").textContent = venta.metodo_pago || "—";
        document.getElementById("referenciaVenta").textContent =
            `Venta ${venta.numero_venta} · ${formatearFecha(venta.fecha_venta)}`;
        mostrarConceptos(venta.detalles || []);
        mostrarTotales(venta);
        botonCrearFactura.disabled = !venta.detalles || venta.detalles.length === 0;
    } catch (error) {
        console.error(error);
        mostrarMensaje(error.message);
    } finally {
        ventaFactura.disabled = false;
    }
}

function mostrarFacturas() {
    const texto = buscarFactura.value.trim().toLocaleLowerCase("es");
    const estadoSeleccionado = filtroEstadoFactura.value;
    const filtradas = facturas.filter(factura => {
        const coincideTexto = [
            factura.numero_factura,
            factura.numero_venta,
            factura.cliente
        ].some(valor => String(valor || "").toLocaleLowerCase("es").includes(texto));
        return coincideTexto && (!estadoSeleccionado || factura.estado_dian === estadoSeleccionado);
    });

    tablaFacturas.replaceChildren();
    if (!filtradas.length) {
        const fila = document.createElement("tr");
        const celda = document.createElement("td");
        celda.colSpan = 7;
        celda.className = "text-center text-muted py-4";
        celda.textContent = facturas.length
            ? "No se encontraron facturas con esos filtros."
            : "Aún no hay facturas emitidas.";
        fila.appendChild(celda);
        tablaFacturas.appendChild(fila);
        return;
    }

    filtradas.forEach(factura => {
        const fila = document.createElement("tr");
        agregarCelda(fila, factura.numero_factura, "fw-semibold");
        agregarCelda(fila, factura.numero_venta);
        agregarCelda(fila, factura.cliente);
        agregarCelda(fila, formatearFecha(factura.fecha_emision));
        agregarCelda(fila, formatoMoneda.format(Number(factura.total) || 0));

        const celdaEstado = document.createElement("td");
        const insignia = document.createElement("span");
        insignia.className = factura.estado_dian === "Emitida"
            ? "badge bg-success-subtle text-success"
            : "badge bg-secondary-subtle text-secondary";
        insignia.textContent = factura.estado_dian;
        celdaEstado.appendChild(insignia);
        fila.appendChild(celdaEstado);

        const acciones = document.createElement("td");
        const imprimir = document.createElement("button");
        imprimir.type = "button";
        imprimir.className = "btn btn-sm btn-outline-primary";
        imprimir.dataset.idFactura = factura.id_factura;
        imprimir.textContent = "Imprimir";
        imprimir.setAttribute("aria-label", `Imprimir factura ${factura.numero_factura}`);
        acciones.appendChild(imprimir);
        fila.appendChild(acciones);
        tablaFacturas.appendChild(fila);
    });
}

async function cargarFacturacion() {
    ventaFactura.disabled = true;
    try {
        const resultado = await solicitarFacturacion(API_FACTURACION);
        const ventas = resultado.ventasDisponibles || [];
        facturas = resultado.facturas || [];

        ventaFactura.replaceChildren(new Option("Seleccionar venta", ""));
        ventas.forEach(venta => {
            const opcion = new Option(
                `${venta.numero_venta} · ${venta.cliente} · ${formatoMoneda.format(Number(venta.total) || 0)}`,
                venta.id_venta
            );
            ventaFactura.add(opcion);
        });

        if (!ventas.length) {
            ventaFactura.options[0].textContent = "No hay ventas pendientes de facturar";
        }

        mostrarFacturas();
    } catch (error) {
        console.error(error);
        ventaFactura.replaceChildren(new Option("No se pudieron cargar las ventas", ""));
        mostrarMensaje(error.message);
    } finally {
        ventaFactura.disabled = false;
    }
}

function escaparHTML(valor) {
    return String(valor ?? "").replace(/[&<>"']/g, caracter => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[caracter]);
}

async function imprimirFactura(factura) {
    const ventana = window.open("", "_blank");
    if (!ventana) {
        mostrarMensaje("Permite las ventanas emergentes para imprimir la factura.");
        return;
    }

    try {
        const url = `${API_FACTURACION}?venta=${encodeURIComponent(factura.id_venta)}`;
        const resultado = await solicitarFacturacion(url);
        const venta = resultado.venta;
        const conceptos = venta.detalles.map(detalle => `
            <tr>
                <td>${escaparHTML(detalle.codigo)}</td>
                <td>${escaparHTML(detalle.descripcion)}</td>
                <td class="numero">${escaparHTML(detalle.cantidad)}</td>
                <td class="numero">${escaparHTML(formatoMoneda.format(Number(detalle.precio_unitario) || 0))}</td>
                <td class="numero">${escaparHTML(formatoMoneda.format(Number(detalle.subtotal_linea) || 0))}</td>
            </tr>`).join("");

        ventana.document.write(`<!doctype html>
            <html lang="es"><head><meta charset="utf-8">
            <title>${escaparHTML(factura.numero_factura)}</title>
            <style>
                body{font:14px Arial,sans-serif;color:#243b53;margin:40px}
                header{display:flex;justify-content:space-between;border-bottom:2px solid #4267d5;padding-bottom:16px}
                h1{margin:0 0 8px}p{margin:5px 0}.datos{margin:24px 0}
                table{width:100%;border-collapse:collapse;margin:24px 0}
                th,td{border:1px solid #dce5ed;padding:9px;text-align:left}
                th{background:#f2f6fa}.numero{text-align:right}
                .total{margin-left:auto;width:280px}.total p{display:flex;justify-content:space-between}
                @media print{body{margin:18mm}}
            </style></head><body>
            <header><div><h1>WIPACER</h1><p>Factura de venta · Registro interno</p></div>
            <div><strong>${escaparHTML(factura.numero_factura)}</strong>
            <p>Fecha: ${escaparHTML(formatearFecha(factura.fecha_emision))}</p>
            <p>Estado: ${escaparHTML(factura.estado_dian)}</p></div></header>
            <section class="datos"><p><strong>Cliente:</strong> ${escaparHTML(venta.cliente || "Cliente no registrado")}</p>
            <p><strong>Documento:</strong> ${escaparHTML([venta.tipo_documento, venta.numero_documento].filter(Boolean).join(" "))}</p>
            <p><strong>Venta:</strong> ${escaparHTML(venta.numero_venta)}</p>
            <p><strong>Forma de pago:</strong> ${escaparHTML(venta.metodo_pago)}</p></section>
            <table><thead><tr><th>Código</th><th>Descripción</th><th>Cantidad</th><th>Valor unitario</th><th>Subtotal</th></tr></thead>
            <tbody>${conceptos}</tbody></table>
            <section class="total"><p><span>Subtotal</span><strong>${escaparHTML(formatoMoneda.format(Number(venta.subtotal) || 0))}</strong></p>
            <p><span>Impuestos</span><strong>${escaparHTML(formatoMoneda.format(Number(venta.impuesto) || 0))}</strong></p>
            <p><span>Total</span><strong>${escaparHTML(formatoMoneda.format(Number(venta.total) || 0))}</strong></p></section>
            ${factura.observaciones ? `<p><strong>Observaciones:</strong> ${escaparHTML(factura.observaciones)}</p>` : ""}
            </body></html>`);
        ventana.document.close();
        ventana.focus();
        ventana.setTimeout(() => ventana.print(), 250);
    } catch (error) {
        ventana.close();
        console.error(error);
        mostrarMensaje(error.message);
    }
}

ventaFactura.addEventListener("change", () => cargarDetalleVenta(ventaFactura.value));
buscarFactura.addEventListener("input", mostrarFacturas);
filtroEstadoFactura.addEventListener("change", mostrarFacturas);

formularioFactura.addEventListener("submit", async event => {
    event.preventDefault();
    if (!facturaSeleccionada) return;

    botonCrearFactura.disabled = true;
    limpiarMensaje();
    try {
        const resultado = await solicitarFacturacion(API_FACTURACION, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                id_venta: facturaSeleccionada.id_venta,
                observaciones: document.getElementById("observacionesFactura").value.trim()
            })
        });

        mostrarMensaje(`${resultado.mensaje}: ${resultado.factura.numero_factura}`, "success");
        formularioFactura.reset();
        limpiarDetalle();
        await cargarFacturacion();
    } catch (error) {
        console.error(error);
        mostrarMensaje(error.message);
        botonCrearFactura.disabled = false;
    }
});

tablaFacturas.addEventListener("click", async event => {
    const boton = event.target.closest("button[data-id-factura]");
    if (!boton) return;

    const factura = facturas.find(item => String(item.id_factura) === boton.dataset.idFactura);
    if (factura) await imprimirFactura(factura);
});

limpiarDetalle();
cargarFacturacion();
>>>>>>> 603c63f40bfa51629c62865d58178ebd737731c7

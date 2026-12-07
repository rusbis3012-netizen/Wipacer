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
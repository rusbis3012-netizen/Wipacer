const API_FACTURACION = "../Modelos/gestionarFacturas.php";
const formularioFactura = document.getElementById("formFactura");
const ventaFactura = document.getElementById("ventaFactura");
const tablaProductos = document.getElementById("tablaProductos");
const tablaFacturas = document.getElementById("tablaFacturas");
const mensajeFactura = document.getElementById("mensajeFactura");
const botonCrearFactura = document.getElementById("crearFactura");
const buscarFactura = document.getElementById("buscarFactura");
const filtroEstadoFactura = document.getElementById("filtroEstadoFactura");
const modalDetalleFactura = document.getElementById("modalDetalleFactura");
const modalEditarFactura = document.getElementById("modalEditarFactura");
const formEditarFactura = document.getElementById("formEditarFactura");
const errorEditarFactura = document.getElementById("errorEditarFactura");
const editarVentaFactura = document.getElementById("editarVentaFactura");
const editarClienteFactura = document.getElementById("editarClienteFactura");
const editarMetodoFactura = document.getElementById("editarMetodoFactura");
const editarConceptosFactura = document.getElementById("editarConceptosFactura");
const editarImpuestoFactura = document.getElementById("editarImpuestoFactura");

let facturas = [];
// Variable para almacenar la factura seleccionada al crear una nueva factura
let facturaSeleccionada = null;
// Variable para almacenar los datos de la factura que se está editando
let datosEdicionFactura = null;
// Formateador de moneda para pesos colombianos

const formatoMoneda = new Intl.NumberFormat("es-CO", {
    // Formatea el número como moneda en pesos colombianos
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0
});
// Función para solicitar datos al servidor y manejar errores
async function solicitarFacturacion(opciones = {}, consulta = "") {
    const respuesta = await fetch(`${API_FACTURACION}${consulta}`, opciones);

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

// Muestra un aviso de éxito o error en la pantalla.
function mostrarMensaje(texto, tipo = "danger") {
    mensajeFactura.textContent = texto;
    mensajeFactura.className = `alert alert-${tipo}`;
}

// Oculta el aviso actual y limpia su texto.
function limpiarMensaje() {
    mensajeFactura.textContent = "";
    mensajeFactura.className = "alert d-none";
}

// Cierra el modal recibido.
function cerrarModalFactura(modal) {
    modal.style.display = "none";
}

// Rellena y abre el modal con los datos de una factura.
function mostrarDetalleFactura(factura) {
    document.getElementById("detalleFacturaNumero").textContent = factura.numero_factura || "";
    document.getElementById("detalleFacturaVenta").textContent = factura.numero_venta || "—";
    document.getElementById("detalleFacturaFecha").textContent = formatearFecha(factura.fecha_emision);
    document.getElementById("detalleFacturaCliente").textContent = factura.cliente || "Cliente no registrado";
    document.getElementById("detalleFacturaTotal").textContent =
        formatoMoneda.format(Number(factura.total) || 0);
    document.getElementById("detalleFacturaEstado").textContent = factura.estado_dian || "—";
    document.getElementById("detalleFacturaObservaciones").textContent = factura.observaciones || "Sin observaciones";
    modalDetalleFactura.style.display = "flex";
}

// Solicita al servidor los datos completos y abre el formulario de edición.
function abrirEdicionFactura(factura) {
    return solicitarFacturacion(
        {},
        `?factura=${encodeURIComponent(factura.id_factura)}`
    ).then(datos => {
        datosEdicionFactura = datos;
        const registro = datos.factura;
        document.getElementById("editarIdFactura").value = registro.id_factura;
        document.getElementById("editarFacturaNumero").textContent = registro.numero_factura || "";
        document.getElementById("editarNumeroFactura").value = registro.numero_factura || "";
        document.getElementById("editarFechaFactura").value =
            String(registro.fecha_emision || "").slice(0, 10);
        document.getElementById("editarEstadoFactura").value = registro.estado_dian;
        document.getElementById("editarObservacionesFactura").value = registro.observaciones || "";

        editarVentaFactura.replaceChildren();
        datos.ventas.forEach(venta => {
            editarVentaFactura.add(new Option(
                `${venta.numero_venta} · ${venta.cliente} · ${formatoMoneda.format(Number(venta.total) || 0)}`,
                venta.id_venta
            ));
        });
        editarVentaFactura.value = String(registro.id_venta);

        editarClienteFactura.replaceChildren();
        datos.clientes.forEach(cliente => {
            editarClienteFactura.add(new Option(cliente.nombre, cliente.id_cliente));
        });
        editarClienteFactura.value = String(registro.id_cliente);
        editarMetodoFactura.value = registro.metodo_pago;
        editarImpuestoFactura.value = Number(registro.impuesto || 0).toFixed(2);
        renderizarConceptosEdicion(registro.detalles);
        errorEditarFactura.textContent = "";
        recalcularTotalesEdicion();
        modalEditarFactura.style.display = "flex";
    });
}
// Renderiza los conceptos de la factura en el formulario de edición
function renderizarConceptosEdicion(detalles) {
    editarConceptosFactura.replaceChildren();
    detalles.forEach(detalle => editarConceptosFactura.appendChild(crearFilaConcepto(detalle)));
}

// Crea una fila editable para un producto o servicio de la factura.
function crearFilaConcepto(detalle = {}) {
    const fila = document.createElement("tr");
    fila.dataset.idDetalle = detalle.id_detalle || "";
    fila.dataset.idServicio = detalle.id_servicio || "";

    const celdaConcepto = document.createElement("td");
    if (detalle.id_servicio) {
        celdaConcepto.textContent = detalle.descripcion || "Servicio";
        celdaConcepto.dataset.servicio = "true";
    } else {
        const selector = document.createElement("select");
        selector.className = "form-select form-select-sm concepto-producto";
        selector.required = true;
        selector.add(new Option("Seleccionar producto", ""));
        datosEdicionFactura.productos.forEach(producto => {
            const opcion = new Option(
                `${producto.codigo_sku} · ${producto.nombre_producto} (stock: ${producto.stock_actual})`,
                producto.id_producto
            );
            opcion.dataset.precio = producto.precio_venta;
            if (Number(producto.stock_actual) <= 0 && String(producto.id_producto) !== String(detalle.id_producto)) {
                opcion.disabled = true;
            }
            selector.add(opcion);
        });

        if (detalle.id_producto && !Array.from(selector.options).some(
            opcion => opcion.value === String(detalle.id_producto)
        )) {
            const opcionActual = new Option(
                `${detalle.codigo || ""} · ${detalle.descripcion || "Producto actual"} (stock: ${detalle.stock ?? 0})`,
                detalle.id_producto
            );
            opcionActual.dataset.precio = detalle.precio_unitario || 0;
            selector.add(opcionActual);
        }
        selector.value = detalle.id_producto ? String(detalle.id_producto) : "";
        const seleccion = selector.options[selector.selectedIndex];
        if (seleccion && detalle.precio_unitario !== undefined) {
            seleccion.dataset.precio = detalle.precio_unitario;
        }
        selector.addEventListener("change", () => {
            const actual = selector.options[selector.selectedIndex];
            fila.querySelector(".concepto-precio").value = Number(actual?.dataset.precio || 0).toFixed(2);
            recalcularTotalesEdicion();
        });
        celdaConcepto.appendChild(selector);
    }

    const celdaCantidad = document.createElement("td");
    const cantidad = document.createElement("input");
    cantidad.type = "number";
    cantidad.min = "1";
    cantidad.step = "1";
    cantidad.required = true;
    cantidad.className = "form-control form-control-sm concepto-cantidad";
    cantidad.value = detalle.cantidad || 1;
    cantidad.addEventListener("input", recalcularTotalesEdicion);
    celdaCantidad.appendChild(cantidad);

    const celdaPrecio = document.createElement("td");
    const precio = document.createElement("input");
    precio.type = "number";
    precio.min = "0";
    precio.step = "0.01";
    precio.required = true;
    precio.className = "form-control form-control-sm concepto-precio";
    precio.value = Number(detalle.precio_unitario || 0).toFixed(2);
    precio.addEventListener("input", recalcularTotalesEdicion);
    celdaPrecio.appendChild(precio);

    const celdaSubtotal = document.createElement("td");
    celdaSubtotal.className = "text-end fw-semibold concepto-subtotal";

    const celdaEliminar = document.createElement("td");
    const eliminar = document.createElement("button");
    eliminar.type = "button";
    eliminar.className = "btn btn-sm btn-outline-danger";
    eliminar.setAttribute("aria-label", "Eliminar concepto");
    eliminar.innerHTML = '<i class="bi bi-trash" aria-hidden="true"></i>';
    eliminar.addEventListener("click", () => {
        fila.remove();
        recalcularTotalesEdicion();
    });
    celdaEliminar.appendChild(eliminar);

    fila.append(celdaConcepto, celdaCantidad, celdaPrecio, celdaSubtotal, celdaEliminar);
    return fila;
}

// Recalcula subtotales y total cuando cambian cantidades, precios o impuestos.
function recalcularTotalesEdicion() {
    let subtotal = 0;
    editarConceptosFactura.querySelectorAll("tr").forEach(fila => {
        const cantidad = Number(fila.querySelector(".concepto-cantidad").value || 0);
        const precio = Number(fila.querySelector(".concepto-precio").value || 0);
        const subtotalLinea = cantidad * precio;
        subtotal += subtotalLinea;
        fila.querySelector(".concepto-subtotal").textContent =
            formatoMoneda.format(Number.isFinite(subtotalLinea) ? subtotalLinea : 0);
    });
    const impuesto = Number(editarImpuestoFactura.value || 0);
    document.getElementById("editarSubtotalFactura").value = formatoMoneda.format(subtotal);
    document.getElementById("editarTotalFactura").value = formatoMoneda.format(subtotal + impuesto);
}

// Agrega una fila vacía para incluir otro concepto en la factura.
document.getElementById("agregarConceptoFactura").addEventListener("click", () => {
    editarConceptosFactura.appendChild(crearFilaConcepto());
});

// Actualiza los totales al modificar el impuesto.
editarImpuestoFactura.addEventListener("input", recalcularTotalesEdicion);

// Al cambiar la venta asociada, carga sus datos para sincronizar cliente, pago y conceptos.
editarVentaFactura.addEventListener("change", async () => {
    if (!editarVentaFactura.value) return;
    errorEditarFactura.textContent = "";
    renderizarConceptosEdicion([]);
    try {
        const resultado = await solicitarFacturacion(
            {},
            `?venta=${encodeURIComponent(editarVentaFactura.value)}`
        );
        const venta = resultado.venta;
        editarClienteFactura.value = String(venta.id_cliente || "");
        editarMetodoFactura.value = venta.metodo_pago;
        editarImpuestoFactura.value = Number(venta.impuesto || 0).toFixed(2);
        renderizarConceptosEdicion(venta.detalles || []);
        recalcularTotalesEdicion();
    } catch (error) {
        errorEditarFactura.textContent = error.message;
    }
});

// Convierte una fecha recibida del servidor al formato local de Colombia.
function formatearFecha(fecha) {
    if (!fecha) return "—";
    const normalizada = String(fecha).replace(" ", "T");
    const valor = new Date(normalizada);
    return Number.isNaN(valor.getTime())
        ? String(fecha)
        : valor.toLocaleDateString("es-CO");
}

// Crea una celda de tabla usando texto y, opcionalmente, una clase CSS.
function agregarCelda(fila, valor, clase = "") {
    const celda = document.createElement("td");
    celda.textContent = valor ?? "";
    if (clase) celda.className = clase;
    fila.appendChild(celda);
    return celda;
}

// Dibuja en la pantalla los productos o servicios de la venta seleccionada.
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

// Actualiza los valores de subtotal, impuesto y total de la venta.
function mostrarTotales(venta) {
    document.getElementById("subtotalFactura").textContent =
        formatoMoneda.format(Number(venta.subtotal) || 0);
    document.getElementById("ivaFactura").textContent =
        formatoMoneda.format(Number(venta.impuesto) || 0);
    document.getElementById("granTotalFactura").textContent =
        formatoMoneda.format(Number(venta.total) || 0);
}

// Restablece el panel de venta antes de elegir otra o después de emitir una factura.
function limpiarDetalle() {
    facturaSeleccionada = null;
    document.getElementById("clienteFactura").textContent = "Selecciona una venta";
    document.getElementById("documentoClienteFactura").textContent = "";
    document.getElementById("metodoPagoFactura").textContent = "—";
    document.getElementById("referenciaVenta").textContent =
        "Selecciona una venta para ver sus conceptos.";
    mostrarConceptos([]);// Limpia la tabla de conceptos
    document.getElementById("subtotalFactura").textContent = formatoMoneda.format(0); // Limpia el subtotal
    document.getElementById("ivaFactura").textContent = formatoMoneda.format(0);
    document.getElementById("granTotalFactura").textContent = formatoMoneda.format(0);
    botonCrearFactura.disabled = true; // Deshabilita el botón de crear factura hasta que se seleccione una venta válida
}

// Obtiene del servidor el cliente, los conceptos y los totales de una venta.
async function cargarDetalleVenta(idVenta) {
    limpiarMensaje(); // Limpia cualquier mensaje previo
    limpiarDetalle(); // Limpia el detalle de la venta antes de cargar uno nuevo
    if (!idVenta) return; // Si no hay venta seleccionada, no hace nada

    ventaFactura.disabled = true; // Deshabilita el selector de ventas mientras se cargan los datos
    try {
        const resultado = await solicitarFacturacion(
            {},
            `?venta=${encodeURIComponent(idVenta)}` // Agrega el parámetro de consulta para obtener los datos de la venta seleccionada
        );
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

// Filtra las facturas cargadas y vuelve a dibujar su tabla con acciones disponibles.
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
        const ver = document.createElement("button");
        ver.type = "button";
        ver.className = "btn btn-sm btn-outline-secondary me-1";
        ver.dataset.accion = "ver";
        ver.dataset.idFactura = factura.id_factura;
        ver.textContent = "Ver";
        acciones.appendChild(ver);

        const editar = document.createElement("button");
        editar.type = "button";
        editar.className = "btn btn-sm btn-outline-warning me-1";
        editar.dataset.accion = "editar";
        editar.dataset.idFactura = factura.id_factura;
        editar.textContent = "Editar";
        acciones.appendChild(editar);

        const eliminar = document.createElement("button");
        eliminar.type = "button";
        eliminar.className = "btn btn-sm btn-outline-danger me-1";
        eliminar.dataset.accion = "eliminar";
        eliminar.dataset.idFactura = factura.id_factura;
        eliminar.textContent = "Eliminar";
        acciones.appendChild(eliminar);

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

// Carga las ventas pendientes de facturar y el historial de facturas.
async function cargarFacturacion() {
    ventaFactura.disabled = true;// Deshabilita el selector de ventas mientras se cargan los datos
    try {
        const resultado = await solicitarFacturacion();
        const ventas = resultado.ventasDisponibles || []; 
        facturas = resultado.facturas || []; 

        ventaFactura.replaceChildren(new Option("Seleccionar venta", "")); // Agrega la opción inicial para seleccionar una venta
        ventas.forEach(venta => { //recorre las ventas pendientes de facturar y crea una opción para cada una
            const opcion = new Option(
                `${venta.numero_venta} · ${venta.cliente} · ${formatoMoneda.format(Number(venta.total) || 0)}`,
                venta.id_venta
            ); // Crea una opción para cada venta pendiente de facturar
            ventaFactura.add(opcion);// Agrega la opción al selector de ventas
        });

        if (!ventas.length) {
            ventaFactura.options[0].textContent = "No hay ventas pendientes de facturar"; 
        }

        mostrarFacturas();// Muestra las facturas cargadas en la tabla
    } catch (error) {
        console.error(error);
        ventaFactura.replaceChildren(new Option("No se pudieron cargar las ventas", ""));
        mostrarMensaje(error.message);
    } finally {
        ventaFactura.disabled = false;
    }
}

// Escapa caracteres especiales antes de insertar datos en el documento de impresión.
function escaparHTML(valor) {
    return String(valor ?? "").replace(/[&<>"']/g, caracter => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[caracter]);
}

// Genera una versión imprimible de la factura usando los datos actuales de la venta.
async function imprimirFactura(factura) {
    const ventana = window.open("", "_blank");
    if (!ventana) {
        mostrarMensaje("Permite las ventanas emergentes para imprimir la factura.");
        return;
    }

    try {
        // Solicita los datos completos de la venta asociada a la factura para imprimir
        const resultado = await solicitarFacturacion(
            {},
            `?venta=${encodeURIComponent(factura.id_venta)}`
        );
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

// Mantiene visible el detalle de la venta elegida y actualiza la lista al filtrar.
ventaFactura.addEventListener("change", () => cargarDetalleVenta(ventaFactura.value));
buscarFactura.addEventListener("input", mostrarFacturas);
filtroEstadoFactura.addEventListener("change", mostrarFacturas);

// Emite una factura para la venta seleccionada y refresca los datos si tuvo éxito.
formularioFactura.addEventListener("submit", async event => {
    event.preventDefault();
    if (!facturaSeleccionada) return;

    botonCrearFactura.disabled = true;
    limpiarMensaje();
    try {
        const resultado = await solicitarFacturacion({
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

// Gestiona las acciones de cada factura: ver, editar, eliminar o imprimir.
tablaFacturas.addEventListener("click", async event => {
    const boton = event.target.closest("button[data-id-factura]");
    if (!boton) return;

    const factura = facturas.find(item => String(item.id_factura) === boton.dataset.idFactura);
    if (!factura) return;

    if (boton.dataset.accion === "ver") {
        mostrarDetalleFactura(factura);
        return;
    }

    if (boton.dataset.accion === "editar") {
        try {
            await abrirEdicionFactura(factura);
        } catch (error) {
            mostrarMensaje(error.message);
        }
        return;
    }

    if (boton.dataset.accion === "eliminar") {
        if (!window.confirm(`¿Eliminar la factura ${factura.numero_factura}?`)) return;
        try {
            const resultado = await solicitarFacturacion({
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ accion: "eliminar", id_factura: factura.id_factura })
            });
            await cargarFacturacion();
            mostrarMensaje(resultado.mensaje, "success");
        } catch (error) {
            mostrarMensaje(error.message);
        }
        return;
    }

    await imprimirFactura(factura);
});

// Envía los cambios de la factura y su venta asociada al servidor.
formEditarFactura.addEventListener("submit", async event => {
    event.preventDefault();
    errorEditarFactura.textContent = "";
    const botonGuardar = formEditarFactura.querySelector('button[type="submit"]');
    botonGuardar.disabled = true;
    try {
        const resultado = await solicitarFacturacion({
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                accion: "editar_completa",
                id_factura: document.getElementById("editarIdFactura").value,
                numero_factura: document.getElementById("editarNumeroFactura").value.trim(),
                fecha_emision: document.getElementById("editarFechaFactura").value,
                id_venta: editarVentaFactura.value,
                id_cliente: editarClienteFactura.value,
                metodo_pago: editarMetodoFactura.value,
                impuesto: editarImpuestoFactura.value,
                detalles: Array.from(editarConceptosFactura.querySelectorAll("tr")).map(fila => ({
                    id_detalle: fila.dataset.idDetalle || null,
                    id_producto: fila.querySelector(".concepto-producto")?.value || null,
                    id_servicio: fila.dataset.idServicio || null,
                    cantidad: fila.querySelector(".concepto-cantidad").value,
                    precio_unitario: fila.querySelector(".concepto-precio").value
                })),
                observaciones: document.getElementById("editarObservacionesFactura").value.trim(),
                estado_dian: document.getElementById("editarEstadoFactura").value
            })
        });
        cerrarModalFactura(modalEditarFactura);
        await cargarFacturacion();
        mostrarMensaje(resultado.mensaje, "success");
    } catch (error) {
        errorEditarFactura.textContent = error.message;
    } finally {
        botonGuardar.disabled = false;
    }
});

// Permite cerrar los modales mediante sus botones o haciendo clic en el fondo.
document.querySelectorAll("[data-cerrar-modal-factura]").forEach(boton => {
    boton.addEventListener("click", () => {
        const modal = boton.dataset.cerrarModalFactura === "editar"
            ? modalEditarFactura
            : modalDetalleFactura;
        cerrarModalFactura(modal);
    });
});

// Cierra cada modal al hacer clic fuera de su contenido.
[modalDetalleFactura, modalEditarFactura].forEach(modal => {
    modal.addEventListener("click", event => {
        if (event.target === modal) cerrarModalFactura(modal);
    });
});

// Inicializa el formulario vacío y carga los datos de facturación al abrir la página.
limpiarDetalle();
cargarFacturacion();

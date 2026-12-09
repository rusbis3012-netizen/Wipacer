const modal = document.getElementById("modalVenta");
const botonAbrir = document.getElementById("abrirFormulario");
const botonCerrar = document.getElementById("cerrarFormulario");
const botonCancelar = document.getElementById("cancelarVenta");
const formularioVenta = document.getElementById("formNuevaVenta");
const tablaVentas = document.querySelector("#tablaVentas tbody");
const clienteVenta = document.getElementById("clienteVenta");
const productoVenta = document.getElementById("productoVenta");
const cantidadVenta = document.getElementById("cantidadVenta");
const precioVenta = document.getElementById("precioVenta");
const metodoVenta = document.getElementById("metodoVenta");
const estadoVenta = document.getElementById("estadoVenta");
const buscadorVentas = document.getElementById("buscarventa");
const filtroEstado = document.getElementById("filtroEstado");
const modalDetalleVenta = document.getElementById("modalDetalleVenta");
const modalEditarVenta = document.getElementById("modalEditarVenta");
const formEditarVenta = document.getElementById("formEditarVenta");
const editarIdVenta = document.getElementById("editarIdVenta");
const editarEstadoVenta = document.getElementById("editarEstadoVenta");
const editarClienteVenta = document.getElementById("editarClienteVenta");
const editarProductoVenta = document.getElementById("editarProductoVenta");
const editarCantidadVenta = document.getElementById("editarCantidadVenta");
const editarPrecioVenta = document.getElementById("editarPrecioVenta");
const editarMetodoVenta = document.getElementById("editarMetodoVenta");
const editarTotalVenta = document.getElementById("editarTotalVenta");
let clientesDisponibles = [];
let productosDisponibles = [];

function formatoDinero(valor) {
    //convierte el valor a moneda colombiana
    return Number(valor || 0).toLocaleString("es-CO", {
        style: "currency",
        currency: "COP",
        maximumFractionDigits: 0
    });
}

function escaparHTML(valor) {
    //previene la inyeccion de codigo 
    const elemento = document.createElement("span");
    //crea un element span 
    elemento.textContent = valor ?? "";
    //asigna el contenido como texto 
    return elemento.innerHTML;
    //lo devuelve como html
}

function fechaCorta(fecha) {
    //convierte la fecha a formato corto
    if (!fecha) return "";
    return new Date(fecha).toLocaleDateString("es-CO");
    //lo convierte a ej 12/09/2026
}

function claseEstado(estado) {
    //devuelve la clase css correspondiente al estado de la venta
    if (estado === "Pendiente") return "pendiente";
    if (estado === "Anulada") return "cancelada";
    return "pagada";
}

function mostrarVentas(ventas) {
    //recibe un array de ventas y las muestra en la tabla
    tablaVentas.innerHTML = "";
    //limpia la tabla antes de mostrar las ventas

    if (!ventas.length) {
        tablaVentas.innerHTML = '<tr><td colspan="6" class="text-center text-secondary py-4">Aún no hay ventas registradas.</td></tr>';
        return;
    }

    ventas.forEach((venta) => {
        const fila = document.createElement("tr");
        fila.dataset.estado = venta.estado;
        //save el estado en un atributo de la fila 
        fila.innerHTML = `
            <td>${escaparHTML(venta.numero_venta)}</td>
            <td>${escaparHTML(venta.cliente || "Cliente eliminado")}</td>
            <td>${escaparHTML(fechaCorta(venta.fecha_venta))}</td>
            <td>${formatoDinero(venta.total)}</td>
            <td><span class="estado ${claseEstado(venta.estado)}">${venta.estado}</span></td>
            <td>
                <button type="button" class="btn btn-sm btn-outline-primary boton-ver me-1" data-venta="${venta.id_venta}" title="Ver detalle">Ver</button>
                <button type="button" class="btn btn-sm btn-outline-warning boton-editar me-1" data-venta="${venta.id_venta}" title="Editar venta">Editar</button>
                <button type="button" class="btn btn-sm btn-outline-danger boton-eliminar" data-venta="${venta.id_venta}" title="Eliminar venta">Eliminar</button>
            </td>
        `;
        tablaVentas.appendChild(fila);
        //agrega la fila a la tabla
    });
}

function filtrarVentas() {
    const texto = buscadorVentas.value.toLowerCase().trim();
    const estado = filtroEstado.value;
    const estadosPermitidos = {
        Pagada: "Completada",
        Pendiente: "Pendiente",
        Cancelada: "Anulada"
    };

    tablaVentas.querySelectorAll("tr").forEach((fila) => {
        if (!fila.dataset.estado) return;
        const coincideTexto = fila.textContent.toLowerCase().includes(texto);
        const coincideEstado = !estado || fila.dataset.estado === estadosPermitidos[estado];
        fila.style.display = coincideTexto && coincideEstado ? "" : "none";
    });
}

async function cargarDatosVentas() {
    try {
        const respuesta = await fetch("../Modelos/obtenerDatosVentas.php");
        const resultado = await respuesta.json();

        if (!respuesta.ok || !resultado.success) {
            throw new Error(resultado.mensaje || "No se pudieron cargar los datos");
        }

        clientesDisponibles = resultado.clientes;
        productosDisponibles = resultado.productos;
        clienteVenta.innerHTML = '<option value="">Seleccionar cliente</option>';
        clientesDisponibles.forEach((cliente) => {
            const opcion = document.createElement("option");
            opcion.value = cliente.IdCliente;
            opcion.textContent = cliente.Nombre;
            clienteVenta.appendChild(opcion);
        });

        productoVenta.innerHTML = '<option value="">Seleccionar producto</option>';
        productosDisponibles.forEach((producto) => {
            const opcion = document.createElement("option");
            opcion.value = producto.IdProducto;
            opcion.textContent = `${producto.Nombre} (Stock: ${producto.Stock})`;
            opcion.dataset.precio = producto.PrecioVenta;
            productoVenta.appendChild(opcion);
        });

        document.getElementById("ventasTotales").textContent = resultado.resumen.total;
        document.getElementById("ventasIngresos").textContent = formatoDinero(resultado.resumen.ingresos);
        document.getElementById("ventasPagadas").textContent = resultado.resumen.pagadas;
        document.getElementById("ventasPendientes").textContent = resultado.resumen.pendientes;
        document.getElementById("estadoPagosCantidad").textContent =
            `${resultado.resumen.total} ventas registradas`;
        document.getElementById("estadoPagosPagadas").textContent = resultado.resumen.pagadas;
        document.getElementById("estadoPagosPendientes").textContent = resultado.resumen.pendientes;
        const porcentaje = resultado.resumen.total
            ? Math.round((resultado.resumen.pagadas / resultado.resumen.total) * 100)
            : 0;
        document.getElementById("estadoPagosPorcentaje").textContent = `${porcentaje}%`;
        //actualiza el porcentaje de ventas pagadas
        document.getElementById("estadoPagosPorcentaje").setAttribute(
            "aria-label",
            `${porcentaje} por ciento pagadas`
        );
        document.getElementById("estadoPagosNota").textContent = resultado.resumen.total
            ? `El ${porcentaje}% de las ventas ya está al día.`
            : "Aún no hay ventas registradas.";
        mostrarVentas(resultado.ventas);
    } catch (error) {
        console.error(error);
        alert(error.message);
    }
}

function actualizarPrecioYTotalEdicion() {
    const seleccion = editarProductoVenta.options[editarProductoVenta.selectedIndex];
    const precio = Number(seleccion?.dataset.precio || 0);
    const cantidad = Number(editarCantidadVenta.value || 0);
    editarPrecioVenta.value = formatoDinero(precio);
    editarTotalVenta.textContent = `Total: ${formatoDinero(precio * cantidad)}`;
}

function prepararModalEditarVenta(venta) {
    if (!Array.isArray(venta.detalles) || venta.detalles.length !== 1 ||
        !venta.detalles[0].id_producto || venta.detalles[0].id_servicio) {
        throw new Error("Esta venta contiene varios conceptos o servicios y no se puede editar desde este formulario.");
    }

    const detalle = venta.detalles[0];
    editarIdVenta.value = venta.id_venta;
    document.getElementById("editarNumeroVenta").textContent = venta.numero_venta;

    editarClienteVenta.replaceChildren(new Option("Seleccionar cliente", ""));
    clientesDisponibles.forEach(cliente => {
        editarClienteVenta.add(new Option(cliente.Nombre, cliente.IdCliente));
    });
    editarClienteVenta.value = String(venta.id_cliente);

    editarProductoVenta.replaceChildren();
    productosDisponibles.forEach(producto => {
        const opcion = new Option(
            `${producto.Nombre} (Stock: ${producto.Stock})`,
            producto.IdProducto
        );
        opcion.dataset.precio = producto.PrecioVenta;
        editarProductoVenta.add(opcion);
    });

    const idProductoActual = String(detalle.id_producto);
    let opcionActual = Array.from(editarProductoVenta.options).find(
        opcion => opcion.value === idProductoActual
    );
    if (!opcionActual) {
        opcionActual = new Option(
            `${detalle.producto || "Producto actual"} (stock actual: ${detalle.stock})`,
            idProductoActual
        );
        editarProductoVenta.add(opcionActual);
    }
    opcionActual.dataset.precio = detalle.precio_unitario;
    editarProductoVenta.value = idProductoActual;

    editarCantidadVenta.value = detalle.cantidad;
    editarMetodoVenta.value = venta.metodo_pago;
    editarEstadoVenta.value = venta.estado;
    actualizarPrecioYTotalEdicion();
    modalEditarVenta.style.display = "flex";
}

editarProductoVenta.addEventListener("change", actualizarPrecioYTotalEdicion);
editarCantidadVenta.addEventListener("input", actualizarPrecioYTotalEdicion);

productoVenta.addEventListener("change", () => {
    const seleccionada = productoVenta.options[productoVenta.selectedIndex];
    precioVenta.value = seleccionada?.dataset.precio || "";
});

formularioVenta.addEventListener("submit", async (event) => {
    //escucha cuando se envia el formulario de nueva venta
    event.preventDefault();

    const botonGuardar = formularioVenta.querySelector('button[type="submit"]');
    botonGuardar.disabled = true;
    //deshabilita el boton para evitar durante el envio 

    try {
        const respuesta = await fetch("../Modelos/guardarVentas.php", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                cliente: clienteVenta.value,
                producto: productoVenta.value,
                cantidad: cantidadVenta.value,
                metodoPago: metodoVenta.value,
                estado: estadoVenta.value
            })
        });
        const resultado = await respuesta.json();

        if (!respuesta.ok || !resultado.success) {
            throw new Error(resultado.mensaje || "No se pudo registrar la venta");
        }

        formularioVenta.reset();
        precioVenta.value = "";
        modal.style.display = "none";
        await cargarDatosVentas(); //actualiza la tabla 
        alert(`Venta registrada: ${resultado.numeroVenta}`); //muestra el numero de venta generado
    } catch (error) {
        alert(error.message);
    } finally {
        botonGuardar.disabled = false;
    }
});

botonAbrir.addEventListener("click", () => {
    modal.style.display = "flex";
    //cambia el estado del modal a flex= visible para mostrarlo
});
botonCerrar.addEventListener("click", () => modal.style.display = "none");
botonCancelar.addEventListener("click", () => modal.style.display = "none");
modal.addEventListener("click", (event) => {
    if (event.target === modal) modal.style.display = "none";
    //si el click es fuera del formulario, cierra el modal
});

function cerrarModalVenta(elemento) {
    elemento.style.display = "none";
}

document.getElementById("cerrarDetalleVenta").addEventListener("click", () => cerrarModalVenta(modalDetalleVenta));
document.getElementById("cerrarDetalleVentaFooter").addEventListener("click", () => cerrarModalVenta(modalDetalleVenta));
document.getElementById("cerrarEditarVenta").addEventListener("click", () => cerrarModalVenta(modalEditarVenta));
document.getElementById("cancelarEditarVenta").addEventListener("click", () => cerrarModalVenta(modalEditarVenta));
modalDetalleVenta.addEventListener("click", event => {
    if (event.target === modalDetalleVenta) cerrarModalVenta(modalDetalleVenta);
});
modalEditarVenta.addEventListener("click", event => {
    if (event.target === modalEditarVenta) cerrarModalVenta(modalEditarVenta);
});

formEditarVenta.addEventListener("submit", async event => {
    event.preventDefault();
    const botonGuardar = formEditarVenta.querySelector('button[type="submit"]');
    botonGuardar.disabled = true;
    try {
        const respuesta = await fetch("../Modelos/guardarVentas.php", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                accion: "editar",
                id_venta: editarIdVenta.value,
                cliente: editarClienteVenta.value,
                producto: editarProductoVenta.value,
                cantidad: editarCantidadVenta.value,
                metodoPago: editarMetodoVenta.value,
                estado: editarEstadoVenta.value
            })
        });
        const resultado = await respuesta.json();
        if (!respuesta.ok || !resultado.success) {
            throw new Error(resultado.mensaje || "No se pudo actualizar la venta");
        }
        cerrarModalVenta(modalEditarVenta);
        await cargarDatosVentas();
        alert(resultado.mensaje);
    } catch (error) {
        alert(error.message);
    } finally {
        botonGuardar.disabled = false;
    }
});

buscadorVentas.addEventListener("input", filtrarVentas); 
//escucha cuando se escribe en el buscador y filtra las ventas
filtroEstado.addEventListener("change", filtrarVentas);
//escucha cuando se cambia el filtro de estado y filtra las ventas

tablaVentas.addEventListener("click", async event => {
    const boton = event.target.closest(".boton-ver, .boton-editar, .boton-eliminar");
    if (!boton) return;

    const idVenta = boton.dataset.venta;
    const fila = boton.closest("tr");

    if (boton.classList.contains("boton-ver")) {
        fetch(`../Modelos/obtenerDatosVentas.php?id=${encodeURIComponent(idVenta)}`)
            .then(respuesta => respuesta.json())
            .then(resultado => {
                if (!resultado.success) throw new Error(resultado.mensaje);
                const venta = resultado.venta;
                document.getElementById("detalleNumeroVenta").textContent = venta.numero_venta;
                document.getElementById("detalleContenidoVenta").innerHTML = `
                    <p><strong>Cliente:</strong> ${escaparHTML(venta.cliente)}</p>
                    <p><strong>Fecha:</strong> ${escaparHTML(fechaCorta(venta.fecha_venta))}</p>
                    <p><strong>Total:</strong> ${formatoDinero(venta.total)}</p>
                    <p><strong>Método de pago:</strong> ${escaparHTML(venta.metodo_pago)}</p>
                    <p><strong>Estado:</strong> ${escaparHTML(venta.estado)}</p>
                `;
                modalDetalleVenta.style.display = "flex";
            })
            .catch(error => alert(error.message));
        return;
    }

    if (boton.classList.contains("boton-editar")) {
        try {
            const respuesta = await fetch(`../Modelos/obtenerDatosVentas.php?id=${encodeURIComponent(idVenta)}`);
            const resultado = await respuesta.json();
            if (!respuesta.ok || !resultado.success) {
                throw new Error(resultado.mensaje || "No se pudo cargar la venta");
            }
            prepararModalEditarVenta(resultado.venta);
        } catch (error) {
            alert(error.message);
        }
        return;
    }

    if (boton.classList.contains("boton-eliminar") &&
        window.confirm(`¿Eliminar la venta ${fila.children[0].textContent}?`)) {
        fetch("../Modelos/guardarVentas.php", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ accion: "eliminar", id_venta: idVenta })
        })
            .then(respuesta => respuesta.json())
            .then(async resultado => {
                if (!resultado.success) throw new Error(resultado.mensaje);
                await cargarDatosVentas();
                alert(resultado.mensaje);
            })
            .catch(error => alert(error.message));
    }
});

precioVenta.readOnly = true;
cargarDatosVentas();

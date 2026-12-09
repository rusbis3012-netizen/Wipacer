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
            opcion.dataset.precio = producto.PrecioVenta; //almacena el precio del producto en un atributo de datos
            productoVenta.appendChild(opcion);
        });

        document.getElementById("ventasTotales").textContent = resultado.resumen.total;
        //actualiza el resumen de ventas en la interfaz
        document.getElementById("ventasIngresos").textContent = formatoDinero(resultado.resumen.ingresos);
        //actualiza el total de ingresos en la interfaz
        document.getElementById("ventasPagadas").textContent = resultado.resumen.pagadas;
        //actualiza el total de ventas pagadas en la interfaz
        document.getElementById("ventasPendientes").textContent = resultado.resumen.pendientes;
        //actualiza el total de ventas pendientes en la interfaz
        document.getElementById("estadoPagosCantidad").textContent =
            `${resultado.resumen.total} ventas registradas`;
            //actualiza el total de ventas registradas en la interfaz
        document.getElementById("estadoPagosPagadas").textContent = resultado.resumen.pagadas;
        document.getElementById("estadoPagosPendientes").textContent = resultado.resumen.pendientes;
        const porcentaje = resultado.resumen.total
            ? Math.round((resultado.resumen.pagadas / resultado.resumen.total) * 100) 
            //math.round redondea el porcentaje de ventas pagadas al numero entero mas cercano
            //(resultado.resumen.pagadas / resultado.resumen.total) * 100 la regla de tres para calcular el porcentaje de ventas pagadas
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
    //actualiza el precio y total en el modal de edición
    const precio = Number(seleccion?.dataset.precio || 0);
    //obtiene el precio del producto seleccionado
    const cantidad = Number(editarCantidadVenta.value || 0);
    //obtiene la cantidad ingresada
    editarPrecioVenta.value = formatoDinero(precio);
    //actualiza el campo de precio con el formato de dinero
    editarTotalVenta.textContent = `Total: ${formatoDinero(precio * cantidad)}`;
    //actualiza el total en el modal de edición
}

function prepararModalEditarVenta(venta) {
    if (!Array.isArray(venta.detalles) || venta.detalles.length !== 1 ||
    // si la venta tiene mas de un detalle o no tiene detalles, no se puede 
    // editar desde este formulario
        !venta.detalles[0].id_producto || venta.detalles[0].id_servicio) {
            // si el detalle tiene un id de servicio, no se puede editar desde este formulario
        throw new Error("Esta venta contiene varios conceptos o servicios y no se puede editar desde este formulario.");
    }

    const detalle = venta.detalles[0]; //obtiene el primer detalle de la venta
    editarIdVenta.value = venta.id_venta; //asigna el id de la venta al campo oculto del formulario de edición
    document.getElementById("editarNumeroVenta").textContent = venta.numero_venta; 
    //actualiza el numero de venta en el modal de edición

    editarClienteVenta.replaceChildren(new Option("Seleccionar cliente", ""));
    //limpia el select de clientes y agrega la opcion por defecto
    clientesDisponibles.forEach(cliente => {
        editarClienteVenta.add(new Option(cliente.Nombre, cliente.IdCliente));
        //agrega las opciones de clientes disponibles al select de clientes en el modal de edición
    });
    editarClienteVenta.value = String(venta.id_cliente);
    //selecciona el cliente actual de la venta en el select de clientes en el modal de edición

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
    //actualiza el campo de precio con el precio del producto seleccionado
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
        // limpia el formulario y el campo de precio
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

tablaVentas.addEventListener("click", async event => {//escucha cuando se hace click en la tabla de ventas
    const boton = event.target.closest(".boton-ver, .boton-editar, .boton-eliminar");
    //busca el boton mas cercano al click que tenga la clase de ver, editar o eliminar
    if (!boton) return;//si no se hizo click en un boton, no hace nada

    const idVenta = boton.dataset.venta;//obtiene el id de la venta del boton
    const fila = boton.closest("tr");//obtiene la fila de la tabla donde se hizo click

    if (boton.classList.contains("boton-ver")) {//si se hizo click en el boton de ver, obtiene los datos de la venta y los muestra en el modal
        fetch(`../Modelos/obtenerDatosVentas.php?id=${encodeURIComponent(idVenta)}`)//obtiene los datos de la venta del servidor
            .then(respuesta => respuesta.json())//convierte la respuesta a json
            .then(resultado => {//si la respuesta no es exitosa, lanza un error
                if (!resultado.success) throw new Error(resultado.mensaje);//
                const venta = resultado.venta;//obtiene la venta del resultado
                document.getElementById("detalleNumeroVenta").textContent = venta.numero_venta;
                document.getElementById("detalleContenidoVenta").innerHTML = `
                    <p><strong>Cliente:</strong> ${escaparHTML(venta.cliente)}</p>
                    <p><strong>Fecha:</strong> ${escaparHTML(fechaCorta(venta.fecha_venta))}</p>
                    <p><strong>Total:</strong> ${formatoDinero(venta.total)}</p>
                    <p><strong>Método de pago:</strong> ${escaparHTML(venta.metodo_pago)}</p>
                    <p><strong>Estado:</strong> ${escaparHTML(venta.estado)}</p>
                `;
                modalDetalleVenta.style.display = "flex";//muestra el modal de detalle de venta
            })
            .catch(error => alert(error.message));//si hay un error, lo muestra en un alert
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
precioVenta.readOnly = true;//el campo de precio es de solo lectura, no se puede editar manualmente
cargarDatosVentas();

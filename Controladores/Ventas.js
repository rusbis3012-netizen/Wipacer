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
const buscadorVentas = document.getElementById("buscarventa");
const filtroEstado = document.getElementById("filtroEstado");

function formatoDinero(valor) {
    return Number(valor || 0).toLocaleString("es-CO", {
        style: "currency",
        currency: "COP",
        maximumFractionDigits: 0
    });
}

function escaparHTML(valor) {
    const elemento = document.createElement("span");
    elemento.textContent = valor ?? "";
    return elemento.innerHTML;
}

function fechaCorta(fecha) {
    if (!fecha) return "";
    return new Date(fecha).toLocaleDateString("es-CO");
}

function claseEstado(estado) {
    if (estado === "Pendiente") return "pendiente";
    if (estado === "Anulada") return "cancelada";
    return "pagada";
}

function mostrarVentas(ventas) {
    tablaVentas.innerHTML = "";

    if (!ventas.length) {
        tablaVentas.innerHTML = '<tr><td colspan="6" class="text-center text-secondary py-4">Aún no hay ventas registradas.</td></tr>';
        return;
    }

    ventas.forEach((venta) => {
        const fila = document.createElement("tr");
        fila.dataset.estado = venta.estado;
        fila.innerHTML = `
            <td>${escaparHTML(venta.numero_venta)}</td>
            <td>${escaparHTML(venta.cliente || "Cliente eliminado")}</td>
            <td>${escaparHTML(fechaCorta(venta.fecha_venta))}</td>
            <td>${formatoDinero(venta.total)}</td>
            <td><span class="estado ${claseEstado(venta.estado)}">${venta.estado}</span></td>
            <td><button type="button" class="btn btn-sm btn-outline-primary boton-ver" data-venta="${venta.id_venta}">Ver</button></td>
        `;
        tablaVentas.appendChild(fila);
    });
}

function filtrarVentas() {
    const texto = buscadorVentas.value.toLowerCase().trim();
    const estado = filtroEstado.value;

    tablaVentas.querySelectorAll("tr").forEach((fila) => {
        if (!fila.dataset.estado) return;
        const coincideTexto = fila.textContent.toLowerCase().includes(texto);
        const coincideEstado = !estado ||
            (estado === "Pagada" && fila.dataset.estado === "Completada") ||
            fila.dataset.estado === estado;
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

        clienteVenta.innerHTML = '<option value="">Seleccionar cliente</option>';
        resultado.clientes.forEach((cliente) => {
            const opcion = document.createElement("option");
            opcion.value = cliente.IdCliente;
            opcion.textContent = cliente.Nombre;
            clienteVenta.appendChild(opcion);
        });

        productoVenta.innerHTML = '<option value="">Seleccionar producto</option>';
        resultado.productos.forEach((producto) => {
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

productoVenta.addEventListener("change", () => {
    const seleccionada = productoVenta.options[productoVenta.selectedIndex];
    precioVenta.value = seleccionada?.dataset.precio || "";
});

formularioVenta.addEventListener("submit", async (event) => {
    event.preventDefault();

    const botonGuardar = formularioVenta.querySelector('button[type="submit"]');
    botonGuardar.disabled = true;

    try {
        const respuesta = await fetch("../Modelos/guardarVentas.php", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
                cliente: clienteVenta.value,
                producto: productoVenta.value,
                cantidad: cantidadVenta.value,
                metodoPago: metodoVenta.value
            })
        });
        const resultado = await respuesta.json();

        if (!respuesta.ok || !resultado.success) {
            throw new Error(resultado.mensaje || "No se pudo registrar la venta");
        }

        formularioVenta.reset();
        precioVenta.value = "";
        modal.style.display = "none";
        await cargarDatosVentas();
        alert(`Venta registrada: ${resultado.numeroVenta}`);
    } catch (error) {
        alert(error.message);
    } finally {
        botonGuardar.disabled = false;
    }
});

botonAbrir.addEventListener("click", () => {
    modal.style.display = "flex";
});
botonCerrar.addEventListener("click", () => modal.style.display = "none");
botonCancelar.addEventListener("click", () => modal.style.display = "none");
modal.addEventListener("click", (event) => {
    if (event.target === modal) modal.style.display = "none";
});

buscadorVentas.addEventListener("input", filtrarVentas);
filtroEstado.addEventListener("change", filtrarVentas);

tablaVentas.addEventListener("click", (event) => {
    const boton = event.target.closest(".boton-ver");
    if (!boton) return;
    const fila = boton.closest("tr");
    alert(`Venta ${fila.children[0].textContent}\nCliente: ${fila.children[1].textContent}\nTotal: ${fila.children[3].textContent}`);
});

precioVenta.readOnly = true;
cargarDatosVentas();

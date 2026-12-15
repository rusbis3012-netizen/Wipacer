document.addEventListener("DOMContentLoaded", () => {
    const API_URL = "../Modelos/GestionarInventario.php";
    const inventarioTabla = document.getElementById("inventoryTableBody");
    const formularioProducto = document.getElementById("createProductForm");
    const formularioAjuste = document.getElementById("adjustStockForm");
    const modalProducto = document.getElementById("createProductModal");
    const modalAjuste = document.getElementById("adjustModal");
    const selectorBodega = document.getElementById("createProductWarehouse");
    const avisoBodega = document.getElementById("warehouseNotice");
    const selectorProductoAjuste = document.getElementById("modalItemSelect");
    const mensajeErrorProducto = document.getElementById("createProductError");
    let productos = [];
    let bodegas = [];
    let filtroActual = "todos";
    let productoEnEdicion = null;

    function dinero(valor) {
        return Number(valor || 0).toLocaleString("es-CO", {
            style: "currency",
            currency: "COP",
            maximumFractionDigits: 2
        });
    }

    function celda(texto, clases) {
        const elemento = document.createElement("td");
        elemento.className = clases;
        elemento.textContent = texto;
        return elemento;
    }

    function actualizarIndicadores() {
        const stockTotal = productos.reduce((total, producto) => total + Number(producto.stock_actual), 0);
        const valorTotal = productos.reduce(
            (total, producto) => total + Number(producto.stock_actual) * Number(producto.precio_compra),
            0
        );
        const stockBajo = productos.filter(
            producto => Number(producto.stock_actual) <= Number(producto.stock_minimo)
        ).length;

        document.getElementById("kpiTotalStock").textContent = stockTotal.toLocaleString("es-CO");
        document.getElementById("kpiTotalValue").textContent = dinero(valorTotal);
        document.getElementById("kpiLowStock").textContent = stockBajo;
        document.getElementById("kpiProductCount").textContent = productos.length;
        document.getElementById("filterBtnTodos").textContent = `Todos (${productos.length})`;
        document.getElementById("filterBtnCritico").textContent = `Stock Bajo (${stockBajo})`;
        document.getElementById("filterBtnOptimo").textContent = `Óptimo (${productos.length - stockBajo})`;
    }

    function renderizarProductos() {
        const consulta = document.getElementById("searchInput").value.trim().toLowerCase();
        const filtrados = productos.filter(producto => {
            const stockBajo = Number(producto.stock_actual) <= Number(producto.stock_minimo);
            const coincideTexto = `${producto.codigo_sku} ${producto.nombre_producto}`
                .toLowerCase()
                .includes(consulta);
            const coincideFiltro = filtroActual === "todos" ||
                (filtroActual === "critico" && stockBajo) ||
                (filtroActual === "optimo" && !stockBajo);
            return coincideTexto && coincideFiltro;
        });

        inventarioTabla.replaceChildren();
        if (!filtrados.length) {
            const fila = document.createElement("tr");
            const vacio = celda(
                productos.length ? "No hay productos que coincidan con la búsqueda." : "Aún no hay productos registrados.",
                "px-5 py-8 text-center text-slate-400"
            );
            vacio.colSpan = 8;
            fila.appendChild(vacio);
            inventarioTabla.appendChild(fila);
            return;
        }

        filtrados.forEach(producto => {
            const stock = Number(producto.stock_actual);
            const stockMinimo = Number(producto.stock_minimo);
            const costo = Number(producto.precio_compra);
            const stockBajo = stock <= stockMinimo;
            const fila = document.createElement("tr");

            fila.appendChild(celda(producto.codigo_sku, "px-5 py-4 font-mono font-bold text-[#6F9FCB]"));

            const nombre = document.createElement("td");
            nombre.className = "px-5 py-4";
            const nombreProducto = document.createElement("span");
            nombreProducto.className = "font-bold text-[#243B53] block";
            nombreProducto.textContent = producto.nombre_producto;
            const categoria = document.createElement("span");
            categoria.className = "text-[10px] text-slate-400";
            categoria.textContent = producto.categoria || "Sin categoría";
            nombre.append(nombreProducto, categoria);
            fila.appendChild(nombre);

            fila.appendChild(celda(producto.nombre_bodega, "px-5 py-4 text-slate-600 font-medium"));

            const existencias = document.createElement("td");
            existencias.className = "px-5 py-4";
            const barraContenedor = document.createElement("div");
            barraContenedor.className = "w-36";
            const detalleStock = document.createElement("div");
            detalleStock.className = "flex justify-between text-[11px] mb-1";
            const cantidad = document.createElement("span");
            cantidad.className = "font-bold";
            cantidad.textContent = `${stock} uds`;
            const minimo = document.createElement("span");
            minimo.className = "text-slate-400";
            minimo.textContent = `mín. ${stockMinimo}`;
            detalleStock.append(cantidad, minimo);
            const pista = document.createElement("div");
            pista.className = "w-full bg-slate-100 rounded-full h-1.5 overflow-hidden";
            const barra = document.createElement("div");
            barra.className = `h-1.5 rounded-full ${stockBajo ? "bg-[#E8847C]" : "bg-[#A9C7BB]"}`;
            barra.style.width = `${Math.min(100, stockMinimo > 0 ? Math.round((stock / (stockMinimo * 2)) * 100) : (stock > 0 ? 100 : 0))}%`;
            pista.appendChild(barra);
            barraContenedor.append(detalleStock, pista);
            existencias.appendChild(barraContenedor);
            fila.appendChild(existencias);

            fila.appendChild(celda(dinero(costo), "px-5 py-4 font-semibold text-slate-600"));
            fila.appendChild(celda(dinero(stock * costo), "px-5 py-4 font-black text-[#243B53]"));

            const estado = document.createElement("td");
            const etiqueta = document.createElement("span");
            const descontinuado = producto.estado === "Descontinuado";
            etiqueta.className = `px-2.5 py-1 rounded-full text-[10px] font-extrabold border ${
                stockBajo || descontinuado
                    ? "bg-[#E8847C]/15 text-[#E8847C] border-[#E8847C]/30"
                    : "bg-[#A9C7BB]/20 text-[#243B53] border-[#A9C7BB]/40"
            }`;
            etiqueta.textContent = descontinuado ? "Descontinuado" : (stockBajo ? "Stock bajo" : "Disponible");
            estado.className = "px-5 py-4";
            estado.appendChild(etiqueta);
            fila.appendChild(estado);

            const accion = document.createElement("td");
            accion.className = "px-5 py-4 text-right";
            const contenedorAcciones = document.createElement("div");
            contenedorAcciones.className = "flex justify-end gap-1";

            const crearAccion = (icono, titulo, clase, accionNombre) => {
                const boton = document.createElement("button");
                boton.type = "button";
                boton.className = clase;
                boton.dataset.accion = accionNombre;
                boton.dataset.producto = producto.id_producto;
                boton.title = titulo;
                boton.setAttribute("aria-label", `${titulo}: ${producto.nombre_producto}`);
                boton.innerHTML = `<i class="bi ${icono}" aria-hidden="true"></i>`;
                return boton;
            };

            contenedorAcciones.appendChild(crearAccion(
                "bi-eye",
                "Ver producto",
                "p-2 rounded-lg text-slate-400 hover:text-[#243B53] hover:bg-slate-100",
                "ver"
            ));
            contenedorAcciones.appendChild(crearAccion(
                "bi-pencil-square",
                "Editar producto",
                "p-2 rounded-lg text-slate-400 hover:text-amber-600 hover:bg-amber-50",
                "editar"
            ));
            contenedorAcciones.appendChild(crearAccion(
                "bi-trash",
                "Eliminar producto",
                "p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50",
                "eliminar"
            ));

            const botonAjustar = document.createElement("button");
            botonAjustar.type = "button";
            botonAjustar.dataset.producto = producto.id_producto;
            botonAjustar.className = "p-2 rounded-lg text-slate-400 hover:text-[#6F9FCB] hover:bg-[#6F9FCB]/10 transition-colors";
            botonAjustar.title = "Ajustar stock";
            botonAjustar.setAttribute("aria-label", `Ajustar stock de ${producto.nombre_producto}`);
            botonAjustar.innerHTML = '<i class="bi bi-arrow-left-right" aria-hidden="true"></i>';
            contenedorAcciones.appendChild(botonAjustar);
            accion.appendChild(contenedorAcciones);
            fila.appendChild(accion);

            inventarioTabla.appendChild(fila);
        });
    }

    function poblarSelectores() {
        selectorBodega.replaceChildren();
        if (!bodegas.length) {
            selectorBodega.add(new Option("Bodega Principal (se creará al guardar)", "0"));
            avisoBodega.textContent = "No hay bodegas activas. Al guardar el primer producto se creará la Bodega Principal.";
            avisoBodega.classList.remove("hidden");
        } else {
            selectorBodega.add(new Option("Seleccionar bodega", ""));
            bodegas.forEach(bodega => {
                selectorBodega.add(new Option(bodega.nombre_bodega, bodega.id_bodega));
            });
            avisoBodega.textContent = "";
            avisoBodega.classList.add("hidden");
        }
        formularioProducto.querySelector('button[type="submit"]').disabled = false;

        selectorProductoAjuste.replaceChildren();
        if (!productos.length) {
            selectorProductoAjuste.add(new Option("No hay productos registrados", ""));
            return;
        }
        productos.forEach(producto => {
            selectorProductoAjuste.add(new Option(
                `${producto.codigo_sku} - ${producto.nombre_producto} (${producto.stock_actual} uds)`,
                producto.id_producto
            ));
        });
    }

    async function solicitar(url, opciones) {
        const respuesta = await fetch(url, opciones);
        let resultado;
        try {
            resultado = await respuesta.json();
        } catch (error) {
            throw new Error("El servidor devolvió una respuesta inválida");
        }
        if (!respuesta.ok || !resultado.success) {
            throw new Error(resultado.mensaje || "No se pudo completar la operación");
        }
        return resultado;
    }

    async function cargarInventario() {
        try {
            const resultado = await solicitar(`${API_URL}?accion=listar`);
            productos = resultado.productos;
            bodegas = resultado.bodegas;
            actualizarIndicadores();
            poblarSelectores();
            renderizarProductos();
        } catch (error) {
            inventarioTabla.replaceChildren();
            const fila = document.createElement("tr");
            const mensaje = celda(error.message, "px-5 py-8 text-center text-rose-600");
            mensaje.colSpan = 8;
            fila.appendChild(mensaje);
            inventarioTabla.appendChild(fila);
        }
    }

    function abrirModal(modal) {
        modal.classList.remove("hidden");
    }

    function cerrarModal(modal) {
        modal.classList.add("hidden");
    }

    document.getElementById("abrirModalProducto").addEventListener("click", () => {
        mensajeErrorProducto.textContent = "";
        mensajeErrorProducto.classList.add("hidden");
        productoEnEdicion = null;
        formularioProducto.reset();
        document.getElementById("createProductTitle").textContent = "Agregar producto";
        abrirModal(modalProducto);
    });
    document.getElementById("cerrarModalProducto").addEventListener("click", () => cerrarModal(modalProducto));
    document.getElementById("cancelarModalProducto").addEventListener("click", () => cerrarModal(modalProducto));
    document.getElementById("abrirModalAjuste").addEventListener("click", () => {
        if (!productos.length) {
            alert("Agrega un producto antes de ajustar existencias.");
            return;
        }
        formularioAjuste.reset();
        abrirModal(modalAjuste);
    });
    document.getElementById("cerrarModalAjuste").addEventListener("click", () => cerrarModal(modalAjuste));
    document.getElementById("cancelarModalAjuste").addEventListener("click", () => cerrarModal(modalAjuste));

    [modalProducto, modalAjuste].forEach(modal => {
        modal.addEventListener("click", evento => {
            if (evento.target === modal) cerrarModal(modal);
        });
    });

    document.querySelectorAll(".status-btn").forEach(boton => {
        boton.addEventListener("click", () => {
            filtroActual = boton.id === "filterBtnCritico"
                ? "critico"
                : (boton.id === "filterBtnOptimo" ? "optimo" : "todos");
            document.querySelectorAll(".status-btn").forEach(item => {
                item.className = "status-btn px-3.5 py-1.5 rounded-lg text-xs font-semibold text-[#243B53] hover:bg-slate-100 transition-all";
            });
            boton.className = "status-btn px-3.5 py-1.5 rounded-lg text-xs font-bold bg-[#6F9FCB] text-white shadow-sm transition-all";
            renderizarProductos();
        });
    });

    document.getElementById("searchInput").addEventListener("input", renderizarProductos);
    inventarioTabla.addEventListener("click", evento => {
        const boton = evento.target.closest("button[data-accion], button[data-producto]");
        if (!boton) return;
        if (boton.dataset.accion) {
            const producto = productos.find(item => String(item.id_producto) === String(boton.dataset.producto));
            if (!producto) return;

            if (boton.dataset.accion === "ver") {
                alert(
                    `Producto: ${producto.nombre_producto}\n` +
                    `Código: ${producto.codigo_sku}\n` +
                    `Bodega: ${producto.nombre_bodega}\n` +
                    `Stock: ${producto.stock_actual}\n` +
                    `Precio venta: ${dinero(producto.precio_venta)}`
                );
                return;
            }

            if (boton.dataset.accion === "editar") {
                productoEnEdicion = String(producto.id_producto);
                document.getElementById("createProductTitle").textContent = "Editar producto";
                formularioProducto.elements.codigo_sku.value = producto.codigo_sku || "";
                formularioProducto.elements.nombre_producto.value = producto.nombre_producto || "";
                formularioProducto.elements.categoria.value = producto.categoria || "";
                formularioProducto.elements.id_bodega.value = producto.id_bodega || "";
                formularioProducto.elements.precio_compra.value = producto.precio_compra || 0;
                formularioProducto.elements.precio_venta.value = producto.precio_venta || 0;
                formularioProducto.elements.stock_actual.value = producto.stock_actual || 0;
                formularioProducto.elements.stock_minimo.value = producto.stock_minimo || 0;
                formularioProducto.elements.descripcion.value = producto.descripcion || "";
                abrirModal(modalProducto);
                return;
            }

            if (boton.dataset.accion === "eliminar") {
                if (!window.confirm(`¿Eliminar el producto ${producto.nombre_producto}?`)) return;
                solicitar(API_URL, {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify({ accion: "eliminar", id_producto: producto.id_producto })
                })
                    .then(async resultado => {
                        await cargarInventario();
                        showToast(resultado.mensaje);
                    })
                    .catch(error => alert(error.message));
                return;
            }
        }

        selectorProductoAjuste.value = boton.dataset.producto;
        formularioAjuste.reset();
        selectorProductoAjuste.value = boton.dataset.producto;
        abrirModal(modalAjuste);
    });

    formularioProducto.addEventListener("submit", async evento => {
        evento.preventDefault();
        mensajeErrorProducto.textContent = "";
        mensajeErrorProducto.classList.add("hidden");
        const botonGuardar = formularioProducto.querySelector('button[type="submit"]');
        botonGuardar.disabled = true;
        const datos = Object.fromEntries(new FormData(formularioProducto).entries());

        try {
            const resultado = await solicitar(API_URL, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    ...datos,
                    accion: productoEnEdicion ? "editar" : "crear",
                    id_producto: productoEnEdicion
                })
            });
            formularioProducto.reset();
            productoEnEdicion = null;
            cerrarModal(modalProducto);
            await cargarInventario();
            showToast(resultado.mensaje);
        } catch (error) {
            mensajeErrorProducto.textContent = error.message;
            mensajeErrorProducto.classList.remove("hidden");
        } finally {
            botonGuardar.disabled = false;
        }
    });

    formularioAjuste.addEventListener("submit", async evento => {
        evento.preventDefault();
        const botonGuardar = formularioAjuste.querySelector('button[type="submit"]');
        botonGuardar.disabled = true;
        try {
            const resultado = await solicitar(API_URL, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({
                    accion: "ajustar_stock",
                    id_producto: selectorProductoAjuste.value,
                    tipo: document.getElementById("modalType").value,
                    cantidad: document.getElementById("modalQty").value
                })
            });
            cerrarModal(modalAjuste);
            await cargarInventario();
            showToast(resultado.mensaje);
        } catch (error) {
            alert(error.message);
        } finally {
            botonGuardar.disabled = false;
        }
    });

    function showToast(mensaje) {
        const toast = document.getElementById("toast");
        document.getElementById("toastMsg").textContent = mensaje;
        toast.classList.remove("translate-y-20", "opacity-0");
        setTimeout(() => toast.classList.add("translate-y-20", "opacity-0"), 2500);
    }

    cargarInventario();
});
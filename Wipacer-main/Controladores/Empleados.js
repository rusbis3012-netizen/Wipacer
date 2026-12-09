const listaEmpleados = document.getElementById("listaEmpleados");
const formularioEmpleado = document.getElementById("formEmpleado");
const mensajeEmpleado = document.getElementById("mensajeEmpleado");
const buscarEmpleado = document.getElementById("buscarEmpleado");
const filtroEstado = document.getElementById("filtroEstado");

let empleados = [];
let empleadoEnEdicion = null;

//Sirve para mostrar los salarios con formato de pesos colombianos
const formatoMoneda = new Intl.NumberFormat("es-CO", {//Intl.NumerFormat es una herramienta que permite dar formato a números
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0
});

//funcion encargada de comunicar JavaScript con el archivo gestionarEmpleado.php
async function solicitarApi(metodo, datos) {//DATOS recibe la informacion que se enviara al servidor, cuando sea necesario.
    const opciones = {
        method: metodo,//indica que operacion HTTP se realizara
        headers:{"Content-Type": "application/json"}
        //headers contiene informacion sobre el tipo de contenido que se está enviando.
        //Cntent-type: application/json: india que los datos se manejarán en formato JSON.
    };

    if (datos){
        opciones.body = JSON.stringify(datos);
        //opciones.body= establece el contenido que se enviará al servidor.
        //JSON.stringify(datos): convierte el objeto de JavaScript en un texto 
        //JSON para que PHP pueda recibirlo.
    }

    const respuesta = await fetch("../Modelos/gestionarEmpleados.php", opciones);
    //fetch(): permite realizar solicitudes HTTP a un servidor.
    //'../modelos/getionarEmpleados.php' es la ruta del archivo PHP que recibira la solicitud.
    //opciones:contiene el metodo HTTP y los datos que se enviaran.
    //await: espera a que el servidor responda antes de continuar.
    //respuesta: almacena la resúesta HTTP que devuelve el servidor.
    const resultado = await respuesta.json();
    //convierte la respuesta recibida del servidor en un objeto JavaScript.
    

    //Aquí se compuebra si ocurrio algún error.
    if(!respuesta.ok || !resultado.success){
        throw new Error(resultado.mensaje || "Error en la solicitud");
    }
    //respuesta.ok:comprueba si la respuesta HTTP fue exitosa.
    //resultado.success: comprueba si PHP indica que la operacion fue exitosa.
    //throw new Error: genera un error y detiene la ejecucion normal de la funcion
    return resultado;
    //devuelve el resultado para que otras funciones 
    //puedan utilizar la informacion recibida
}

async function cargarEmpleados(){
    try{
        const resultado = await solicitarApi("GET");//solicita al servidor que consulte los empleados.
        empleados = Array.isArray(resultado.empleados) ? resultado.empleados : [];//comprueba si resultado.empleados es un arreglo.
        actualizarMetricas();//calcula los totales de empleados y salarios.
        renderizarEmpleados();//muestra los empleados en la tabla HTML
    }catch(error){
        console.error(error);//muestra l error en la consola del navegador
        listaEmpleados.innerHTML = '<tr><td colspan="7" class="text-center py-4 text-danger">No se pudieron cargar los empleados.</td></tr>';
        //innerHTML:permite insertar contenido HTML dentro de un elemento.
    }

}

function actualizarMetricas() {
    const activos = empleados.filter(empleado => empleado.Estado === "Activo").length;
    //Cuenta cuántos empleados tiene el estado Activo
    const inactivos = empleados.length - activos;
    //Calcula la cantidad de empleados inactivos.
    //-activos:resta los empleados activos.

    //Suma los salarios de todos los empleados.
    const totalSalarios = empleados.reduce((total, empleado) => {
        return total + (Number(empleado.Salario) || 0);
    }, 0);

    const metricas = {
        empleadosTotales: empleados.length,//cuantos mpleados hay en el arreglo
        empleadosActivos: activos,
        empleadosInactivos: inactivos,
        salariosRegistrados: formatoMoneda.format(totalSalarios)
    };

    Object.entries(metricas).forEach(([id, valor]) => {//Recorre todas las propiedades del objeto metricas.
        //Object.entries():Convierte las propiedades del objeto en pares de clave y valor
        //.forEach():Recorre cada uno de esos pares y ejecuta la función para cada uno.
        //[id valor]:Permite superar cada par en dos variable

        //Ej:["empleadosTotales", 10] => id="empleadosTotales", valor=10


        const elemento = document.getElementById(id);
        if (elemento) elemento.textContent = valor;
    });

    //Esta funcion actualiza los indicadores que tiene en la parte del modulo de empleados.
}

function crearBotonAccion(icono, clase, titulo, idEmpleado) {
    //icono: clase de icono de Bootstrap
    //clase: las clases CSS que tendra el boton
    //titulo: el texto que identifica la accion del boton
    //idEmpleado: el identificador del empleado al que pertenece el boton.
    const boton = document.createElement("button");
    boton.type = "button";
    boton.className = `btn btn-sm ${clase} me-1`;
    boton.title = titulo;
    boton.setAttribute("aria-label", titulo);
    boton.dataset.idEmpleado = idEmpleado;

    const iconoElemento = document.createElement("i");
    iconoElemento.className = icono;
    iconoElemento.setAttribute("aria-hidden", "true");
    boton.appendChild(iconoElemento);
    return boton;
}

function renderizarEmpleados() {
    listaEmpleados.replaceChildren();

    const textoBusqueda = buscarEmpleado?.value.trim().toLowerCase() || "";
    const estadoSeleccionado = filtroEstado?.value || "";
    const empleadosFiltrados = empleados.filter(empleado => {
        const coincideDocumento = String(empleado.Documento || "").toLowerCase().includes(textoBusqueda);
        const coincideEstado = !estadoSeleccionado || empleado.Estado === estadoSeleccionado;
        return coincideDocumento && coincideEstado;
    });

    if (empleadosFiltrados.length === 0) {
        const fila = document.createElement("tr");
        const celda = document.createElement("td");
        celda.colSpan = 7;
        celda.className = "text-center py-4 text-muted";
        celda.textContent = empleados.length === 0
            ? "No hay empleados para mostrar."
            : "No se encontraron empleados con esos filtros.";
        fila.appendChild(celda);
        listaEmpleados.appendChild(fila);
        return;
    }

    empleadosFiltrados.forEach((empleado, indice) => {
        const fila = document.createElement("tr");

        const numero = document.createElement("td");
        numero.textContent = indice + 1;

        const documento = document.createElement("td");
        documento.textContent = empleado.Documento || "";

        const nombre = document.createElement("td");
        nombre.textContent = `${empleado.Nombres || ""} ${empleado.Apellidos || ""}`.trim();

        const fecha = document.createElement("td");
        fecha.textContent = empleado.FechaIngreso || "";

        const salario = document.createElement("td");
        salario.textContent = formatoMoneda.format(Number(empleado.Salario) || 0);

        const estado = document.createElement("td");
        const estadoTexto = empleado.Estado === "Activo" ? "Activo" : "Inactivo";
        const insignia = document.createElement("span");
        insignia.className = estadoTexto === "Activo"
            ? "badge bg-success-subtle text-success"
            : "badge bg-secondary-subtle text-secondary";
        insignia.textContent = estadoTexto;
        estado.appendChild(insignia);

        const acciones = document.createElement("td");
        acciones.appendChild(crearBotonAccion(
            "bi bi-pencil-square",
            "btn-outline-primary",
            "Editar empleado",
            empleado.IdEmpleado
        ));
        acciones.appendChild(crearBotonAccion(
            "bi bi-trash",
            "btn-outline-danger",
            "Eliminar empleado",
            empleado.IdEmpleado
        ));

        fila.append(numero, documento, nombre, fecha, salario, estado, acciones);
        listaEmpleados.appendChild(fila);
    });
}

formularioEmpleado.addEventListener("submit", async event => {
    event.preventDefault();
    mensajeEmpleado.textContent = "";

    const botonGuardar = document.querySelector('button[form="formEmpleado"][type="submit"]');
    botonGuardar.disabled = true;
    try {
        const datos = Object.fromEntries(new FormData(formularioEmpleado).entries());
        datos.Salario = Number(datos.Salario);

        let resultado;
        if (empleadoEnEdicion) {
            resultado = await solicitarApi("PUT", {
                ...datos,
                IdEmpleado: empleadoEnEdicion
            });
        } else {
            resultado = await solicitarApi("POST", datos);
        }

        mensajeEmpleado.textContent = resultado.mensaje;
        await cargarEmpleados();
        formularioEmpleado.reset();
        bootstrap.Modal.getOrCreateInstance(document.getElementById("modalEmpleado")).hide();
        empleadoEnEdicion = null;
    } catch (error) {
        console.error(error);
        mensajeEmpleado.textContent = error.message || "No se pudo guardar el empleado.";
    } finally {
        botonGuardar.disabled = false;
    }
});

listaEmpleados.addEventListener("click", async event => {
    const boton = event.target.closest("button[data-id-empleado]");
    if (!boton) return;

    const idEmpleado = boton.dataset.idEmpleado;
    const empleado = empleados.find(item => String(item.IdEmpleado) === String(idEmpleado));
    if (!empleado) return;


    if (boton.title === "Editar empleado") {
        empleadoEnEdicion = idEmpleado;
        document.getElementById("modalEmpleadoTitulo").textContent = "Editar empleado";
        document.getElementById("Documento").value = empleado.Documento || "";
        document.getElementById("Nombres").value = empleado.Nombres || "";
        document.getElementById("Apellidos").value = empleado.Apellidos || "";
        document.getElementById("Telefono").value = empleado.Telefono || "";
        document.getElementById("Cargo").value = empleado.Cargo || "";
        document.getElementById("FechaIngreso").value = empleado.FechaIngreso || "";
        document.getElementById("Salario").value = empleado.Salario || 0;
        document.getElementById("Estado").value = empleado.Estado || "Activo";
        mensajeEmpleado.textContent = "";
        bootstrap.Modal.getOrCreateInstance(document.getElementById("modalEmpleado")).show();
        return;
    }

    if (boton.title === "Eliminar empleado") {
        if (!window.confirm(`¿Eliminar al empleado con documento ${empleado.Documento}?`)) return;

        try {
            const resultado = await solicitarApi("DELETE", { IdEmpleado: idEmpleado });
            await cargarEmpleados();
            window.alert(resultado.mensaje);
        } catch (error) {
            console.error(error);
            window.alert(error.message || "No se pudo eliminar el empleado.");
        }
    }
});

document.querySelector('[data-bs-target="#modalEmpleado"]')?.addEventListener("click", () => {
    empleadoEnEdicion = null;
    formularioEmpleado.reset();
    document.getElementById("modalEmpleadoTitulo").textContent = "Registrar empleado";
    mensajeEmpleado.textContent = "";
});

buscarEmpleado?.addEventListener("input", renderizarEmpleados);
filtroEstado?.addEventListener("change", renderizarEmpleados);

cargarEmpleados();
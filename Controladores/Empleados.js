const listaEmpleados = document.getElementById("listaEmpleados");
const formularioEmpleado = document.getElementById("formEmpleado");
const mensajeEmpleado = document.getElementById("mensajeEmpleado");



async function solicitarApi(metodo, datos) {
    const opciones = {
        method: metodo,
        headers:{"Content-Type": "application/json"}
    };

    if (datos){
        opciones.body = JSON.stringify(datos);
    }

    const respuesta = await fetch("../Modelos/gestionarEmpleados.php", opciones);
    const resultado = await respuesta.json();
    
    if(respuesta.status === 401){
        window.location.href ="Login.html";
        throw new Error("La sesión ha expirado.");
    }

    if(!respuesta.ok || !resultado.success){
        throw new Error(resultado.mensaje || "Error en la solicitud");
    }

    return resultado;
}

async function cargarEmpleados(){
    try{
        const resultado = await solicitarApi("GET");
        listaEmpleados.replaceChildren();

        if (resultado.empleados.length === 0) {
            const fila = document.createElement("tr");
            const celda = document.createElement("td");
            celda.colSpan = 6;
            celda.className = "text-center py-4 text-muted";
            celda.textContent = "No hay empleados para mostrar.";
            fila.appendChild(celda);
            listaEmpleados.appendChild(fila);
            return;
        }

        resultado.empleados.forEach((empleado, indice) => {
            const fila = document.createElement("tr");
            [indice + 1, empleado.Documento, empleado.FechaIngreso, empleado.Salario, empleado.Estado, ""]
                .forEach(valor => {
                    const celda = document.createElement("td");
                    celda.textContent = valor;
                    fila.appendChild(celda);
                });
            listaEmpleados.appendChild(fila);
        });
    }catch(error){
        console.error(error);
        listaEmpleados.innerHTML = '<tr><td colspan="6" class="text-center py-4 text-danger">No se pudieron cargar los empleados.</td></tr>';
    }
}

formularioEmpleado.addEventListener("submit", async event => {
    event.preventDefault();
    mensajeEmpleado.textContent = "";

    const botonGuardar = document.querySelector('button[form="formEmpleado"][type="submit"]');
    botonGuardar.disabled = true;

    try {
        const datos = Object.fromEntries(new FormData(formularioEmpleado).entries());
        const resultado = await solicitarApi("POST", datos);
        mensajeEmpleado.textContent = resultado.mensaje;
        await cargarEmpleados();
        formularioEmpleado.reset();
        bootstrap.Modal.getOrCreateInstance(document.getElementById("modalEmpleado")).hide();
    } catch (error) {
        console.error(error);
        mensajeEmpleado.textContent = error.message || "No se pudo guardar el empleado.";
    } finally {
        botonGuardar.disabled = false;
    }
});

cargarEmpleados();
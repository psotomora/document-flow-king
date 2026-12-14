using FlujoEfectivo.Api.Datos;

static void Exigir(bool condicion, string regla)
{
    if (!condicion) throw new Exception(regla);
    Console.WriteLine($"PASS: {regla}");
}

var datos = new Dictionary<string, string>
{
    [PlantillaEstadoCuenta.ClaveAsunto] = "Cuenta de {{cliente}} · {{compania}}",
    [PlantillaEstadoCuenta.ClaveCuerpo] = "Hola {{contacto}}:\nSaldo al {{fecha}}.",
};

var personalizado = PlantillaEstadoCuenta.Renderizar(
    datos, "Cliente <Uno>", "Ana & Asociados", "Compañía Uno", "14/12/2026", "Mensaje <adicional>");
Exigir(personalizado.Asunto == "Cuenta de Cliente <Uno> · Compañía Uno",
    "El asunto aplica cliente y compañía de la plantilla guardada");
Exigir(personalizado.CuerpoHtml.Contains("Hola Ana &amp; Asociados:<br/>Saldo al 14/12/2026."),
    "El cuerpo aplica variables y conserva los saltos de línea");
Exigir(personalizado.CuerpoHtml.Contains("Mensaje &lt;adicional&gt;"),
    "El mensaje adicional se agrega como texto seguro");

var sinContacto = PlantillaEstadoCuenta.Renderizar(
    new Dictionary<string, string>(), "Cliente <Uno>", null, "", "14/12/2026", null);
Exigir(sinContacto.Asunto == "Estado de cuenta · Cliente <Uno>",
    "Sin plantilla guardada se conserva el asunto predeterminado");
Exigir(sinContacto.CuerpoHtml.Contains("Estimado(a) Cliente &lt;Uno&gt;:"),
    "Sin contacto se saluda al cliente y se codifica el HTML");
Exigir(PlantillaEstadoCuenta.MaxCuerpo == 4000 && PlantillaEstadoCuenta.MaxAsunto == 200,
    "Los límites de la plantilla coinciden con el formulario");

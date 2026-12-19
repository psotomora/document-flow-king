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

var editado = PlantillaEstadoCuenta.Renderizar(datos, "Cliente", "Ana", "Uno", "19/12/2026",
    "No agregar", "Texto editado <seguro> para {{contacto}}");
Exigir(editado.CuerpoHtml == "<p>Texto editado &lt;seguro&gt; para Ana</p>",
    "El cuerpo editado sustituye la plantilla sin duplicarla y aplica variables seguras");
var largo = new string('a', 4000);
Exigir(PlantillaEstadoCuenta.ValidarMensaje(null, largo) is null,
    "El cuerpo personalizado acepta exactamente 4000 caracteres");
Exigir(PlantillaEstadoCuenta.Renderizar(datos, "Cliente", null, "", "", null, largo).CuerpoHtml == "<p>" + largo + "</p>",
    "Se conservan los 4000 caracteres completos al enviar");
Exigir(PlantillaEstadoCuenta.ValidarMensaje(null, largo + "a") is not null &&
    PlantillaEstadoCuenta.ValidarMensaje(largo + "a", null) is not null,
    "La validación usada por el endpoint rechaza exceso sin recortar");
Exigir(PlantillaEstadoCuenta.Renderizar(datos, "Cliente", null, "", "", null, "").CuerpoHtml == "<p></p>",
    "Borrar la sugerencia no restaura silenciosamente la plantilla");
Exigir(Correo.ValidarCopias("ana@example.com, contabilidad@example.com; jefe@example.com") is null,
    "Copia acepta varias direcciones por coma y punto y coma");
Exigir(Correo.ValidarCopias(null) is null && Correo.ValidarCopias("") is null,
    "Copia es opcional");
Exigir(Correo.ValidarCopias("ana@example.com, correo-invalido") is not null &&
    Correo.ValidarCopias("ana@example.com\r\nBcc:otro@example.com") is not null,
    "Se rechazan copias inválidas e inyección de encabezados");

// SMTP local aislado: comprueba el mensaje real sin enviar correo a servicios externos.
var servidor = new System.Net.Sockets.TcpListener(System.Net.IPAddress.Loopback, 0);
servidor.Start();
var puerto = ((System.Net.IPEndPoint)servidor.LocalEndpoint).Port;
var recibido = Task.Run(async () =>
{
    using var limite = new CancellationTokenSource(TimeSpan.FromSeconds(15));
    using var conexion = await servidor.AcceptTcpClientAsync(limite.Token);
    using var flujo = conexion.GetStream();
    using var lector = new StreamReader(flujo);
    using var escritor = new StreamWriter(flujo) { AutoFlush = true, NewLine = "\r\n" };
    await escritor.WriteLineAsync("220 localhost test");
    var texto = new System.Text.StringBuilder();
    var sobres = new List<string>();
    while (await lector.ReadLineAsync(limite.Token) is { } linea)
    {
        if (linea.StartsWith("DATA"))
        {
            await escritor.WriteLineAsync("354 send data");
            while (await lector.ReadLineAsync(limite.Token) is { } dato && dato != ".") texto.AppendLine(dato);
            await escritor.WriteLineAsync("250 accepted");
        }
        else if (linea.StartsWith("QUIT"))
        {
            await escritor.WriteLineAsync("221 bye");
            break;
        }
        else
        {
            if (linea.StartsWith("RCPT TO", StringComparison.OrdinalIgnoreCase)) sobres.Add(linea);
            await escritor.WriteLineAsync("250 OK");
        }
    }
    return (texto: texto.ToString(), sobres);
});
try
{
    var cfg = new ConfigCorreo { Servidor = "127.0.0.1", Puerto = puerto, Ssl = false,
        Remitente = "emisor@example.com", CopiaOculta = "oculta@example.com" };
    var envio = Correo.Enviar(cfg, "", "cliente@example.com", "Estado", editado.CuerpoHtml,
        ("estado.pdf", System.Text.Encoding.ASCII.GetBytes("%PDF-1.4 test")),
        copia: "ana@example.com, contabilidad@example.com");
    Exigir(envio.ok, "El envío SMTP local acepta el mensaje con copia y adjunto");
    var captura = await recibido;
    Exigir(captura.texto.Contains("Cc: ana@example.com, contabilidad@example.com"),
        "El correo real incluye ambas direcciones en CC visible");
    Exigir(captura.sobres.Count == 4 && captura.sobres.Any(s => s.Contains("oculta@example.com")) &&
        !captura.texto.Contains("Bcc:"), "Se conservan destinatario y copia oculta sin exponerla");
    Exigir(captura.texto.Contains("estado.pdf"), "El estado de cuenta conserva el PDF adjunto");
}
finally { servidor.Stop(); }

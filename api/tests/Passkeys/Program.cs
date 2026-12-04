using System.Security.Claims;
using FlujoEfectivo.Api.Datos;
using FlujoEfectivo.Api.Endpoints;

static void Exigir(bool condicion, string regla)
{
    if (!condicion) throw new Exception(regla);
    Console.WriteLine($"PASS: {regla}");
}

var https = PasskeyEndpoints.OrigenDe("https://apps.aplix.cr");
Exigir(https == new PasskeyEndpoints.OrigenSeguro("https://apps.aplix.cr", "apps.aplix.cr"),
    "HTTPS fija el dominio y origen que debe firmar el dispositivo");
Exigir(PasskeyEndpoints.OrigenDe("http://localhost:8080")?.RpId == "localhost",
    "localhost HTTP se permite solo para desarrollo");
foreach (var origen in new[] { null, "", "http://apps.aplix.cr", "https://apps.aplix.cr/cashflow", "https://usuario@apps.aplix.cr" })
    Exigir(PasskeyEndpoints.OrigenDe(origen) is null, $"Se rechaza el origen inseguro o ambiguo: {origen ?? "vacío"}");

static ClaimsPrincipal Usuario(string perfil) => new(new ClaimsIdentity([new Claim(ClaimTypes.Role, perfil)]));
Exigir(PasskeyEndpoints.PuedeConfigurar(Usuario("administrador")),
    "Administrador y Súper Administrador (perfil administrador) pueden habilitar Passkeys");
Exigir(!PasskeyEndpoints.PuedeConfigurar(Usuario("registro")) && !PasskeyEndpoints.PuedeConfigurar(Usuario("consulta")),
    "Registro y Consulta no pueden cambiar el parámetro de Passkeys");
Exigir(Saas.ClaveParametro(null, PasskeyEndpoints.Parametro) == "passkeysHabilitadas"
    && Saas.ClaveParametro(2, PasskeyEndpoints.Parametro) == "t2:passkeysHabilitadas",
    "Cada empresa conserva su propio interruptor y la principal mantiene su clave existente");

Exigir(PasskeyEndpoints.ContadorSql(uint.MaxValue) == 4294967295L && PasskeyEndpoints.ContadorSql(0).GetType() == typeof(long),
    "El contador de la llave se envía a SQL Server como BIGINT, nunca como entero sin signo");

Exigir(PasskeyEndpoints.IdentificadorPasskey("pedro@aplix.cr") == "pedro@aplix.cr · Cash Flow"
    && PasskeyEndpoints.IdentificadorPasskey("Pedro Soto") == "Pedro Soto · Cash Flow",
    "Las llaves nuevas identifican correo y nombre con el sufijo Cash Flow, sin modificar las existentes");

var recursos = MigracionesEsquema.Ordenar([
    "FlujoEfectivo.Api.Migraciones.32_segunda.sql",
    "FlujoEfectivo.Api.Migraciones.30_historica.sql",
    "FlujoEfectivo.Api.Migraciones.31_passkeys.sql",
    "FlujoEfectivo.Api.Migraciones.notas.txt",
]);
Exigir(recursos.SequenceEqual([
    "FlujoEfectivo.Api.Migraciones.31_passkeys.sql",
    "FlujoEfectivo.Api.Migraciones.32_segunda.sql",
]), "Las migraciones automáticas empiezan en 31, se ordenan y omiten instalaciones históricas");

var lotes = MigracionesEsquema.Lotes("PRIMERO\nGO\nSEGUNDO\ngo;\nTERCERO");
Exigir(lotes.SequenceEqual(["PRIMERO", "SEGUNDO", "TERCERO"]), "El ejecutor separa GO sin enviarlo a SQL Server");
var ensamblado = typeof(PasskeyEndpoints).Assembly;
Exigir(ensamblado.GetManifestResourceNames().Contains("FlujoEfectivo.Api.Migraciones.31_passkeys.sql"),
    "El script 31 viaja incrustado en la DLL y no requiere un archivo SQL aparte en producción");

using FlujoEfectivo.Api.Endpoints;
using FlujoEfectivo.Api.Modelos;
using G = FlujoEfectivo.Api.Endpoints.ProyeccionGastosEndpoints;

static void Exigir(bool condicion, string regla)
{
    if (!condicion) throw new Exception(regla);
    Console.WriteLine($"PASS: {regla}");
}

Exigir(G.Periodo("2027-03") == new DateTime(2027, 3, 1) && G.Periodo("2027-13") is null
    && G.Periodo("2027-3") is null && G.Periodo(null) is null,
    "El periodo solo acepta AAAA-MM y se guarda como primer día del mes");

var solo = G.PeriodosDeAjuste(new AjusteGasto("2027-03", 100m));
Exigir(solo.Periodos is { Count: 1 } && solo.Periodos[0] == new DateTime(2027, 3, 1),
    "Un ajuste sin mes final modifica solo el mes indicado");

var repetido = G.PeriodosDeAjuste(new AjusteGasto("2027-03", 100m, "2027-11"));
Exigir(repetido.Periodos is { Count: 9 } && repetido.Periodos[0] == new DateTime(2027, 3, 1)
    && repetido.Periodos[^1] == new DateTime(2027, 11, 1),
    "Un ajuste repetido cubre desde el mes indicado hasta el final, sin meses anteriores");

Exigir(G.PeriodosDeAjuste(new AjusteGasto("2027-03", 100m, "2027-02")).Periodos is null
    && G.PeriodosDeAjuste(new AjusteGasto("2027-03", 100m, "2040-01")).Periodos is null
    && G.PeriodosDeAjuste(new AjusteGasto("marzo", 100m)).Periodos is null,
    "Se rechazan rangos invertidos, excesivos o meses mal escritos");

Exigir(G.ValidarMonto(0m) is null && G.ValidarMonto(1309.92m) is null
    && G.ValidarMonto(-0.01m) is not null && G.ValidarMonto(G.MaxMonto + 1) is not null,
    "El monto admite cero y rechaza negativos o excesivos");

Exigir(G.ValidarRubro("SUSCRIPCIONES (AZURE)", "USD") is null && G.ValidarRubro("  ", "USD") is not null
    && G.ValidarRubro(new string('x', 151), "USD") is not null && G.ValidarRubro("ALQUILER", "EUR") is not null,
    "El rubro exige nombre de hasta 150 caracteres y moneda USD o CRC");

var recurso = typeof(RegistrosEndpoints).Assembly.GetManifestResourceNames()
    .Contains("FlujoEfectivo.Api.Migraciones.33_proyeccion_gastos.sql");
Exigir(recurso, "SQL 33 viaja incrustado en la DLL para aplicarse automáticamente al iniciar");

// Invoca el mismo guard que usan ajuste de montos, edición y eliminación.
var guard = typeof(G).GetMethod("Rubro", System.Reflection.BindingFlags.NonPublic | System.Reflection.BindingFlags.Static)!;
var ctx = new Microsoft.AspNetCore.Http.DefaultHttpContext
{
    User = new System.Security.Claims.ClaimsPrincipal(new System.Security.Claims.ClaimsIdentity([
        new System.Security.Claims.Claim(System.Security.Claims.ClaimTypes.NameIdentifier, "3")], "Prueba")),
};
using var cn = new ConexionTransaccional();
using var tx = cn.BeginTransaction();
var propio = guard.Invoke(null, [cn, ctx, 15, tx]);
Exigir(propio is not null && cn.Comandos == 5,
    "El guard de rubros transmite la misma transacción a rubro, esquema, compañías y bancos");
cn.CompaniaRubro = 99;
Exigir(guard.Invoke(null, [cn, ctx, 15, tx]) is null,
    "Un rubro de otra empresa sigue rechazado dentro de la transacción");
tx.Commit();
cn.CompaniaRubro = 7;
Exigir(guard.Invoke(null, [cn, ctx, 15, null]) is not null,
    "La consulta del rubro conserva compatibilidad sin transacción");

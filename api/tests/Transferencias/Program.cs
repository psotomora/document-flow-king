using FlujoEfectivo.Api.Endpoints;
using FlujoEfectivo.Api.Modelos;

static void Exigir(bool condicion, string regla)
{
    if (!condicion) throw new Exception(regla);
    Console.WriteLine($"PASS: {regla}");
}

var conversion = new NuevaTransferencia(
    "2026-12-14", "TRF-001", "1", "10", "1", "10",
    "USD", 100m, null, "CRC", 515.25m);

Exigir(RegistrosEndpoints.ValidarTransferencia(conversion) is null,
    "La misma cuenta se permite al convertir USD a CRC con tipo de cambio positivo");
Exigir(RegistrosEndpoints.MontoDestino(conversion) == 51525m,
    "USD a CRC multiplica el monto por el tipo de cambio");

var inverso = conversion with { Moneda = "CRC", MonedaDestino = "USD", Monto = 51525m };
Exigir(RegistrosEndpoints.MontoDestino(inverso) == 100m,
    "CRC a USD divide el monto por el tipo de cambio");

Exigir(RegistrosEndpoints.ValidarTransferencia(conversion with { MonedaDestino = "USD" }) is not null,
    "La misma cuenta y la misma moneda siguen rechazadas");
Exigir(RegistrosEndpoints.ValidarTransferencia(conversion with { TipoCambioReferencia = null }) is not null
    && RegistrosEndpoints.ValidarTransferencia(conversion with { TipoCambioReferencia = 0 }) is not null,
    "Toda conversión exige un tipo de cambio de referencia mayor que cero");

var historica = conversion with { CuentaDestinoId = "20", MonedaDestino = null, TipoCambioReferencia = null };
Exigir(RegistrosEndpoints.ValidarTransferencia(historica) is null
    && RegistrosEndpoints.MonedaDestino(historica) == "USD"
    && RegistrosEndpoints.MontoDestino(historica) == 100m,
    "Los registros históricos sin conversión conservan moneda y monto");

var recurso = typeof(RegistrosEndpoints).Assembly.GetManifestResourceNames()
    .Contains("FlujoEfectivo.Api.Migraciones.32_transferencias_conversion_moneda.sql");
Exigir(recurso, "SQL 32 viaja incrustado en la DLL para aplicarse automáticamente al iniciar");

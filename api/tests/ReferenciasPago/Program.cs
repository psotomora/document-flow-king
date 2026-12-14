using FlujoEfectivo.Api.Endpoints;

static void Exigir(bool condicion, string regla)
{
    if (!condicion) throw new Exception(regla);
    Console.WriteLine($"PASS: {regla}");
}

Exigir(RegistrosEndpoints.MaxReferenciaPago == 80
    && RegistrosEndpoints.ValidarReferenciaPago(new string('R', 80)) is null,
    "Admite una referencia de 80 caracteres completa");
Exigir(RegistrosEndpoints.ValidarReferenciaPago(new string('R', 81)) == "La referencia no puede exceder 80 caracteres.",
    "Rechaza 81 caracteres con un mensaje claro");
Exigir(RegistrosEndpoints.ValidarReferenciaPago(null) is null
    && RegistrosEndpoints.ValidarReferenciaPago("") is null,
    "La referencia sigue siendo opcional");
Exigir(RegistrosEndpoints.ValidarReferenciaPago(string.Concat(Enumerable.Repeat("😀", 40))) is null
    && RegistrosEndpoints.ValidarReferenciaPago(string.Concat(Enumerable.Repeat("😀", 41))) is not null,
    "Cuenta Unicode de acuerdo con la capacidad NVARCHAR");
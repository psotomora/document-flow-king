using System.Data;
using System.Globalization;
using Dapper;
using FlujoEfectivo.Api.Datos;
using FlujoEfectivo.Api.Modelos;
using FlujoEfectivo.Api.Seguridad;

namespace FlujoEfectivo.Api.Endpoints;

/// <summary>Gastos proyectados por rubro y mes (SQL 33). Los ingresos y saldos de la
/// proyección se calculan en la aplicación web con los datos de /api/estado.</summary>
public static class ProyeccionGastosEndpoints
{
    public const int MaxNombreRubro = 150;
    public const decimal MaxMonto = 9_999_999_999.99m;
    /// <summary>Tope de meses que un solo ajuste puede repetir.</summary>
    public const int MaxMesesAjuste = 60;
    public const int MaxRubrosPlantilla = 500;

    /// <summary>Convierte YYYY-MM al primer día del mes; null si no es un periodo válido.</summary>
    public static DateTime? Periodo(string? valor) =>
        valor is { Length: 7 }
        && DateTime.TryParseExact(valor + "-01", "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var fecha)
            ? fecha
            : null;

    public static string ClavePeriodo(DateTime fecha) => fecha.ToString("yyyy-MM", CultureInfo.InvariantCulture);

    public static string? ValidarMonto(decimal monto) =>
        monto < 0 ? "El monto no puede ser negativo."
        : monto > MaxMonto ? "El monto excede el máximo permitido."
        : null;

    public static string? ValidarRubro(string? nombre, string? moneda)
    {
        var limpio = nombre?.Trim() ?? "";
        if (limpio.Length == 0) return "Indique el nombre del rubro.";
        if (limpio.Length > MaxNombreRubro) return $"El nombre no puede exceder {MaxNombreRubro} caracteres.";
        if (moneda != "USD" && moneda != "CRC") return "La moneda debe ser USD o CRC.";
        return null;
    }

    /// <summary>Meses que recibe un ajuste: el indicado, o desde él hasta HastaPeriodo inclusive.</summary>
    public static (List<DateTime>? Periodos, string? Error) PeriodosDeAjuste(AjusteGasto a)
    {
        if (Periodo(a.Periodo) is not { } desde) return (null, "Indique el mes con formato AAAA-MM.");
        if (string.IsNullOrWhiteSpace(a.HastaPeriodo)) return ([desde], null);
        if (Periodo(a.HastaPeriodo) is not { } hasta) return (null, "Indique el mes final con formato AAAA-MM.");
        if (hasta < desde) return (null, "El mes final no puede ser anterior al mes ajustado.");
        var lista = new List<DateTime>();
        for (var mes = desde; mes <= hasta; mes = mes.AddMonths(1))
        {
            if (lista.Count >= MaxMesesAjuste) return (null, $"Un ajuste puede repetirse como máximo en {MaxMesesAjuste} meses.");
            lista.Add(mes);
        }
        return (lista, null);
    }

    private static IResult Rechazo(string mensaje, int estado = 400) =>
        Results.Json(new { mensaje }, statusCode: estado);

    private static bool Permiso(HttpContext ctx, IDbConnection cn, string columna, bool excluirConsulta)
    {
        if (ctx.User.EsAdministrador()) return true;
        if (excluirConsulta && !ctx.User.PuedeEditar()) return false;
        // columna es una constante interna, nunca un valor recibido.
        return cn.ExecuteScalar<bool>(
            $"SELECT ISNULL({columna}, 0) FROM flujo.Usuario WHERE UsuarioId=@id", new { id = ctx.User.UsuarioId() });
    }

    private static bool PuedeVer(HttpContext ctx, IDbConnection cn) => Permiso(ctx, cn, "VerProyeccion", false);
    private static bool PuedeAjustar(HttpContext ctx, IDbConnection cn) => Permiso(ctx, cn, "EditarProyeccionGastos", true);

    private static IResult SinPrivilegio() =>
        Rechazo("No tiene el privilegio para ajustar la proyección de gastos.", 403);

    private sealed class FilaRubro
    {
        public int GastoRubroId { get; set; }
        public int CompaniaId { get; set; }
        public string Nombre { get; set; } = "";
        public string Moneda { get; set; } = "";
        public int Orden { get; set; }
    }

    /// <summary>Rubro dentro de la empresa del usuario; null si no existe o es de otra empresa.</summary>
    private static FilaRubro? Rubro(IDbConnection cn, HttpContext ctx, int id, IDbTransaction? tx = null)
    {
        var fila = cn.QueryFirstOrDefault<FilaRubro>(
            "SELECT GastoRubroId, CompaniaId, Nombre, Moneda FROM flujo.GastoRubro WHERE GastoRubroId=@id", new { id }, tx);
        if (fila is null) return null;
        var alcance = Saas.AlcanceUsuario(cn, ctx.User.UsuarioId(), tx);
        return alcance is null || alcance.Companias.Contains(fila.CompaniaId) ? fila : null;
    }

    private static void GuardarMonto(IDbConnection cn, IDbTransaction tx, int rubroId, DateTime periodo, decimal monto) =>
        cn.Execute(
            """
            UPDATE flujo.GastoMensual WITH (UPDLOCK, HOLDLOCK) SET Monto=@monto WHERE GastoRubroId=@rubroId AND Periodo=@periodo;
            IF @@ROWCOUNT = 0
                INSERT INTO flujo.GastoMensual (GastoRubroId, Periodo, Monto) VALUES (@rubroId, @periodo, @monto);
            """,
            new { rubroId, periodo, monto = Math.Round(monto, 2, MidpointRounding.AwayFromZero) }, tx);

    public static void MapProyeccionGastos(this IEndpointRouteBuilder g)
    {
        g.MapGet("/proyeccion-gastos", (HttpContext ctx, Db db) =>
        {
            using var cn = db.Abrir();
            if (!PuedeVer(ctx, cn)) return Rechazo("No tiene acceso a la proyección.", 403);
            var alcance = Saas.AlcanceUsuario(cn, ctx.User.UsuarioId());
            var rubros = cn.Query<FilaRubro>(
                    "SELECT GastoRubroId, CompaniaId, Nombre, Moneda, Orden FROM flujo.GastoRubro ORDER BY CompaniaId, Orden, Nombre")
                .Where(r => alcance is null || alcance.Companias.Contains(r.CompaniaId))
                .ToList();
            var montos = cn.Query<(int GastoRubroId, DateTime Periodo, decimal Monto)>(
                    "SELECT GastoRubroId, Periodo, Monto FROM flujo.GastoMensual")
                .ToLookup(m => m.GastoRubroId);
            return Results.Ok(new
            {
                rubros = rubros.Select(r => new RubroGastoDto
                {
                    Id = r.GastoRubroId.ToString(),
                    CompaniaId = r.CompaniaId.ToString(),
                    Nombre = r.Nombre,
                    Moneda = r.Moneda,
                    Orden = r.Orden,
                    Montos = montos[r.GastoRubroId].ToDictionary(m => ClavePeriodo(m.Periodo), m => m.Monto),
                }),
            });
        });

        g.MapPost("/proyeccion-gastos/rubros", (NuevoRubroGasto r, HttpContext ctx, Db db) =>
        {
            using var cn = db.Abrir();
            if (!PuedeAjustar(ctx, cn)) return SinPrivilegio();
            if (ValidarRubro(r.Nombre, r.Moneda) is { } error) return Rechazo(error);
            if (!int.TryParse(r.CompaniaId, out var compania)) return Rechazo("Indique la compañía.");
            var nombre = r.Nombre.Trim();
            using var tx = cn.BeginTransaction();
            if (cn.ExecuteScalar<int>(
                    "SELECT COUNT(1) FROM flujo.GastoRubro WITH (UPDLOCK, HOLDLOCK) WHERE CompaniaId=@compania AND Nombre=@nombre",
                    new { compania, nombre }, tx) > 0)
                return Rechazo("Ya existe un rubro con ese nombre en la compañía.");
            var id = cn.ExecuteScalar<int>(
                """
                INSERT INTO flujo.GastoRubro (CompaniaId, Nombre, Moneda, Orden)
                OUTPUT INSERTED.GastoRubroId
                VALUES (@compania, @nombre, @Moneda,
                        (SELECT ISNULL(MAX(Orden), 0) + 1 FROM flujo.GastoRubro WHERE CompaniaId=@compania))
                """, new { compania, nombre, r.Moneda }, tx);
            Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Proyección de gastos",
                nombre, "Creación", valorNuevo: $"Compañía {compania}; moneda {r.Moneda}", tx: tx);
            tx.Commit();
            return Results.Ok(new { id = id.ToString() });
        });

        g.MapPut("/proyeccion-gastos/rubros/{id:int}", (int id, CambioRubroGasto r, HttpContext ctx, Db db) =>
        {
            using var cn = db.Abrir();
            if (!PuedeAjustar(ctx, cn)) return SinPrivilegio();
            if (ValidarRubro(r.Nombre, r.Moneda) is { } error) return Rechazo(error);
            var nombre = r.Nombre.Trim();
            using var tx = cn.BeginTransaction();
            if (Rubro(cn, ctx, id, tx) is not { } actual) return Rechazo("Rubro inexistente.", 404);
            if (cn.ExecuteScalar<int>(
                    "SELECT COUNT(1) FROM flujo.GastoRubro WITH (UPDLOCK, HOLDLOCK) WHERE CompaniaId=@c AND Nombre=@nombre AND GastoRubroId<>@id",
                    new { c = actual.CompaniaId, nombre, id }, tx) > 0)
                return Rechazo("Ya existe un rubro con ese nombre en la compañía.");
            cn.Execute("UPDATE flujo.GastoRubro SET Nombre=@nombre, Moneda=@Moneda WHERE GastoRubroId=@id",
                new { nombre, r.Moneda, id }, tx);
            Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Proyección de gastos",
                nombre, "Modificación", valorAnterior: $"{actual.Nombre} ({actual.Moneda})",
                valorNuevo: $"{nombre} ({r.Moneda})", tx: tx);
            tx.Commit();
            return Results.Ok(new { mensaje = "Rubro actualizado." });
        });

        g.MapDelete("/proyeccion-gastos/rubros/{id:int}", (int id, HttpContext ctx, Db db) =>
        {
            using var cn = db.Abrir();
            if (!PuedeAjustar(ctx, cn)) return SinPrivilegio();
            using var tx = cn.BeginTransaction();
            if (Rubro(cn, ctx, id, tx) is not { } actual) return Rechazo("Rubro inexistente.", 404);
            var total = cn.ExecuteScalar<decimal>(
                "SELECT ISNULL(SUM(Monto), 0) FROM flujo.GastoMensual WHERE GastoRubroId=@id", new { id }, tx);
            cn.Execute("DELETE FROM flujo.GastoRubro WHERE GastoRubroId=@id", new { id }, tx);
            Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Proyección de gastos",
                actual.Nombre, "Eliminación", valorAnterior: $"Compañía {actual.CompaniaId}; total {actual.Moneda} {total}", tx: tx);
            tx.Commit();
            return Results.Ok(new { mensaje = "Rubro eliminado." });
        });

        g.MapPut("/proyeccion-gastos/rubros/{id:int}/montos", (int id, AjusteGasto a, HttpContext ctx, Db db) =>
        {
            using var cn = db.Abrir();
            if (!PuedeAjustar(ctx, cn)) return SinPrivilegio();
            if (ValidarMonto(a.Monto) is { } error) return Rechazo(error);
            var (periodos, errorPeriodos) = PeriodosDeAjuste(a);
            if (periodos is null) return Rechazo(errorPeriodos!);
            using var tx = cn.BeginTransaction();
            if (Rubro(cn, ctx, id, tx) is not { } actual) return Rechazo("Rubro inexistente.", 404);
            var anterior = cn.ExecuteScalar<decimal?>(
                "SELECT Monto FROM flujo.GastoMensual WHERE GastoRubroId=@id AND Periodo=@p", new { id, p = periodos[0] }, tx);
            foreach (var periodo in periodos) GuardarMonto(cn, tx, id, periodo, a.Monto);
            var rango = periodos.Count == 1
                ? ClavePeriodo(periodos[0])
                : $"{ClavePeriodo(periodos[0])} a {ClavePeriodo(periodos[^1])} ({periodos.Count} meses)";
            Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Proyección de gastos",
                actual.Nombre, "Modificación",
                valorAnterior: $"{ClavePeriodo(periodos[0])}: {actual.Moneda} {anterior ?? 0m}",
                valorNuevo: $"{rango}: {actual.Moneda} {a.Monto}", tx: tx);
            tx.Commit();
            return Results.Ok(new { meses = periodos.Count });
        });

        g.MapPost("/proyeccion-gastos/importar", (ImportacionGastos datos, HttpContext ctx, Db db) =>
        {
            using var cn = db.Abrir();
            if (!PuedeAjustar(ctx, cn)) return SinPrivilegio();
            if (!int.TryParse(datos.CompaniaId, out var compania)) return Rechazo("Indique la compañía.");
            if (datos.Moneda != "USD" && datos.Moneda != "CRC") return Rechazo("La moneda debe ser USD o CRC.");
            var rubros = datos.Rubros ?? [];
            if (rubros.Count == 0) return Rechazo("La plantilla no contiene rubros con montos.");
            if (rubros.Count > MaxRubrosPlantilla) return Rechazo($"La plantilla admite como máximo {MaxRubrosPlantilla} rubros.");

            // Se valida todo antes de escribir: una plantilla con errores no deja cargas parciales.
            var filas = new List<(string Nombre, List<(DateTime Periodo, decimal Monto)> Montos)>();
            var nombres = new HashSet<string>(StringComparer.OrdinalIgnoreCase);
            foreach (var r in rubros)
            {
                if (ValidarRubro(r.Nombre, datos.Moneda) is { } error) return Rechazo($"{r.Nombre}: {error}");
                var nombre = r.Nombre.Trim();
                if (!nombres.Add(nombre)) return Rechazo($"El rubro «{nombre}» está repetido en la plantilla.");
                var montos = new List<(DateTime, decimal)>();
                var periodos = new HashSet<DateTime>();
                foreach (var m in r.Montos ?? [])
                {
                    if (Periodo(m.Periodo) is not { } periodo) return Rechazo($"{nombre}: el mes «{m.Periodo}» no es válido.");
                    if (ValidarMonto(m.Monto) is { } errorMonto) return Rechazo($"{nombre}, {m.Periodo}: {errorMonto}");
                    if (!periodos.Add(periodo)) return Rechazo($"{nombre}: el mes {m.Periodo} está repetido.");
                    montos.Add((periodo, m.Monto));
                }
                if (montos.Count > MaxMesesAjuste) return Rechazo($"{nombre}: se admiten como máximo {MaxMesesAjuste} meses por rubro.");
                filas.Add((nombre, montos));
            }

            using var tx = cn.BeginTransaction();
            var existentes = cn.Query<(int Id, string Nombre)>(
                    "SELECT GastoRubroId, Nombre FROM flujo.GastoRubro WITH (UPDLOCK, HOLDLOCK) WHERE CompaniaId=@compania",
                    new { compania }, tx)
                .GroupBy(r => r.Nombre.Trim(), StringComparer.OrdinalIgnoreCase)
                .ToDictionary(r => r.Key, r => r.First().Id, StringComparer.OrdinalIgnoreCase);
            var orden = cn.ExecuteScalar<int>(
                "SELECT ISNULL(MAX(Orden), 0) FROM flujo.GastoRubro WHERE CompaniaId=@compania", new { compania }, tx);
            int creados = 0, actualizados = 0, meses = 0;
            foreach (var (nombre, montos) in filas)
            {
                if (existentes.TryGetValue(nombre, out var rubroId))
                {
                    actualizados++;
                    cn.Execute("UPDATE flujo.GastoRubro SET Moneda=@Moneda WHERE GastoRubroId=@rubroId",
                        new { datos.Moneda, rubroId }, tx);
                }
                else
                {
                    creados++;
                    rubroId = cn.ExecuteScalar<int>(
                        """
                        INSERT INTO flujo.GastoRubro (CompaniaId, Nombre, Moneda, Orden)
                        OUTPUT INSERTED.GastoRubroId VALUES (@compania, @nombre, @Moneda, @orden)
                        """, new { compania, nombre, datos.Moneda, orden = ++orden }, tx);
                }
                foreach (var (periodo, monto) in montos)
                {
                    GuardarMonto(cn, tx, rubroId, periodo, monto);
                    meses++;
                }
            }
            Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Proyección de gastos",
                $"Plantilla compañía {compania}", "Creación",
                valorNuevo: $"{creados} rubros nuevos, {actualizados} actualizados, {meses} montos en {datos.Moneda}", tx: tx);
            tx.Commit();
            return Results.Ok(new { creados, actualizados, montos = meses });
        });
    }
}

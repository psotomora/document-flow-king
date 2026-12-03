using System.Data;
using System.Diagnostics;
using System.Reflection;
using System.Text.RegularExpressions;
using Dapper;

namespace FlujoEfectivo.Api.Datos;

/// <summary>
/// Aplica las actualizaciones numeradas desde 31 al iniciar la API. Los scripts van
/// incrustados en la DLL para que el paquete no dependa de archivos externos.
/// </summary>
public static partial class MigracionesEsquema
{
    private const string Prefijo = "FlujoEfectivo.Api.Migraciones.";
    private const int PrimeraAutomatica = 31;

    public static int Numero(string nombre)
    {
        var m = Regex.Match(nombre, @"(?:^|\.)((\d+))_[^/]+\.sql$", RegexOptions.IgnoreCase);
        return m.Success && int.TryParse(m.Groups[1].Value, out var n) ? n : -1;
    }

    public static IReadOnlyList<string> Ordenar(IEnumerable<string> nombres) =>
        nombres.Where(n => Numero(n) >= PrimeraAutomatica)
            .OrderBy(Numero)
            .ThenBy(n => n, StringComparer.OrdinalIgnoreCase)
            .ToList();

    /// <summary>GO es un separador de cliente, no una instrucción de SQL Server.</summary>
    public static IReadOnlyList<string> Lotes(string texto) =>
        Regex.Split(texto.TrimStart('\uFEFF'), @"^\s*GO\s*;?\s*$", RegexOptions.Multiline | RegexOptions.IgnoreCase)
            .Select(l => l.Trim())
            .Where(l => l.Length > 0)
            .ToList();

    public static void Aplicar(Db db, ILogger log)
    {
        var ensamblado = typeof(MigracionesEsquema).Assembly;
        var pendientesConocidas = Ordenar(ensamblado.GetManifestResourceNames());
        using var cn = db.Abrir();
        cn.Execute(
            """
            IF OBJECT_ID('flujo.VersionEsquema', 'U') IS NULL
                CREATE TABLE flujo.VersionEsquema
                (
                    Archivo     NVARCHAR(160) NOT NULL CONSTRAINT PK_VersionEsquema PRIMARY KEY,
                    AplicadoEn  DATETIME2(0) NOT NULL CONSTRAINT DF_VersionEsquema_Fecha DEFAULT SYSUTCDATETIME(),
                    DuracionMs  INT NULL
                );
            """);

        // Una sola instancia puede migrar; las demás esperan hasta un minuto.
        var bloqueo = cn.ExecuteScalar<int>(
            """
            DECLARE @resultado INT;
            EXEC @resultado = sp_getapplock
                @Resource = 'flujo:migraciones', @LockMode = 'Exclusive',
                @LockOwner = 'Session', @LockTimeout = 60000;
            SELECT @resultado;
            """);
        if (bloqueo < 0)
            throw new InvalidOperationException("Otra instancia está actualizando la base de datos. Reinicie la API cuando finalice.");

        try
        {
            var aplicadas = cn.Query<string>("SELECT Archivo FROM flujo.VersionEsquema")
                .ToHashSet(StringComparer.OrdinalIgnoreCase);
            foreach (var recurso in pendientesConocidas)
            {
                var archivo = recurso[Prefijo.Length..];
                if (aplicadas.Contains(archivo)) continue;
                var reloj = Stopwatch.StartNew();
                log.LogInformation("Actualización de base de datos: aplicando {Archivo}", archivo);
                try
                {
                    using var flujo = ensamblado.GetManifestResourceStream(recurso)
                        ?? throw new InvalidOperationException($"No se pudo leer {archivo}.");
                    using var lector = new StreamReader(flujo);
                    foreach (var lote in Lotes(lector.ReadToEnd()))
                        cn.Execute(lote, commandTimeout: 180);
                    cn.Execute(
                        "INSERT INTO flujo.VersionEsquema (Archivo, DuracionMs) VALUES (@archivo, @ms)",
                        new { archivo, ms = (int)Math.Min(int.MaxValue, reloj.ElapsedMilliseconds) });
                    log.LogInformation("Actualización de base de datos: {Archivo} aplicada", archivo);
                }
                catch (Exception ex)
                {
                    // No iniciar con un esquema incompleto. Los scripts son transaccionales e idempotentes.
                    throw new InvalidOperationException(
                        $"No se pudo aplicar la actualización {archivo}. La API no iniciará hasta corregir permisos o el error SQL y reiniciar el servicio.", ex);
                }
            }
        }
        finally
        {
            cn.Execute("EXEC sp_releaseapplock @Resource = 'flujo:migraciones', @LockOwner = 'Session';");
        }
    }
}

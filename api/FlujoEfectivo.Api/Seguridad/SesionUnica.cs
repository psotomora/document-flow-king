using System.Data;
using Dapper;

namespace FlujoEfectivo.Api.Seguridad;

/// <summary>Sesión única excepto para Súper Administradores, según su permiso actual en SQL.</summary>
public static class SesionUnica
{
    public const int MinutosInactividad = 3;
    public const string Claim = "sid_flujo";

    public static bool Ocupada(Guid? sesionId, DateTime? ultimaActividadUtc, DateTime ahoraUtc) =>
        sesionId is not null && ultimaActividadUtc is not null
        && ahoraUtc - ultimaActividadUtc.Value < TimeSpan.FromMinutes(MinutosInactividad);

    /// <summary>Reserva la sesión de forma atómica; devuelve null si otra sesión sigue activa.</summary>
    public static Guid? Abrir(IDbConnection cn, int usuarioId)
    {
        var nueva = Guid.NewGuid();
        // No reemplazar la sesión compartida: los tokens del Superadmin deben coexistir.
        if (EsSuperAdministrador(cn, usuarioId)) return nueva;
        var filas = cn.Execute(
            """
            UPDATE flujo.Usuario SET SesionId = @nueva, UltimaActividad = SYSUTCDATETIME()
            WHERE UsuarioId = @usuarioId
              AND (SesionId IS NULL OR UltimaActividad IS NULL
                   OR UltimaActividad < DATEADD(MINUTE, -@minutos, SYSUTCDATETIME()))
            """,
            new { nueva, usuarioId, minutos = MinutosInactividad });
        return filas == 1 ? nueva : null;
    }

    /// <summary>Valida la sesión del token y renueva la actividad (como máximo cada 30 s).</summary>
    public static bool Validar(IDbConnection cn, int usuarioId, Guid sesionId)
    {
        // Consultar en cada petición; retirar el permiso elimina inmediatamente la excepción.
        if (EsSuperAdministrador(cn, usuarioId)) return true;
        var vigente = cn.ExecuteScalar<int>(
            """
            SELECT COUNT(*) FROM flujo.Usuario
            WHERE UsuarioId = @usuarioId AND Activo = 1 AND SesionId = @sesionId
            """, new { usuarioId, sesionId }) == 1;
        if (vigente)
            cn.Execute(
                """
                UPDATE flujo.Usuario SET UltimaActividad = SYSUTCDATETIME()
                WHERE UsuarioId = @usuarioId AND SesionId = @sesionId
                  AND (UltimaActividad IS NULL OR UltimaActividad < DATEADD(SECOND, -30, SYSUTCDATETIME()))
                """, new { usuarioId, sesionId });
        return vigente;
    }

    public static void Cerrar(IDbConnection cn, int usuarioId, Guid sesionId)
    {
        if (EsSuperAdministrador(cn, usuarioId)) return;
        cn.Execute(
            "UPDATE flujo.Usuario SET SesionId = NULL, UltimaActividad = NULL WHERE UsuarioId = @usuarioId AND SesionId = @sesionId",
            new { usuarioId, sesionId });
    }

    private static bool EsSuperAdministrador(IDbConnection cn, int usuarioId)
    {
        // Instalaciones sin el script 23 conservan la sesión única, sin referenciar la columna ausente.
        if (cn.ExecuteScalar<int>(
            "SELECT CASE WHEN COL_LENGTH('flujo.Usuario', 'SuperAdministrador') IS NOT NULL THEN 1 ELSE 0 END") != 1)
            return false;
        return cn.ExecuteScalar<int>(
            "SELECT COUNT(*) FROM flujo.Usuario WHERE UsuarioId = @usuarioId AND Activo = 1 AND SuperAdministrador = 1",
            new { usuarioId }) == 1;
    }
}

using System.Data;
using System.Globalization;
using Dapper;
using FlujoEfectivo.Api.Modelos;
using FlujoEfectivo.Api.Endpoints;

namespace FlujoEfectivo.Api.Datos;

/// <summary>Edición de recibos existentes; la factura y AplicaFactura nunca se modifican.</summary>
public static class EdicionPagos
{
    public static bool Permitido(bool activo, bool superAdministrador, bool privilegio) =>
        activo && (superAdministrador || privilegio);

    public static string? Validar(CambioPagoRecibido p)
    {
        if (!DateTime.TryParseExact(p.Fecha, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out _))
            return "Indique una fecha válida.";
        if (!int.TryParse(p.BancoId, out var banco) || banco <= 0) return "Seleccione el banco receptor.";
        if (p.Monto <= 0 || p.Monto > 99999999999999999.99m) return "El monto debe ser mayor que cero y estar dentro del límite permitido.";
        if (p.Moneda is not ("USD" or "CRC")) return "Moneda no válida.";
        if (string.IsNullOrWhiteSpace(p.Metodo) || p.Metodo.Length > 50) return "Indique un método de hasta 50 caracteres.";
        if (p.TipoCambioOperacion is <= 0 or > 99999999.9999m) return "El tipo de cambio debe ser positivo y estar dentro del límite permitido.";
        return RegistrosEndpoints.ValidarReferenciaPago(p.Referencia);
    }

    private sealed class Permiso { public bool Activo { get; set; } public bool SuperAdministrador { get; set; } public bool EditarPagosRecibidos { get; set; } }
    private sealed class Recibo
    {
        public int CuentaBancariaId { get; set; }
        public int CompaniaId { get; set; }
        public int? FacturaId { get; set; }
        public string? FacturaExterna { get; set; }
        public DateTime Fecha { get; set; }
        public decimal Monto { get; set; }
        public string Moneda { get; set; } = "";
        public decimal? TipoCambioOperacion { get; set; }
        public string Metodo { get; set; } = "";
        public string? Referencia { get; set; }
        public bool AplicaFactura { get; set; }
    }
    private sealed class Cuenta { public int CompaniaId { get; set; } public bool Activo { get; set; } }
    private static IResult Rechazo(string mensaje, int codigo = 400) => Results.Json(new { mensaje }, statusCode: codigo);

    public static IResult Guardar(IDbConnection cn, int usuarioId, string nombreUsuario, string id, CambioPagoRecibido p)
    {
        if (!int.TryParse(id, out var pagoId) || pagoId <= 0) return Rechazo("Identificador no válido.");
        using var tx = cn.BeginTransaction();
        var permiso = cn.QueryFirstOrDefault<Permiso>(
            "SELECT Activo, SuperAdministrador, EditarPagosRecibidos FROM flujo.Usuario WHERE UsuarioId=@usuarioId", new { usuarioId }, tx);
        if (permiso is null || !Permitido(permiso.Activo, permiso.SuperAdministrador, permiso.EditarPagosRecibidos))
            return Rechazo("No tiene el privilegio Editar pagos recibidos.", 403);
        if (Validar(p) is { } error) return Rechazo(error);
        var original = cn.QueryFirstOrDefault<Recibo>(
            """
            SELECT p.CuentaBancariaId, b.CompaniaId, p.FacturaId, p.FacturaExterna,
                   p.Fecha, p.Monto, p.Moneda, p.TipoCambioOperacion, p.Metodo, p.Referencia, p.AplicaFactura
            FROM flujo.Pago p WITH (UPDLOCK, HOLDLOCK)
            JOIN flujo.CuentaBancaria b ON b.CuentaBancariaId=p.CuentaBancariaId
            WHERE p.PagoId=@pagoId
            """, new { pagoId }, tx);
        if (original is null) return Rechazo("Pago inexistente.", 404);
        var alcance = Saas.AlcanceUsuario(cn, usuarioId, tx);
        if (alcance is not null && !alcance.Bancos.Contains(original.CuentaBancariaId)) return Rechazo("Pago inexistente.", 404);
        var bancoId = int.Parse(p.BancoId);
        var cuenta = cn.QueryFirstOrDefault<Cuenta>("SELECT CompaniaId, Activo FROM flujo.CuentaBancaria WHERE CuentaBancariaId=@bancoId", new { bancoId }, tx);
        if (cuenta is null || cuenta.CompaniaId != original.CompaniaId || alcance is not null && !alcance.Bancos.Contains(bancoId))
            return Rechazo("Seleccione una cuenta de la misma compañía del pago.");
        if (!cuenta.Activo && bancoId != original.CuentaBancariaId) return Rechazo("Seleccione una cuenta activa.");
        var conFactura = original.FacturaId is not null || !string.IsNullOrWhiteSpace(original.FacturaExterna);
        var monedaFactura = original.FacturaId is { } f
            ? cn.QueryFirstOrDefault<string>("SELECT Moneda FROM flujo.Factura WHERE FacturaId=@f", new { f }, tx) : null;
        if (conFactura && ((monedaFactura is not null && monedaFactura.Trim() != p.Moneda) || original.Moneda.Trim() != p.Moneda
            || original.TipoCambioOperacion is not null) && p.TipoCambioOperacion is null)
            return Rechazo("Indique el tipo de cambio de la operación.");
        var metodo = conFactura ? p.Metodo.Trim() : "Depósito";
        var tc = conFactura ? p.TipoCambioOperacion : null;
        cn.Execute(
            """
            UPDATE flujo.Pago SET Fecha=@fecha, CuentaBancariaId=@bancoId, Monto=@Monto,
                Moneda=@Moneda, TipoCambioOperacion=@tc, Metodo=@metodo, Referencia=@Referencia
            WHERE PagoId=@pagoId
            """, new { fecha = DateTime.ParseExact(p.Fecha, "yyyy-MM-dd", CultureInfo.InvariantCulture), bancoId, p.Monto, p.Moneda, tc, metodo, p.Referencia, pagoId }, tx);
        Db.Auditar(cn, usuarioId, nombreUsuario, "Pagos", original.Referencia ?? $"Pago {pagoId}", "Modificación",
            System.Text.Json.JsonSerializer.Serialize(original), System.Text.Json.JsonSerializer.Serialize(p), tx);
        tx.Commit();
        return Results.Ok(new { mensaje = "Pago actualizado." });
    }
}

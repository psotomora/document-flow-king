using FlujoEfectivo.Api.Datos;
using FlujoEfectivo.Api.Modelos;
using FlujoEfectivo.Api.Endpoints;

static void Exigir(bool condicion, string regla)
{
    if (!condicion) throw new Exception(regla);
    Console.WriteLine($"PASS: {regla}");
}
Exigir(EdicionPagos.Permitido(true, true, false), "Superadmin tiene permiso aunque el privilegio esté apagado");
Exigir(EdicionPagos.Permitido(true, false, true), "Un usuario con privilegio asignado puede editar");
Exigir(!EdicionPagos.Permitido(true, false, false), "Retirar el privilegio bloquea la edición");
Exigir(!EdicionPagos.Permitido(false, true, true), "Un usuario inactivo no puede editar");
var pago = new CambioPagoRecibido("2026-12-21", "1", 250m, "USD", null, "Transferencia", "REF-123");
Exigir(EdicionPagos.Validar(pago) is null, "Se aceptan los datos válidos del pago");
Exigir(EdicionPagos.Validar(pago with { Monto = 0 }) is not null, "Se rechaza un monto cero");
Exigir(EdicionPagos.Validar(pago with { Fecha = "2026-02-30" }) is not null, "Se rechaza una fecha imposible");
Exigir(EdicionPagos.Validar(pago with { Moneda = "EUR" }) is not null, "Se rechaza moneda no soportada");
Exigir(EdicionPagos.Validar(pago with { TipoCambioOperacion = 0 }) is not null, "Tipo de cambio indicado debe ser positivo");
Exigir(EdicionPagos.Validar(pago with { Referencia = new string('a', 81) }) is not null, "Referencia de más de 80 caracteres no se trunca");
Exigir(typeof(RegistrosEndpoints).Assembly.GetManifestResourceNames().Contains("FlujoEfectivo.Api.Migraciones.34_editar_pagos_recibidos.sql"), "El privilegio SQL 34 se incrusta para aplicación automática");

using (var cn = new ConexionEdicion())
{
    var r = EdicionPagos.Guardar(cn, 1, "prueba", "1", pago with { BancoId = "2" });
    Exigir(cn.Confirmada, "La edición se confirma con permiso asignado");
    Exigir(cn.Confirmada && cn.Sql.Count(x => x.StartsWith("UPDATE flujo.Pago")) == 1 && cn.Sql.Count(x => x.StartsWith("INSERT INTO flujo.Bitacora")) == 1,
        "Pago y auditoría se guardan juntos en una transacción");
    Exigir(!cn.Actualizacion.ContainsKey("FacturaId") && !cn.Actualizacion.ContainsKey("AplicaFactura"), "El recibo bancario conserva su factura y aplicación originales");
}
using (var cn = new ConexionEdicion { Privilegio = false })
{
    var r = EdicionPagos.Guardar(cn, 1, "prueba", "1", pago);
    Exigir(((Microsoft.AspNetCore.Http.IStatusCodeHttpResult)r).StatusCode == 403 && !cn.Confirmada && cn.Actualizacion.Count == 0,
        "El servidor deniega un usuario sin privilegio antes de modificar el pago");
}
using (var cn = new ConexionEdicion { Privilegio = false, Superadmin = true })
{
    EdicionPagos.Guardar(cn, 1, "prueba", "1", pago);
    Exigir(cn.Confirmada, "Superadmin puede editar sin activar el privilegio almacenado");
}
using (var cn = new ConexionEdicion { Ajeno = true })
{
    var r = EdicionPagos.Guardar(cn, 1, "prueba", "1", pago);
    Exigir(((Microsoft.AspNetCore.Http.IStatusCodeHttpResult)r).StatusCode == 404 && cn.Actualizacion.Count == 0,
        "Conocer el ID de un pago de otra empresa no permite editarlo");
}
using (var cn = new ConexionEdicion { OtraCompania = true })
{
    var r = EdicionPagos.Guardar(cn, 1, "prueba", "1", pago with { BancoId = "2" });
    Exigir(((Microsoft.AspNetCore.Http.IStatusCodeHttpResult)r).StatusCode == 400 && cn.Actualizacion.Count == 0,
        "El banco receptor no puede pertenecer a otra compañía");
}
using (var cn = new ConexionEdicion { FallaAuditoria = true })
{
    try { EdicionPagos.Guardar(cn, 1, "prueba", "1", pago); throw new Exception("Debía fallar"); }
    catch (Exception e) when (e.Message == "Auditoría rechazada") { }
    Exigir(!cn.Confirmada, "Si falla auditoría no se confirma la edición");
}

using (var cn = new ConexionEdicion { Deposito = true })
{
    EdicionPagos.Guardar(cn, 1, "prueba", "1", pago with { Metodo = "Otro", TipoCambioOperacion = 515m });
    Exigir(cn.Confirmada && Equals(cn.Actualizacion["metodo"], "Depósito") && cn.Actualizacion["tc"] is DBNull,
        "Editar un depósito conserva su tipo y no añade conversión ni factura");
}
using (var cn = new ConexionEdicion())
{
    var r = EdicionPagos.Guardar(cn, 1, "prueba", "1", pago with { Moneda = "CRC" });
    Exigir(((Microsoft.AspNetCore.Http.IStatusCodeHttpResult)r).StatusCode == 400 && cn.Actualizacion.Count == 0,
        "Cambiar moneda en un pago asociado exige tipo de cambio");
}

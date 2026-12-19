using FlujoEfectivo.Api.Datos;
using FlujoEfectivo.Api.Modelos;

var marca = new MarcaPagoDocumento("1", "Proveedor", "FAC", "F-1", "2026-12-19", null, SoloEstado: true);
using var cn = new ConexionMarca();
using var tx = cn.BeginTransaction();
MarcasPagoCashFlow.Marcar(cn, marca, "pedro", null, tx);
if (cn.Sql.Count != 2 || cn.Erogacion is not DBNull)
    throw new Exception("Cambiar el estado debe guardar solo la marca y ninguna erogación");
Console.WriteLine("PASS: estado pagado sin erogación, sin cuenta ni transferencia, en una transacción");
MarcasPagoCashFlow.Quitar(cn, marca, tx);
if (cn.Sql.Count != 3 || !cn.Sql.Last().StartsWith("DELETE FROM flujo.DocumentoPagarMarca"))
    throw new Exception("Apagar el interruptor debe retirar solo la marca");
Console.WriteLine("PASS: volver a pendiente retira solo la marca, sin escribir en bancos ni en Softland");
MarcasPagoCashFlow.Marcar(cn, marca with { SoloEstado = false }, "pedro", 42, tx);
if (!Equals(cn.Erogacion, 42)) throw new Exception("El pago normal debe conservar su vínculo con la erogación");
Console.WriteLine("PASS: el pago normal conserva su erogación vinculada");
tx.Commit();

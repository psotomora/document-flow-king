using System.Data;
using Dapper;
using FlujoEfectivo.Api.Datos;
using FlujoEfectivo.Api.Modelos;
using FlujoEfectivo.Api.Seguridad;

namespace FlujoEfectivo.Api.Endpoints;

/// <summary>Altas, cambios y bajas de facturas, pagos, erogaciones, contratos,
/// pedidos, cuentas bancarias, tipo de cambio y carga inicial.</summary>
public static class RegistrosEndpoints
{
    public sealed record DatosCompania(string? Codigo, string? Nombre);

    private static IResult GuardarCompania(int? id, DatosCompania datos, HttpContext ctx, Db db)
    {
        if (!ctx.User.EsAdministrador() && !PuedeEditarCatalogos(ctx, db)) return SinPermiso();
        var codigo = datos.Codigo?.Trim() ?? "";
        var nombre = datos.Nombre?.Trim() ?? "";
        if (codigo.Length is < 1 or > 10 || nombre.Length is < 1 or > 150)
            return Results.BadRequest(new { mensaje = "Indique código (máximo 10 caracteres) y razón social (máximo 150 caracteres)." });
        using var cn = db.Abrir();
        if (!Saas.AislamientoListo(cn))
            return Results.BadRequest(new { mensaje = "Falta completar la configuración de empresas con los scripts SQL 23 y 24." });
        var empresa = Saas.Contexto(cn, ctx.User.UsuarioId());
        if (empresa is null) return SinPermiso();
        // Nunca aceptar una empresa del cuerpo ni reasignar compañías existentes.
        var inquilino = empresa.InquilinoId;
        using var tx = cn.BeginTransaction();
        if (id is { } existente && cn.ExecuteScalar<int>(
            "SELECT COUNT(*) FROM flujo.Compania WITH (UPDLOCK, HOLDLOCK) WHERE CompaniaId=@id AND InquilinoId=@inquilino",
            new { id = existente, inquilino }, tx) != 1)
            return Results.Json(new { mensaje = "La compañía no pertenece a su empresa." }, statusCode: 403);
        // Se conserva la unicidad global del catálogo existente (UQ_Compania_Codigo).
        if (cn.ExecuteScalar<int>(
            "SELECT COUNT(*) FROM flujo.Compania WITH (UPDLOCK, HOLDLOCK) WHERE Codigo=@codigo AND (@id IS NULL OR CompaniaId<>@id)",
            new { codigo, id, inquilino }, tx) > 0)
            return Results.BadRequest(new { mensaje = "Este código de compañía ya está en uso. Indique otro código." });
        if (id is null)
        {
            var (max, registradas) = Saas.CupoCompanias(cn, inquilino, tx);
            if (Saas.CupoCompaniasExcedido(max, registradas) is { } limite)
                return Results.BadRequest(new { mensaje = limite });
        }
        var guardado = id ?? cn.ExecuteScalar<int>(
            "INSERT INTO flujo.Compania (Codigo, Nombre, InquilinoId) OUTPUT INSERTED.CompaniaId VALUES (@codigo, @nombre, @inquilino)",
            new { codigo, nombre, inquilino }, tx);
        if (id is not null)
            cn.Execute("UPDATE flujo.Compania SET Codigo=@codigo, Nombre=@nombre WHERE CompaniaId=@id AND InquilinoId=@inquilino",
                new { codigo, nombre, id, inquilino }, tx);
        Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Catálogos", codigo,
            id is null ? "Creación" : "Modificación", valorNuevo: $"Empresa {inquilino}: {nombre}", tx: tx);
        tx.Commit();
        return Results.Ok(new { id = guardado.ToString() });
    }

    private sealed class FilaFactura
    {
        public string Numero { get; set; } = "";
        public string Moneda { get; set; } = "";
    }

    private sealed class FilaErogacion
    {
        public string NumeroTransferencia { get; set; } = "";
        public int? DocumentoPorPagarId { get; set; }
        public decimal Monto { get; set; }
        public string Moneda { get; set; } = "";
    }

    private static IResult SinPermiso() =>
        Results.Json(new { mensaje = "Su perfil no permite modificar información." }, statusCode: 403);

    /// <summary>Eliminar información transaccional es privilegio exclusivo del perfil administrador.</summary>
    private static IResult SoloAdministrador() =>
        Results.Json(new { mensaje = "Solo los perfiles administradores pueden eliminar registros transaccionales." }, statusCode: 403);

    private static int Id(string valor) =>
        int.TryParse(valor, out var n) ? n : throw new ArgumentException($"Identificador inválido: {valor}");

    public static string MonedaDestino(NuevaTransferencia t) =>
        string.IsNullOrWhiteSpace(t.MonedaDestino) ? t.Moneda : t.MonedaDestino;

    public const int MaxReferenciaPago = 80;

    public static string? ValidarReferenciaPago(string? referencia) =>
        referencia?.Length > MaxReferenciaPago
            ? $"La referencia no puede exceder {MaxReferenciaPago} caracteres."
            : null;

    public static decimal? TipoCambioReferencia(NuevaTransferencia t) =>
        MonedaDestino(t) == t.Moneda ? null : t.TipoCambioReferencia;

    public static decimal MontoDestino(NuevaTransferencia t)
    {
        var tipoCambio = TipoCambioReferencia(t);
        if (tipoCambio is null) return t.Monto;
        var convertido = t.Moneda == "USD" ? t.Monto * tipoCambio.Value : t.Monto / tipoCambio.Value;
        return Math.Round(convertido, 2, MidpointRounding.AwayFromZero);
    }

    public static string? ValidarTransferencia(NuevaTransferencia t)
    {
        if (t.Monto <= 0) return "El monto debe ser mayor que cero.";
        var destino = MonedaDestino(t);
        if ((t.Moneda != "USD" && t.Moneda != "CRC") || (destino != "USD" && destino != "CRC"))
            return "Las monedas de origen y destino deben ser USD o CRC.";
        if (t.CuentaOrigenId == t.CuentaDestinoId && destino == t.Moneda)
            return "La cuenta de destino debe ser distinta a la de origen, salvo que convierta a otra moneda.";
        if (destino != t.Moneda && (t.TipoCambioReferencia is null || t.TipoCambioReferencia <= 0))
            return "Indique un tipo de cambio de referencia mayor que cero para convertir entre monedas.";
        return null;
    }

    public static void MapRegistros(this IEndpointRouteBuilder g)
    {
        g.MapPost("/companias", (DatosCompania c, HttpContext ctx, Db db) => GuardarCompania(null, c, ctx, db));
        g.MapPut("/companias/{id:int}", (int id, DatosCompania c, HttpContext ctx, Db db) => GuardarCompania(id, c, ctx, db));

        /* ----------------------------- Facturas ----------------------------- */
        g.MapPost("/facturas", (NuevaFactura f, HttpContext ctx, Db db) =>
        {
            if (!ctx.User.PuedeEditar()) return SinPermiso();
            using var cn = db.Abrir();
            if (cn.ExecuteScalar<int>(
                    "SELECT COUNT(1) FROM flujo.Factura WHERE CompaniaId=@c AND Numero=@n",
                    new { c = Id(f.CompaniaId), n = f.Numero }) > 0)
                return Results.BadRequest(new { mensaje = "Ya existe una factura con ese número en la compañía." });

            var clienteId = Db.ObtenerCliente(cn, f.Cliente);
            var id = cn.ExecuteScalar<int>(
                """
                INSERT INTO flujo.Factura (CompaniaId, Numero, ClienteId, FechaEmision, PlazoDias, Moneda, Monto, Notas)
                OUTPUT INSERTED.FacturaId
                VALUES (@CompaniaId, @Numero, @ClienteId, @FechaEmision, @PlazoDias, @Moneda, @Monto, @Notas)
                """,
                new
                {
                    CompaniaId = Id(f.CompaniaId), f.Numero, ClienteId = clienteId,
                    FechaEmision = DateTime.Parse(f.FechaEmision), f.PlazoDias, f.Moneda, f.Monto, f.Notas,
                });

            Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Facturas", f.Numero,
                "Creación", valorNuevo: $"{f.Moneda} {f.Monto}");
            return Results.Ok(new { id = id.ToString() });
        });

        g.MapDelete("/facturas/{id}", (string id, HttpContext ctx, Db db) =>
        {
            if (!ctx.User.EsAdministrador()) return SoloAdministrador();
            if (id.StartsWith(Softland.PrefijoId, StringComparison.Ordinal))
                return Results.BadRequest(new { mensaje = "Las facturas de SoftlandERP no se eliminan desde esta aplicación." });
            using var cn = db.Abrir();
            using var tx = cn.BeginTransaction();
            var numero = cn.QueryFirstOrDefault<string>(
                "SELECT Numero FROM flujo.Factura WHERE FacturaId=@id", new { id = Id(id) }, tx);
            if (numero is null) return Results.NotFound(new { mensaje = "Factura inexistente." });

            cn.Execute("UPDATE flujo.Pedido SET FacturaId = NULL WHERE FacturaId=@id", new { id = Id(id) }, tx);
            cn.Execute("DELETE FROM flujo.Pago WHERE FacturaId=@id", new { id = Id(id) }, tx);
            cn.Execute("DELETE FROM flujo.Factura WHERE FacturaId=@id", new { id = Id(id) }, tx);
            Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Facturas", numero,
                "Eliminación", valorAnterior: "Factura y pagos asociados", tx: tx);
            tx.Commit();
            return Results.Ok(new { mensaje = "Factura eliminada." });
        });

        /* ------------------------------- Pagos ------------------------------ */
        g.MapPost("/pagos", (NuevoPago p, HttpContext ctx, Db db, IConfiguration config) =>
        {
            if (!ctx.User.PuedeEditar()) return SinPermiso();
            if (ValidarReferenciaPago(p.Referencia) is { } errorReferencia)
                return Results.BadRequest(new { mensaje = errorReferencia });
            using var cn = db.Abrir();

            // Depósito: crédito a la cuenta sin factura (el filtro /api valida el banco del inquilino).
            if (string.IsNullOrWhiteSpace(p.FacturaId))
            {
                if (p.Monto <= 0) return Results.BadRequest(new { mensaje = "El monto debe ser mayor que cero." });
                if (cn.ExecuteScalar<int>("SELECT COUNT(1) FROM flujo.CuentaBancaria WHERE CuentaBancariaId=@id", new { id = Id(p.BancoId) }) == 0)
                    return Results.BadRequest(new { mensaje = "La cuenta bancaria indicada no existe." });
                var idDeposito = cn.ExecuteScalar<int>(
                    """
                    INSERT INTO flujo.Pago (FacturaId, FacturaExterna, CuentaBancariaId, Fecha, Moneda, Monto, TipoCambioOperacion, Metodo, Referencia, AplicaFactura)
                    OUTPUT INSERTED.PagoId
                    VALUES (NULL, NULL, @BancoId, @Fecha, @Moneda, @Monto, NULL, N'Depósito', @Referencia, 0)
                    """,
                    new { BancoId = Id(p.BancoId), Fecha = DateTime.Parse(p.Fecha), p.Moneda, p.Monto, p.Referencia });
                Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Pagos",
                    p.Referencia ?? "Depósito", "Creación", valorNuevo: $"{p.Moneda} {p.Monto} · Depósito");
                return Results.Ok(new { id = idDeposito.ToString() });
            }

            // La factura puede ser propia (FacturaId numérico) o de SoftlandERP (prefijo "sl:").
            var esExterna = p.FacturaId.StartsWith(Softland.PrefijoId, StringComparison.Ordinal);
            string numeroFactura;
            string monedaFactura;
            if (esExterna)
            {
                numeroFactura = p.FacturaId[Softland.PrefijoId.Length..];
                string? moneda = null;
                // 1) Réplica del agente: la nube nunca se conecta al SQL del cliente.
                foreach (var c in ReplicaDocumentos.Lista(cn) ? ReplicaDocumentos.CompaniasAgente(cn) : [])
                    if (ReplicaDocumentos.Facturas(cn, c).FirstOrDefault(f => f.Factura.Id == p.FacturaId) is { } replica)
                    { moneda = replica.Factura.Moneda; break; }
                // 2) Conexiones directas 1 y 2.
                if (moneda is null)
                {
                    var fuentes = new[] { Softland.Leer(cn), Softland.Leer(cn, Softland.Fuente2) }
                        .Where(f => f is not null).Select(f => f!).ToList();
                    if (fuentes.Count == 0)
                        return Results.BadRequest(new { mensaje = "La factura no está en la réplica del agente y no hay credenciales de SoftlandERP registradas." });
                    for (var i = 0; i < fuentes.Count && moneda is null; i++)
                    {
                        try { moneda = Softland.MonedaFactura(fuentes[i], config["Jwt:Llave"] ?? "", numeroFactura); }
                        catch (Exception ex) { if (i == fuentes.Count - 1) return Results.Json(new { mensaje = "SoftlandERP: " + ex.Message }, statusCode: 502); }
                    }
                }
                if (moneda is null) return Results.BadRequest(new { mensaje = "La factura indicada no existe en SoftlandERP." });
                monedaFactura = moneda;
            }
            else
            {
                if (!int.TryParse(p.FacturaId, out _))
                    return Results.BadRequest(new { mensaje = "Identificador de factura inválido." });
                var factura = cn.QueryFirstOrDefault<FilaFactura>(
                    "SELECT Numero, Moneda FROM flujo.Factura WHERE FacturaId=@id", new { id = Id(p.FacturaId) });
                if (factura is null) return Results.BadRequest(new { mensaje = "La factura indicada no existe." });
                numeroFactura = factura.Numero;
                monedaFactura = factura.Moneda;
            }

            if (!string.Equals(monedaFactura.Trim(), p.Moneda, StringComparison.OrdinalIgnoreCase)
                && (p.TipoCambioOperacion is null or <= 0))
                return Results.BadRequest(new
                {
                    mensaje = "Debe indicar el tipo de cambio de la operación cuando la moneda del pago difiere de la factura.",
                });

            var id = cn.ExecuteScalar<int>(
                """
                INSERT INTO flujo.Pago (FacturaId, FacturaExterna, CuentaBancariaId, Fecha, Moneda, Monto, TipoCambioOperacion, Metodo, Referencia, AplicaFactura)
                OUTPUT INSERTED.PagoId
                VALUES (@FacturaId, @FacturaExterna, @BancoId, @Fecha, @Moneda, @Monto, @TipoCambioOperacion, @Metodo, @Referencia, @AplicaFactura)
                """,
                new
                {
                    FacturaId = esExterna ? (int?)null : Id(p.FacturaId),
                    FacturaExterna = esExterna ? p.FacturaId : null,
                    BancoId = Id(p.BancoId), Fecha = DateTime.Parse(p.Fecha),
                    p.Moneda, p.Monto, p.TipoCambioOperacion, p.Metodo, p.Referencia,
                    AplicaFactura = p.AplicaFactura ?? true,
                });

            Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Pagos",
                p.Referencia ?? numeroFactura, "Creación",
                valorNuevo: $"{p.Moneda} {p.Monto}"
                    + (esExterna ? $" · Factura SoftlandERP {numeroFactura}" : "")
                    + (p.AplicaFactura == false ? " · Solo movimiento bancario" : ""));
            return Results.Ok(new { id = id.ToString() });
        });

        g.MapPut("/pagos/{id}", (string id, CambioPagoRecibido p, HttpContext ctx, Db db) =>
        {
            using var cn = db.Abrir();
            return EdicionPagos.Guardar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), id, p);
        });

        g.MapDelete("/pagos/{id}", (string id, HttpContext ctx, Db db) =>
        {
            if (!ctx.User.EsAdministrador()) return SoloAdministrador();
            using var cn = db.Abrir();
            var referencia = cn.QueryFirstOrDefault<string?>(
                "SELECT Referencia FROM flujo.Pago WHERE PagoId=@id", new { id = Id(id) });
            var filas = cn.Execute("DELETE FROM flujo.Pago WHERE PagoId=@id", new { id = Id(id) });
            if (filas == 0) return Results.NotFound(new { mensaje = "Pago inexistente." });
            Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Pagos",
                referencia ?? $"Pago {id}", "Eliminación");
            return Results.Ok(new { mensaje = "Pago eliminado." });
        });

        /* ---------------------------- Erogaciones --------------------------- */
        g.MapPost("/erogaciones", (NuevaErogacion e, HttpContext ctx, Db db) =>
        {
            if (!ctx.User.PuedeEditar()) return SinPermiso();
            using var cn = db.Abrir();
            if (cn.ExecuteScalar<int>(
                    "SELECT COUNT(1) FROM flujo.Erogacion WHERE CompaniaId=@c AND NumeroTransferencia=@t",
                    new { c = Id(e.CompaniaId), t = e.NumeroTransferencia }) > 0)
                return Results.BadRequest(new { mensaje = "El número de transferencia ya fue registrado." });

            var proveedorId = Db.ObtenerProveedor(cn, e.Proveedor);
            // Solo los documentos internos tienen identificador numérico; los del
            // sistema externo se guardan únicamente como número de referencia.
            int? documentoId = int.TryParse(e.DocumentoPagoId, out var docId) ? docId : null;
            var id = cn.ExecuteScalar<int>(
                """
                INSERT INTO flujo.Erogacion (CompaniaId, CuentaBancariaId, NumeroTransferencia, ProveedorId, Fecha, Moneda, Monto, Notas, DocumentoPorPagarId, DocumentoPagoNumero)
                OUTPUT INSERTED.ErogacionId
                VALUES (@CompaniaId, @BancoId, @NumeroTransferencia, @ProveedorId, @Fecha, @Moneda, @Monto, @Notas, @DocumentoId, @DocumentoNumero)
                """,
                new
                {
                    CompaniaId = Id(e.CompaniaId), BancoId = Id(e.BancoId), e.NumeroTransferencia,
                    ProveedorId = proveedorId, Fecha = DateTime.Parse(e.Fecha), e.Moneda, e.Monto, e.Notas,
                    DocumentoId = documentoId, DocumentoNumero = e.DocumentoPagoNumero,
                });

            // El pago rebaja el saldo del documento interno asociado.
            if (documentoId is not null)
                cn.Execute(
                    """
                    UPDATE flujo.DocumentoPorPagar
                    SET Saldo = CASE WHEN Saldo - @monto < 0 THEN 0 ELSE Saldo - @monto END
                    WHERE DocumentoPorPagarId = @id
                    """, new { monto = e.Monto, id = documentoId });


            Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Erogaciones",
                e.NumeroTransferencia, "Creación", valorNuevo: $"{e.Moneda} {e.Monto}");
            return Results.Ok(new { id = id.ToString() });
        });

        g.MapPut("/erogaciones/{id}", (string id, NuevaErogacion e, HttpContext ctx, Db db) =>
        {
            if (!ctx.User.PuedeEditar()) return SinPermiso();
            using var cn = db.Abrir();
            if (MarcasPagoCashFlow.ErogacionDisponible(cn) && cn.ExecuteScalar<int>("SELECT COUNT(*) FROM flujo.DocumentoPagarMarca WHERE ErogacionId=@id", new { id = Id(id) }) > 0)
                return Results.BadRequest(new { mensaje = "Edite este pago desde Documentos por pagar." });
            var puedeEditarErogaciones = ctx.User.EsAdministrador() || cn.ExecuteScalar<bool>(
                "SELECT ISNULL(EditarErogaciones, 0) FROM flujo.Usuario WHERE UsuarioId=@id",
                new { id = ctx.User.UsuarioId() });
            if (!puedeEditarErogaciones)
                return Results.Json(new { mensaje = "No tiene el privilegio para editar erogaciones." }, statusCode: 403);

            var erogacionId = Id(id);
            var anterior = cn.QueryFirstOrDefault<FilaErogacion>(
                "SELECT NumeroTransferencia, DocumentoPorPagarId, Monto, Moneda FROM flujo.Erogacion WHERE ErogacionId=@id",
                new { id = erogacionId });
            if (anterior is null) return Results.NotFound(new { mensaje = "Erogación inexistente." });
            if (cn.ExecuteScalar<int>(
                    "SELECT COUNT(1) FROM flujo.Erogacion WHERE CompaniaId=@c AND NumeroTransferencia=@t AND ErogacionId<>@id",
                    new { c = Id(e.CompaniaId), t = e.NumeroTransferencia, id = erogacionId }) > 0)
                return Results.BadRequest(new { mensaje = "El número de transferencia ya fue registrado." });

            var proveedorId = Db.ObtenerProveedor(cn, e.Proveedor);
            int? documentoId = int.TryParse(e.DocumentoPagoId, out var docId) ? docId : null;
            using var tx = cn.BeginTransaction();
            if (anterior.DocumentoPorPagarId is not null)
                cn.Execute(
                    "UPDATE flujo.DocumentoPorPagar SET Saldo = CASE WHEN Saldo + @monto > Monto THEN Monto ELSE Saldo + @monto END WHERE DocumentoPorPagarId=@id",
                    new { monto = anterior.Monto, id = anterior.DocumentoPorPagarId }, tx);

            var filas = cn.Execute(
                """
                UPDATE flujo.Erogacion SET
                    CompaniaId=@CompaniaId, CuentaBancariaId=@BancoId,
                    NumeroTransferencia=@NumeroTransferencia, ProveedorId=@ProveedorId,
                    Fecha=@Fecha, Moneda=@Moneda, Monto=@Monto, Notas=@Notas,
                    DocumentoPorPagarId=@DocumentoId, DocumentoPagoNumero=@DocumentoNumero
                WHERE ErogacionId=@Id
                """,
                new
                {
                    Id = erogacionId, CompaniaId = Id(e.CompaniaId), BancoId = Id(e.BancoId),
                    e.NumeroTransferencia, ProveedorId = proveedorId, Fecha = DateTime.Parse(e.Fecha),
                    e.Moneda, e.Monto, e.Notas, DocumentoId = documentoId,
                    DocumentoNumero = e.DocumentoPagoNumero,
                }, tx);
            if (filas == 0) return Results.NotFound(new { mensaje = "Erogación inexistente." });

            if (documentoId is not null)
                cn.Execute(
                    "UPDATE flujo.DocumentoPorPagar SET Saldo = CASE WHEN Saldo - @monto < 0 THEN 0 ELSE Saldo - @monto END WHERE DocumentoPorPagarId=@id",
                    new { monto = e.Monto, id = documentoId }, tx);

            Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Erogaciones",
                e.NumeroTransferencia, "Modificación",
                valorAnterior: $"{anterior.NumeroTransferencia}; {anterior.Moneda} {anterior.Monto}",
                valorNuevo: $"{e.NumeroTransferencia}; {e.Moneda} {e.Monto}", tx: tx);
            tx.Commit();
            return Results.Ok(new { mensaje = "Erogación actualizada." });
        });

        g.MapDelete("/erogaciones/{id}", (string id, HttpContext ctx, Db db) =>
        {
            if (!ctx.User.EsAdministrador()) return SoloAdministrador();
            using var cn = db.Abrir();
            if (MarcasPagoCashFlow.ErogacionDisponible(cn) && cn.ExecuteScalar<int>("SELECT COUNT(*) FROM flujo.DocumentoPagarMarca WHERE ErogacionId=@id", new { id = Id(id) }) > 0)
                return Results.BadRequest(new { mensaje = "Quite el pago desde Documentos por pagar para revertir ambos registros." });
            var numero = cn.QueryFirstOrDefault<string>(
                "SELECT NumeroTransferencia FROM flujo.Erogacion WHERE ErogacionId=@id", new { id = Id(id) });
            var filas = cn.Execute("DELETE FROM flujo.Erogacion WHERE ErogacionId=@id", new { id = Id(id) });
            if (filas == 0) return Results.NotFound(new { mensaje = "Erogación inexistente." });
            Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Erogaciones",
                numero ?? id, "Eliminación");
            return Results.Ok(new { mensaje = "Erogación eliminada." });
        });

        /* --------------------------- Transferencias ------------------------- */
        g.MapPost("/transferencias", (NuevaTransferencia t, HttpContext ctx, Db db) =>
        {
            if (!ctx.User.PuedeEditar()) return SinPermiso();
            var error = ValidarTransferencia(t);
            if (error is not null) return Results.BadRequest(new { mensaje = error });

            using var cn = db.Abrir();
            var id = cn.ExecuteScalar<int>(
                """
                INSERT INTO flujo.Transferencia
                    (Fecha, Referencia, CompaniaOrigenId, CuentaOrigenId, CompaniaDestinoId, CuentaDestinoId, Moneda, Monto, MonedaDestino, TipoCambioReferencia, Comentarios, CreadoPor)
                OUTPUT INSERTED.TransferenciaId
                VALUES (@Fecha, @Referencia, @CompaniaOrigenId, @CuentaOrigenId, @CompaniaDestinoId, @CuentaDestinoId, @Moneda, @Monto, @MonedaDestino, @TipoCambioReferencia, @Comentarios, @CreadoPor)
                """,
                new
                {
                    Fecha = DateTime.Parse(t.Fecha), t.Referencia,
                    CompaniaOrigenId = Id(t.CompaniaOrigenId), CuentaOrigenId = Id(t.CuentaOrigenId),
                    CompaniaDestinoId = Id(t.CompaniaDestinoId), CuentaDestinoId = Id(t.CuentaDestinoId),
                    t.Moneda, t.Monto, MonedaDestino = MonedaDestino(t),
                    TipoCambioReferencia = TipoCambioReferencia(t), t.Comentarios, CreadoPor = ctx.User.UsuarioId(),
                });

            Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Transferencias",
                t.Referencia, "Creación",
                valorNuevo: $"{t.Moneda} {t.Monto}; cuenta {t.CuentaOrigenId} → cuenta {t.CuentaDestinoId}");
            return Results.Ok(new { id = id.ToString() });
        });

        g.MapPut("/transferencias/{id}", (string id, NuevaTransferencia t, HttpContext ctx, Db db) =>
        {
            if (!ctx.User.PuedeEditar()) return SinPermiso();
            using var cn = db.Abrir();
            var permitido = ctx.User.EsAdministrador() || cn.ExecuteScalar<bool>(
                "SELECT ISNULL(EditarTransferencias, 0) FROM flujo.Usuario WHERE UsuarioId=@id",
                new { id = ctx.User.UsuarioId() });
            if (!permitido)
                return Results.Json(new { mensaje = "No tiene el privilegio para editar transferencias." }, statusCode: 403);
            var error = ValidarTransferencia(t);
            if (error is not null) return Results.BadRequest(new { mensaje = error });

            var anterior = cn.QueryFirstOrDefault<string>(
                "SELECT CONCAT(Referencia, ' · ', Moneda, ' ', Monto, '; cuenta ', CuentaOrigenId, ' → cuenta ', CuentaDestinoId) FROM flujo.Transferencia WHERE TransferenciaId=@id",
                new { id = Id(id) });
            if (anterior is null) return Results.NotFound(new { mensaje = "Transferencia inexistente." });

            cn.Execute(
                """
                UPDATE flujo.Transferencia SET
                    Fecha=@Fecha, Referencia=@Referencia,
                    CompaniaOrigenId=@CompaniaOrigenId, CuentaOrigenId=@CuentaOrigenId,
                    CompaniaDestinoId=@CompaniaDestinoId, CuentaDestinoId=@CuentaDestinoId,
                    Moneda=@Moneda, Monto=@Monto, MonedaDestino=@MonedaDestino,
                    TipoCambioReferencia=@TipoCambioReferencia, Comentarios=@Comentarios
                WHERE TransferenciaId=@TransferenciaId
                """,
                new
                {
                    Fecha = DateTime.Parse(t.Fecha), t.Referencia,
                    CompaniaOrigenId = Id(t.CompaniaOrigenId), CuentaOrigenId = Id(t.CuentaOrigenId),
                    CompaniaDestinoId = Id(t.CompaniaDestinoId), CuentaDestinoId = Id(t.CuentaDestinoId),
                    t.Moneda, t.Monto, MonedaDestino = MonedaDestino(t),
                    TipoCambioReferencia = TipoCambioReferencia(t), t.Comentarios, TransferenciaId = Id(id),
                });

            Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Transferencias",
                t.Referencia, "Modificación", valorAnterior: anterior,
                valorNuevo: $"{t.Referencia} · {t.Moneda} {t.Monto}; cuenta {t.CuentaOrigenId} → cuenta {t.CuentaDestinoId}");
            return Results.Ok(new { mensaje = "Transferencia actualizada." });
        });

        g.MapDelete("/transferencias/{id}", (string id, HttpContext ctx, Db db) =>
        {
            if (!ctx.User.EsAdministrador()) return SoloAdministrador();
            using var cn = db.Abrir();
            var referencia = cn.QueryFirstOrDefault<string>(
                "SELECT Referencia FROM flujo.Transferencia WHERE TransferenciaId=@id", new { id = Id(id) });
            var filas = cn.Execute("DELETE FROM flujo.Transferencia WHERE TransferenciaId=@id", new { id = Id(id) });
            if (filas == 0) return Results.NotFound(new { mensaje = "Transferencia inexistente." });
            Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Transferencias",
                referencia ?? id, "Eliminación");
            return Results.Ok(new { mensaje = "Transferencia eliminada." });
        });

        /* ------------------------ Documentos por pagar ---------------------- */
        g.MapPost("/documentos-pagar", (NuevoDocumentoPorPagar d, HttpContext ctx, Db db) =>
        {
            if (!ctx.User.PuedeEditar()) return SinPermiso();
            using var cn = db.Abrir();
            if (cn.ExecuteScalar<int>(
                    "SELECT COUNT(1) FROM flujo.DocumentoPorPagar WHERE CompaniaId=@c AND Numero=@n AND Tipo=@t",
                    new { c = Id(d.CompaniaId), n = d.Numero, t = d.Tipo }) > 0)
                return Results.BadRequest(new { mensaje = "El documento ya fue registrado." });

            var id = cn.ExecuteScalar<int>(
                """
                INSERT INTO flujo.DocumentoPorPagar (CompaniaId, Proveedor, Numero, Tipo, Fecha, FechaVence, Moneda, Monto, Saldo, Notas)
                OUTPUT INSERTED.DocumentoPorPagarId
                VALUES (@CompaniaId, @Proveedor, @Numero, @Tipo, @Fecha, @FechaVence, @Moneda, @Monto, @Saldo, @Notas)
                """,
                new
                {
                    CompaniaId = Id(d.CompaniaId), d.Proveedor, d.Numero, d.Tipo,
                    Fecha = DateTime.Parse(d.Fecha),
                    FechaVence = string.IsNullOrWhiteSpace(d.FechaVence) ? (DateTime?)null : DateTime.Parse(d.FechaVence),
                    d.Moneda, d.Monto, d.Saldo, d.Notas,
                });

            Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Documentos por pagar",
                d.Numero, "Creación", valorNuevo: $"{d.Moneda} {d.Monto} (saldo {d.Saldo})");
            return Results.Ok(new { id = id.ToString() });
        });

        g.MapPut("/documentos-pagar/{id}", (string id, NuevoDocumentoPorPagar d, HttpContext ctx, Db db) =>
        {
            if (!ctx.User.PuedeEditar()) return SinPermiso();
            using var cn = db.Abrir();
            var filas = cn.Execute(
                """
                UPDATE flujo.DocumentoPorPagar
                SET CompaniaId=@CompaniaId, Proveedor=@Proveedor, Numero=@Numero, Tipo=@Tipo,
                    Fecha=@Fecha, FechaVence=@FechaVence, Moneda=@Moneda, Monto=@Monto,
                    Saldo=@Saldo, Notas=@Notas
                WHERE DocumentoPorPagarId=@Id
                """,
                new
                {
                    Id = Id(id), CompaniaId = Id(d.CompaniaId), d.Proveedor, d.Numero, d.Tipo,
                    Fecha = DateTime.Parse(d.Fecha),
                    FechaVence = string.IsNullOrWhiteSpace(d.FechaVence) ? (DateTime?)null : DateTime.Parse(d.FechaVence),
                    d.Moneda, d.Monto, d.Saldo, d.Notas,
                });
            if (filas == 0) return Results.NotFound(new { mensaje = "Documento inexistente." });
            Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Documentos por pagar",
                d.Numero, "Modificación", valorNuevo: $"{d.Moneda} {d.Monto} (saldo {d.Saldo})");
            return Results.Ok(new { mensaje = "Documento actualizado." });
        });

        g.MapDelete("/documentos-pagar/{id}", (string id, HttpContext ctx, Db db) =>
        {
            if (!ctx.User.EsAdministrador()) return SoloAdministrador();
            using var cn = db.Abrir();
            var numero = cn.QueryFirstOrDefault<string>(
                "SELECT Numero FROM flujo.DocumentoPorPagar WHERE DocumentoPorPagarId=@id", new { id = Id(id) });
            var filas = cn.Execute(
                "DELETE FROM flujo.DocumentoPorPagar WHERE DocumentoPorPagarId=@id", new { id = Id(id) });
            if (filas == 0) return Results.NotFound(new { mensaje = "Documento inexistente." });
            Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Documentos por pagar",
                numero ?? id, "Eliminación");
            return Results.Ok(new { mensaje = "Documento eliminado." });
        });

        g.MapPost("/documentos-pagar/marca-pago", (MarcaPagoDocumento m, HttpContext ctx, Db db, IConfiguration config) =>
        {
            if (!ctx.User.PuedeEditar()) return SinPermiso();
            if (string.IsNullOrWhiteSpace(m.Numero)) return Results.BadRequest(new { mensaje = "Documento inválido." });
            using var cn = db.Abrir();
            if (!MarcasPagoCashFlow.Disponible(cn) || !MarcasPagoCashFlow.ErogacionDisponible(cn))
                return Results.BadRequest(new { mensaje = "Ejecute los scripts SQL 27 y 30 para registrar el pago con su erogación." });
            var banco = 0;
            if (!int.TryParse(m.CompaniaId, out var compania) || (!m.SoloEstado && (!int.TryParse(m.BancoId, out banco)
                || string.IsNullOrWhiteSpace(m.NumeroTransferencia) || m.NumeroTransferencia.Trim().Length > 40))
                || m.Monto is null or <= 0 || m.Moneda is not ("USD" or "CRC") || !DateTime.TryParse(m.FechaPago, out var fecha))
                return Results.BadRequest(new { mensaje = "Indique cuenta bancaria, transferencia, fecha y monto válidos." });
            var alcance = Saas.AlcanceUsuario(cn, ctx.User.UsuarioId());
            if (alcance is not null && (!alcance.Companias.Contains(compania) || (!m.SoloEstado && !alcance.Bancos.Contains(banco)))) return SinPermiso();
            if (!m.SoloEstado && cn.ExecuteScalar<int>("SELECT COUNT(*) FROM flujo.CuentaBancaria WHERE CuentaBancariaId=@banco AND CompaniaId=@compania AND Activo=1", new { banco, compania }) != 1)
                return Results.BadRequest(new { mensaje = "La cuenta debe estar activa y pertenecer a la compañía del documento." });
            // Validar el documento en la fuente, no aceptar el saldo ni la identidad enviados por el navegador.
            DocumentoPorPagarDto? documento;
            if (int.TryParse(m.DocumentoId, out var interno))
                documento = cn.QueryFirstOrDefault<DocumentoPorPagarDto>("SELECT CAST(DocumentoPorPagarId AS NVARCHAR(20)) AS Id, CAST(CompaniaId AS NVARCHAR(20)) AS CompaniaId, Proveedor, Tipo, Numero, Moneda, Saldo FROM flujo.DocumentoPorPagar WHERE DocumentoPorPagarId=@interno AND CompaniaId=@compania AND Anulado=0", new { interno, compania });
            else
            {
                var modo = ReplicaPedidos.Lista(cn) ? cn.QueryFirstOrDefault<string>("SELECT Modo FROM flujo.ConexionErpCompania WHERE CompaniaId=@compania", new { compania }) : "directa";
                if (modo == "agente") documento = ReplicaDocumentos.DocumentosPagar(cn, compania).FirstOrDefault(d => d.Id == m.DocumentoId);
                else
                {
                    var cfg = Softland.Leer(cn);
                    if (cfg?.CompaniaId != compania) cfg = Softland.Leer(cn, Softland.Fuente2);
                    if (cfg is null || cfg.CompaniaId != compania)
                        return Results.BadRequest(new { mensaje = "No se pudo verificar el documento en la fuente de su compañía." });
                    documento = Softland.DocumentosPorPagar(cfg, config["Jwt:Llave"] ?? "", m.CompaniaId).FirstOrDefault(d => d.Id == m.DocumentoId);
                }
            }
            if (documento is null || documento.CompaniaId != m.CompaniaId || !string.Equals(documento.Proveedor.Trim(), m.Proveedor.Trim(), StringComparison.OrdinalIgnoreCase)
                || !string.Equals(documento.Numero.Trim(), m.Numero.Trim(), StringComparison.OrdinalIgnoreCase) || !string.Equals(documento.Tipo.Trim(), m.Tipo.Trim(), StringComparison.OrdinalIgnoreCase)
                || documento.Moneda != m.Moneda || documento.Saldo <= 0 || Math.Abs(documento.Saldo - m.Monto.Value) > 0.005m)
                return Results.BadRequest(new { mensaje = "El documento o su saldo cambió. Actualice la lista antes de registrar el pago completo." });
            using var tx = cn.BeginTransaction();
            // Bloqueo por compañía serializa doble clic y solicitudes simultáneas, incluso sin marca previa.
            cn.ExecuteScalar<int>("SELECT CompaniaId FROM flujo.Compania WITH (UPDLOCK, HOLDLOCK) WHERE CompaniaId=@compania", new { compania }, tx);
            var vinculada = MarcasPagoCashFlow.Vinculada(cn, m, tx);
            if (m.SoloEstado)
            {
                if (vinculada is not null)
                    return Results.BadRequest(new { mensaje = "El documento tiene una erogación vinculada. Use Pago del documento para modificarla o revertirla." });
                if (documento.Proveedor.Length > 150)
                    return Results.BadRequest(new { mensaje = "El proveedor admite 150 caracteres." });
                MarcasPagoCashFlow.Marcar(cn, m with { Nota = null }, ctx.User.NombreUsuario(), null, tx);
                Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Documentos por pagar",
                    documento.Numero, "Modificación", valorNuevo: "Pagado (Cash Flow), sin erogación", tx: tx);
                tx.Commit();
                return Results.Ok(new { mensaje = "Estado actualizado sin registrar erogación." });
            }
            if (vinculada is not null && cn.ExecuteScalar<decimal>("SELECT Monto FROM flujo.Erogacion WHERE ErogacionId=@vinculada", new { vinculada }, tx) != documento.Saldo)
                return Results.BadRequest(new { mensaje = "El saldo de origen cambió después del pago. Revise el registro antes de editarlo." });
            if (documento.Proveedor.Length > 150 || (m.Nota?.Length ?? 0) > 500)
                return Results.BadRequest(new { mensaje = "El proveedor admite 150 caracteres y la nota 500." });
            if (vinculada is not null && !ctx.User.EsAdministrador() && !cn.ExecuteScalar<bool>("SELECT ISNULL(EditarErogaciones,0) FROM flujo.Usuario WHERE UsuarioId=@id", new { id = ctx.User.UsuarioId() }, tx)) return SinPermiso();
            var referencia = m.NumeroTransferencia!.Trim();
            if (cn.ExecuteScalar<int>("SELECT COUNT(*) FROM flujo.Erogacion WITH (UPDLOCK, HOLDLOCK) WHERE CompaniaId=@compania AND NumeroTransferencia=@referencia AND (@vinculada IS NULL OR ErogacionId<>@vinculada)", new { compania, referencia, vinculada }, tx) > 0)
                return Results.BadRequest(new { mensaje = "La transferencia ya existe. Use una referencia distinta o agregue un sufijo." });
            var proveedor = Db.ObtenerProveedor(cn, documento.Proveedor, tx);
            var valores = new { compania, banco, referencia, proveedor, fecha, moneda = documento.Moneda, monto = documento.Saldo, nota = m.Nota, numero = documento.Numero,
                documentoId = int.TryParse(documento.Id, out var docId) ? (int?)docId : null, vinculada };
            var erogacion = vinculada ?? cn.ExecuteScalar<int>("INSERT INTO flujo.Erogacion (CompaniaId,CuentaBancariaId,NumeroTransferencia,ProveedorId,Fecha,Moneda,Monto,Notas,DocumentoPorPagarId,DocumentoPagoNumero) OUTPUT INSERTED.ErogacionId VALUES (@compania,@banco,@referencia,@proveedor,@fecha,@moneda,@monto,@nota,@documentoId,@numero)", valores, tx);
            if (vinculada is not null)
                cn.Execute("UPDATE flujo.Erogacion SET CuentaBancariaId=@banco, NumeroTransferencia=@referencia, Fecha=@fecha, Notas=@nota WHERE ErogacionId=@vinculada AND CompaniaId=@compania", valores, tx);
            // No rebajar el documento interno: la marca establece saldo cero y conserva el saldo para revertir.
            MarcasPagoCashFlow.Marcar(cn, m, ctx.User.NombreUsuario(), erogacion, tx);
            Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Erogaciones", referencia,
                vinculada is null ? "Creación" : "Modificación", valorNuevo: $"{documento.Moneda} {documento.Saldo}; documento {m.Numero}", tx: tx);
            Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Documentos por pagar",
                m.Numero, "Modificación", valorNuevo: $"Pagado (Cash Flow) {m.FechaPago}; erogación {erogacion}".Trim(), tx: tx);
            tx.Commit();
            return Results.Ok(new { mensaje = "Documento marcado como pagado." });
        });

        g.MapPost("/documentos-pagar/desmarcar-pago", (MarcaPagoDocumento m, HttpContext ctx, Db db) =>
        {
            if (!ctx.User.PuedeEditar()) return SinPermiso();
            using var cn = db.Abrir();
            if (!MarcasPagoCashFlow.Disponible(cn)) return Results.Ok(new { mensaje = "Sin marcas." });
            var tieneErogacion = MarcasPagoCashFlow.ErogacionDisponible(cn);
            using var tx = cn.BeginTransaction();
            cn.ExecuteScalar<int>("SELECT CompaniaId FROM flujo.Compania WITH (UPDLOCK, HOLDLOCK) WHERE CompaniaId=@id", new { id = Id(m.CompaniaId) }, tx);
            var vinculada = tieneErogacion ? MarcasPagoCashFlow.Vinculada(cn, m, tx) : null;
            if (m.SoloEstado && vinculada is not null)
                return Results.BadRequest(new { mensaje = "El documento tiene una erogación vinculada. Use Pago del documento para revertirla." });
            if (vinculada is not null && !ctx.User.EsAdministrador()) return SoloAdministrador();
            MarcasPagoCashFlow.Quitar(cn, m, tx);
            if (vinculada is not null)
            {
                cn.Execute("DELETE FROM flujo.Erogacion WHERE ErogacionId=@vinculada AND CompaniaId=@compania", new { vinculada, compania = Id(m.CompaniaId) }, tx);
                Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Erogaciones", vinculada.Value.ToString(), "Eliminación", valorNuevo: $"Pago revertido del documento {m.Numero}", tx: tx);
            }
            Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Documentos por pagar",
                m.Numero ?? "", "Modificación", valorNuevo: "Se quitó la marca Pagado (Cash Flow)", tx: tx);
            tx.Commit();
            return Results.Ok(new { mensaje = "Marca de pago retirada." });
        });

        g.MapPost("/facturas/marca-saldada", (MarcaSaldadaFactura m, HttpContext ctx, Db db) =>
        {
            if (!ctx.User.PuedeEditar()) return SinPermiso();
            if (string.IsNullOrWhiteSpace(m.Numero)) return Results.BadRequest(new { mensaje = "Factura inválida." });
            using var cn = db.Abrir();
            if (!MarcasFacturaCashFlow.Disponible(cn))
                return Results.BadRequest(new { mensaje = "Ejecute el script SQL 28 para habilitar la marca de saldada." });
            MarcasFacturaCashFlow.Marcar(cn, m, ctx.User.NombreUsuario());
            Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Facturas por cobrar",
                m.Numero, "Modificación", valorNuevo: $"Saldada / N/C (Cash Flow) {m.Fecha} {m.Nota}".Trim());
            return Results.Ok(new { mensaje = "Factura marcada como saldada." });
        });

        g.MapPost("/facturas/desmarcar-saldada", (MarcaSaldadaFactura m, HttpContext ctx, Db db) =>
        {
            if (!ctx.User.PuedeEditar()) return SinPermiso();
            using var cn = db.Abrir();
            if (!MarcasFacturaCashFlow.Disponible(cn)) return Results.Ok(new { mensaje = "Sin marcas." });
            MarcasFacturaCashFlow.Quitar(cn, m);
            Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Facturas por cobrar",
                m.Numero, "Modificación", valorNuevo: "Se quitó la marca Saldada / N/C (Cash Flow)");
            return Results.Ok(new { mensaje = "Marca retirada." });
        });

        /* ----------------------- Documentos por cobrar ---------------------- */
        g.MapPost("/documentos-cobrar", (NuevoDocumentoPorCobrar d, HttpContext ctx, Db db) =>
        {
            if (!ctx.User.PuedeEditar()) return SinPermiso();
            using var cn = db.Abrir();
            if (cn.ExecuteScalar<int>(
                    "SELECT COUNT(1) FROM flujo.DocumentoPorCobrar WHERE CompaniaId=@c AND Numero=@n AND Tipo=@t",
                    new { c = Id(d.CompaniaId), n = d.Numero, t = d.Tipo }) > 0)
                return Results.BadRequest(new { mensaje = "El documento ya fue registrado." });

            var id = cn.ExecuteScalar<int>(
                """
                INSERT INTO flujo.DocumentoPorCobrar (CompaniaId, Cliente, Numero, Tipo, Fecha, FechaVence, Moneda, Monto, Saldo, Notas)
                OUTPUT INSERTED.DocumentoPorCobrarId
                VALUES (@CompaniaId, @Cliente, @Numero, @Tipo, @Fecha, @FechaVence, @Moneda, @Monto, @Saldo, @Notas)
                """,
                new
                {
                    CompaniaId = Id(d.CompaniaId), d.Cliente, d.Numero, d.Tipo,
                    Fecha = DateTime.Parse(d.Fecha),
                    FechaVence = string.IsNullOrWhiteSpace(d.FechaVence) ? (DateTime?)null : DateTime.Parse(d.FechaVence),
                    d.Moneda, d.Monto, d.Saldo, d.Notas,
                });

            Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Documentos por cobrar",
                d.Numero, "Creación", valorNuevo: $"{d.Moneda} {d.Monto} (saldo {d.Saldo})");
            return Results.Ok(new { id = id.ToString() });
        });

        g.MapPut("/documentos-cobrar/{id}", (string id, NuevoDocumentoPorCobrar d, HttpContext ctx, Db db) =>
        {
            if (!ctx.User.PuedeEditar()) return SinPermiso();
            using var cn = db.Abrir();
            var filas = cn.Execute(
                """
                UPDATE flujo.DocumentoPorCobrar
                SET CompaniaId=@CompaniaId, Cliente=@Cliente, Numero=@Numero, Tipo=@Tipo,
                    Fecha=@Fecha, FechaVence=@FechaVence, Moneda=@Moneda, Monto=@Monto,
                    Saldo=@Saldo, Notas=@Notas
                WHERE DocumentoPorCobrarId=@Id
                """,
                new
                {
                    Id = Id(id), CompaniaId = Id(d.CompaniaId), d.Cliente, d.Numero, d.Tipo,
                    Fecha = DateTime.Parse(d.Fecha),
                    FechaVence = string.IsNullOrWhiteSpace(d.FechaVence) ? (DateTime?)null : DateTime.Parse(d.FechaVence),
                    d.Moneda, d.Monto, d.Saldo, d.Notas,
                });
            if (filas == 0) return Results.NotFound(new { mensaje = "Documento inexistente." });
            Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Documentos por cobrar",
                d.Numero, "Modificación", valorNuevo: $"{d.Moneda} {d.Monto} (saldo {d.Saldo})");
            return Results.Ok(new { mensaje = "Documento actualizado." });
        });

        g.MapDelete("/documentos-cobrar/{id}", (string id, HttpContext ctx, Db db) =>
        {
            if (!ctx.User.EsAdministrador()) return SoloAdministrador();
            using var cn = db.Abrir();
            var numero = cn.QueryFirstOrDefault<string>(
                "SELECT Numero FROM flujo.DocumentoPorCobrar WHERE DocumentoPorCobrarId=@id", new { id = Id(id) });
            var filas = cn.Execute(
                "DELETE FROM flujo.DocumentoPorCobrar WHERE DocumentoPorCobrarId=@id", new { id = Id(id) });
            if (filas == 0) return Results.NotFound(new { mensaje = "Documento inexistente." });
            Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Documentos por cobrar",
                numero ?? id, "Eliminación");
            return Results.Ok(new { mensaje = "Documento eliminado." });
        });

        /* ----------------------------- Contratos ---------------------------- */
        g.MapPost("/contratos", (NuevoContrato c, HttpContext ctx, Db db) =>
        {
            if (!ctx.User.PuedeEditar()) return SinPermiso();
            using var cn = db.Abrir();
            var clienteId = Db.ObtenerCliente(cn, c.Cliente);
            var id = cn.ExecuteScalar<int>(
                """
                INSERT INTO flujo.Contrato (CompaniaId, Numero, ClienteId, Periodicidad, ProximaFacturacion, PlazoDias, Moneda, Monto, Facturado, Estado, Notas)
                OUTPUT INSERTED.ContratoId
                VALUES (@CompaniaId, @Numero, @ClienteId, @Periodicidad, @ProximaFacturacion, @PlazoDias, @Moneda, @Monto, @Facturado, @Estado, @Notas)
                """,
                new
                {
                    CompaniaId = Id(c.CompaniaId), c.Numero, ClienteId = clienteId, c.Periodicidad,
                    ProximaFacturacion = DateTime.Parse(c.ProximaFacturacion), c.PlazoDias, c.Moneda,
                    c.Monto, c.Facturado, c.Estado, c.Notas,
                });
            Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Contratos", c.Numero, "Creación");
            return Results.Ok(new { id = id.ToString() });
        });

        g.MapPut("/contratos/{id}", (string id, CambioContrato c, HttpContext ctx, Db db) =>
        {
            if (!ctx.User.PuedeEditar()) return SinPermiso();
            using var cn = db.Abrir();
            var filas = cn.Execute(
                """
                UPDATE flujo.Contrato SET
                    Periodicidad = ISNULL(@Periodicidad, Periodicidad),
                    ProximaFacturacion = ISNULL(@ProximaFacturacion, ProximaFacturacion),
                    PlazoDias = ISNULL(@PlazoDias, PlazoDias),
                    Moneda = ISNULL(@Moneda, Moneda),
                    Monto = ISNULL(@Monto, Monto),
                    Facturado = ISNULL(@Facturado, Facturado),
                    Estado = ISNULL(@Estado, Estado),
                    Notas = ISNULL(@Notas, Notas)
                WHERE ContratoId = @id
                """,
                new
                {
                    id = Id(id), c.Periodicidad,
                    ProximaFacturacion = c.ProximaFacturacion is null ? (DateTime?)null : DateTime.Parse(c.ProximaFacturacion),
                    c.PlazoDias, c.Moneda, c.Monto, c.Facturado, c.Estado, c.Notas,
                });
            if (filas == 0) return Results.NotFound(new { mensaje = "Contrato inexistente." });
            Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Contratos", id, "Modificación",
                valorNuevo: System.Text.Json.JsonSerializer.Serialize(c));
            return Results.Ok(new { mensaje = "Contrato actualizado." });
        });

        g.MapDelete("/contratos/{id}", (string id, HttpContext ctx, Db db) =>
        {
            if (!ctx.User.EsAdministrador()) return SoloAdministrador();
            using var cn = db.Abrir();
            var filas = cn.Execute("DELETE FROM flujo.Contrato WHERE ContratoId=@id", new { id = Id(id) });
            if (filas == 0) return Results.NotFound(new { mensaje = "Contrato inexistente." });
            Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Contratos", id, "Eliminación");
            return Results.Ok(new { mensaje = "Contrato eliminado." });
        });

        /* ------------------------------ Pedidos ----------------------------- */
        g.MapPost("/pedidos", (NuevoPedido p, HttpContext ctx, Db db) =>
        {
            if (!ctx.User.PuedeEditar()) return SinPermiso();
            using var cn = db.Abrir();
            var clienteId = Db.ObtenerCliente(cn, p.Cliente);
            var id = cn.ExecuteScalar<int>(
                """
                INSERT INTO flujo.Pedido (CompaniaId, Numero, ClienteId, FechaCreacion, PlazoDias, Moneda, Monto, Estado)
                OUTPUT INSERTED.PedidoId
                VALUES (@CompaniaId, @Numero, @ClienteId, @FechaCreacion, @PlazoDias, @Moneda, @Monto, @Estado)
                """,
                new
                {
                    CompaniaId = Id(p.CompaniaId), p.Numero, ClienteId = clienteId,
                    FechaCreacion = DateTime.Parse(p.FechaCreacion), p.PlazoDias, p.Moneda, p.Monto, p.Estado,
                });
            Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Pedidos", p.Numero, "Creación");
            return Results.Ok(new { id = id.ToString() });
        });

        g.MapPut("/pedidos/{id}", (string id, CambioPedido p, HttpContext ctx, Db db, IConfiguration config) =>
        {
            if (!ctx.User.PuedeEditar()) return SinPermiso();
            using var cn = db.Abrir();

            // Pedido de SoftlandERP: solo se admite el paso a Facturado y se refleja en el ERP.
            if (id.StartsWith(ReplicaPedidos.Prefijo, StringComparison.Ordinal))
                return Results.BadRequest(new { mensaje = "Los pedidos por agente son de solo lectura en la Fase 3; facture en Softland y sincronice." });
            if (id.StartsWith(Softland.PrefijoId, StringComparison.Ordinal))
            {
                var numero = id[Softland.PrefijoId.Length..];
                if (!string.Equals(p.Estado, "Facturado", StringComparison.OrdinalIgnoreCase))
                    return Results.BadRequest(new { mensaje = "Los pedidos de SoftlandERP solo pueden pasar a Facturado desde esta aplicación." });
                var cfg = Softland.Leer(cn);
                if (cfg is null) return Results.BadRequest(new { mensaje = "No hay credenciales de SoftlandERP registradas." });
                int afectados;
                try { afectados = Softland.MarcarFacturado(cfg, config["Jwt:Llave"] ?? "", numero); }
                catch (Exception ex) { return Results.Json(new { mensaje = "SoftlandERP: " + ex.Message }, statusCode: 502); }
                if (afectados == 0) return Results.NotFound(new { mensaje = "El pedido no existe en SoftlandERP o ya no está en estado Normal." });
                Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Pedidos", numero, "Modificación",
                    "SoftlandERP: N (Normal)", "SoftlandERP: F (Facturado)");
                return Results.Ok(new { mensaje = "Pedido facturado en SoftlandERP." });
            }

            var filas = cn.Execute(
                """
                UPDATE flujo.Pedido SET
                    PlazoDias = ISNULL(@PlazoDias, PlazoDias),
                    Monto = ISNULL(@Monto, Monto),
                    Moneda = ISNULL(@Moneda, Moneda),
                    Estado = ISNULL(@Estado, Estado)
                WHERE PedidoId = @id
                """,
                new { id = Id(id), p.PlazoDias, p.Monto, p.Moneda, p.Estado });
            if (filas == 0) return Results.NotFound(new { mensaje = "Pedido inexistente." });
            Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Pedidos", id, "Modificación",
                valorNuevo: System.Text.Json.JsonSerializer.Serialize(p));
            return Results.Ok(new { mensaje = "Pedido actualizado." });
        });

        g.MapDelete("/pedidos/{id}", (string id, HttpContext ctx, Db db) =>
        {
            if (!ctx.User.EsAdministrador()) return SoloAdministrador();
            if (id.StartsWith(Softland.PrefijoId, StringComparison.Ordinal))
                return Results.BadRequest(new { mensaje = "Los pedidos de SoftlandERP no se eliminan desde esta aplicación." });
            using var cn = db.Abrir();
            var filas = cn.Execute("DELETE FROM flujo.Pedido WHERE PedidoId=@id", new { id = Id(id) });
            if (filas == 0) return Results.NotFound(new { mensaje = "Pedido inexistente." });
            Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Pedidos", id, "Eliminación");
            return Results.Ok(new { mensaje = "Pedido eliminado." });
        });

        /* -------------------- Cuentas bancarias (catálogo) ------------------- */
        g.MapPost("/bancos", (NuevoBanco b, HttpContext ctx, Db db) =>
        {
            if (!ctx.User.EsAdministrador() && !PuedeEditarCatalogos(ctx, db)) return SinPermiso();
            using var cn = db.Abrir();
            var id = cn.ExecuteScalar<int>(
                """
                INSERT INTO flujo.CuentaBancaria (CompaniaId, Nombre, SaldoInicialUSD, SaldoInicialCRC, Activo)
                OUTPUT INSERTED.CuentaBancariaId
                VALUES (@CompaniaId, @Nombre, @SaldoInicialUSD, @SaldoInicialCRC, @Activo)
                """,
                new { CompaniaId = Id(b.CompaniaId), b.Nombre, b.SaldoInicialUSD, b.SaldoInicialCRC, b.Activo });
            Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Catálogos", b.Nombre, "Creación");
            return Results.Ok(new { id = id.ToString() });
        });

        g.MapPut("/bancos/{id}", (string id, CambioBanco b, HttpContext ctx, Db db) =>
        {
            if (!ctx.User.EsAdministrador() && !PuedeEditarCatalogos(ctx, db)) return SinPermiso();
            using var cn = db.Abrir();
            var filas = cn.Execute(
                """
                UPDATE flujo.CuentaBancaria SET
                    Nombre = ISNULL(@Nombre, Nombre),
                    SaldoInicialUSD = ISNULL(@SaldoInicialUSD, SaldoInicialUSD),
                    SaldoInicialCRC = ISNULL(@SaldoInicialCRC, SaldoInicialCRC),
                    Activo = ISNULL(@Activo, Activo)
                WHERE CuentaBancariaId = @id
                """,
                new { id = Id(id), b.Nombre, b.SaldoInicialUSD, b.SaldoInicialCRC, b.Activo });
            if (filas == 0) return Results.NotFound(new { mensaje = "Cuenta inexistente." });
            Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Catálogos", id, "Modificación",
                valorNuevo: System.Text.Json.JsonSerializer.Serialize(b));
            return Results.Ok(new { mensaje = "Cuenta actualizada." });
        });

        /* --------------------------- Tipo de cambio -------------------------- */
        g.MapPost("/tipos-cambio", (NuevoTipoCambio t, HttpContext ctx, Db db) =>
        {
            if (!ctx.User.EsAdministrador()) return SinPermiso();
            if (t.Valor <= 0) return Results.BadRequest(new { mensaje = "El tipo de cambio debe ser mayor que cero." });
            using var cn = db.Abrir();
            var anterior = cn.ExecuteScalar<decimal?>(
                "SELECT TOP 1 Valor FROM flujo.TipoCambio ORDER BY VigenteDesde DESC, TipoCambioId DESC");
            var id = cn.ExecuteScalar<int>(
                """
                INSERT INTO flujo.TipoCambio (Valor, VigenteDesde, UsuarioId, Nota)
                OUTPUT INSERTED.TipoCambioId VALUES (@valor, SYSUTCDATETIME(), @usuarioId, @nota)
                """,
                new { valor = t.Valor, usuarioId = ctx.User.UsuarioId(), nota = string.IsNullOrWhiteSpace(t.Nota) ? null : t.Nota!.Trim() });
            var detalle = string.IsNullOrWhiteSpace(t.Nota)
                ? t.Valor.ToString()
                : $"{t.Valor} ({t.Nota!.Trim()})";
            Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Parámetros", "Tipo de cambio",
                "Modificación", anterior?.ToString(), detalle);
            return Results.Ok(new { id = id.ToString() });
        });

        /* ------------------------ Parámetros generales ----------------------- */
        g.MapPut("/parametros/{clave}", (string clave, CambioParametro p, HttpContext ctx, Db db) =>
        {
            // Incluye a los Súper Administradores, que siempre tienen perfil administrador.
            if (!PasskeyEndpoints.PuedeConfigurar(ctx.User)) return SinPermiso();
            if (string.IsNullOrWhiteSpace(clave) || clave.Length > 60)
                return Results.BadRequest(new { mensaje = "Clave de parámetro inválida." });
            var valor = (p.Valor ?? "").Trim();
            if (clave == PasskeyEndpoints.Parametro && valor is not ("0" or "1"))
                return Results.BadRequest(new { mensaje = "Passkeys solo admite los valores 0 (deshabilitado) o 1 (habilitado)." });
            var maximo = clave == PlantillaEstadoCuenta.ClaveCuerpo ? PlantillaEstadoCuenta.MaxCuerpo : 200;
            if (valor.Length > maximo)
                return Results.BadRequest(new { mensaje = $"El valor del parámetro no puede exceder {maximo} caracteres." });
            using var cn = db.Abrir();
            if (Saas.EsClaveDeEmpresa(clave)) return Results.BadRequest(new { mensaje = "Clave de parámetro inválida." });
            var claveVista = clave;
            clave = Saas.ClaveParametro(Saas.Secundaria(cn), clave);
            if (clave.Length > 60) return Results.BadRequest(new { mensaje = "Clave de parámetro inválida." });
            var anterior = cn.ExecuteScalar<string?>(
                "SELECT Valor FROM flujo.Parametro WHERE Clave = @clave", new { clave });
            cn.Execute(
                """
                MERGE flujo.Parametro AS destino
                USING (SELECT @clave AS Clave) AS origen ON destino.Clave = origen.Clave
                WHEN MATCHED THEN
                    UPDATE SET Valor = @valor, Actualizado = SYSUTCDATETIME(), UsuarioId = @usuarioId
                WHEN NOT MATCHED THEN
                    INSERT (Clave, Valor, UsuarioId) VALUES (@clave, @valor, @usuarioId);
                """,
                new { clave, valor, usuarioId = ctx.User.UsuarioId() });
            Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Parámetros", claveVista,
                "Modificación", anterior, valor);
            return Results.Ok(new { mensaje = "Parámetro actualizado." });
        });

        /* ------------------ Preferencias personales por usuario ---------------- */
        g.MapPut("/preferencias/{clave}", (string clave, CambioParametro p, HttpContext ctx, Db db) =>
        {
            if (string.IsNullOrWhiteSpace(clave) || clave.Length > 60)
                return Results.BadRequest(new { mensaje = "Clave de preferencia inválida." });
            var valor = (p.Valor ?? "").Trim();
            if (valor.Length > 1_000_000)
                return Results.BadRequest(new { mensaje = "El valor de la preferencia es demasiado largo." });
            using var cn = db.Abrir();
            cn.Execute(
                """
                MERGE flujo.PreferenciaUsuario AS destino
                USING (SELECT @usuarioId AS UsuarioId, @clave AS Clave) AS origen
                    ON destino.UsuarioId = origen.UsuarioId AND destino.Clave = origen.Clave
                WHEN MATCHED THEN
                    UPDATE SET Valor = @valor, Actualizado = SYSUTCDATETIME()
                WHEN NOT MATCHED THEN
                    INSERT (UsuarioId, Clave, Valor) VALUES (@usuarioId, @clave, @valor);
                """,
                new { usuarioId = ctx.User.UsuarioId(), clave, valor });
            return Results.Ok(new { mensaje = "Preferencia guardada." });
        });

        /* --------- Histórico de contratos por facturar (meses cerrados) -------- */
        // Tabla dedicada flujo.ContratoMesHistorico: la lista activa se mantiene
        // pequeña y el histórico se consulta aparte, sin afectar el rendimiento.
        g.MapGet("/contratos-mes-historico", (HttpContext ctx, Db db) =>
        {
            using var cn = db.Abrir();
            var alcance = Saas.AlcanceUsuario(cn, ctx.User.UsuarioId());
            var filas = cn.Query<ContratoMesHistoricoDto>(
                """
                SELECT Mes, CONVERT(CHAR(10), ArchivadoEn, 23) AS ArchivadoEn,
                       ContratoId, CompaniaId, Numero, Cliente, Periodicidad,
                       CONVERT(CHAR(10), Fecha, 23) AS Fecha,
                       Moneda, Monto, Pagado, Documento
                FROM flujo.ContratoMesHistorico
                WHERE @todas = 1 OR CompaniaId IN @companias
                ORDER BY Mes DESC, Fecha, Numero
                """, new { todas = alcance is null ? 1 : 0, companias = alcance?.Companias.Select(c => c.ToString()).ToArray() ?? [] });
            return Results.Ok(filas);
        });

        g.MapPost("/contratos-mes-historico", (ArchivoContratosMes a, HttpContext ctx, Db db) =>
        {
            var mes = (a.Mes ?? "").Trim();
            if (mes.Length != 7) return Results.BadRequest(new { mensaje = "Mes inválido (formato AAAA-MM)." });
            var lineas = a.Lineas ?? [];
            using var cn = db.Abrir();
            var alcance = Saas.AlcanceUsuario(cn, ctx.User.UsuarioId());
            // Cada empresa solo archiva y reemplaza las líneas de sus propias compañías.
            if (alcance is not null)
                lineas = lineas.Where(l => int.TryParse(l.CompaniaId, out var c) && alcance.Companias.Contains(c)).ToList();
            var archivadoEn = string.IsNullOrWhiteSpace(a.ArchivadoEn)
                ? DateTime.UtcNow.ToString("yyyy-MM-dd")
                : a.ArchivadoEn!.Trim();

            using var tx = cn.BeginTransaction();
            // Se reemplaza el mes completo para que reintentos no dupliquen filas.
            cn.Execute("DELETE FROM flujo.ContratoMesHistorico WHERE Mes = @mes AND (@todas = 1 OR CompaniaId IN @companias)",
                new { mes, todas = alcance is null ? 1 : 0, companias = alcance?.Companias.Select(c => c.ToString()).ToArray() ?? [] }, tx);
            foreach (var l in lineas)
            {
                cn.Execute(
                    """
                    INSERT INTO flujo.ContratoMesHistorico
                        (Mes, ArchivadoEn, ContratoId, CompaniaId, Numero, Cliente,
                         Periodicidad, Fecha, Moneda, Monto, Pagado, Documento)
                    VALUES (@mes, @archivadoEn, @contratoId, @companiaId, @numero, @cliente,
                            @periodicidad, @fecha, @moneda, @monto, @pagado, @documento)
                    """,
                    new
                    {
                        mes,
                        archivadoEn,
                        contratoId = l.ContratoId,
                        companiaId = l.CompaniaId,
                        numero = l.Numero,
                        cliente = l.Cliente,
                        periodicidad = l.Periodicidad,
                        fecha = l.Fecha,
                        moneda = l.Moneda,
                        monto = l.Monto,
                        pagado = l.Pagado,
                        documento = l.Documento,
                    }, tx);
            }
            // Depuración: se conservan los últimos 24 meses archivados.
            cn.Execute(
                """
                DELETE FROM flujo.ContratoMesHistorico
                WHERE Mes NOT IN (SELECT TOP (24) Mes FROM flujo.ContratoMesHistorico GROUP BY Mes ORDER BY Mes DESC)
                """, transaction: tx);
            Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Contratos",
                $"Histórico {mes}", "Modificación", null, $"Archivado: {lineas.Count} líneas", tx);
            tx.Commit();
            return Results.Ok(new { mensaje = "Mes archivado en el histórico.", lineas = lineas.Count });
        });



        /* ----------------------- Fuente externa: SoftlandERP ------------------ */
        g.MapGet("/pedidos/{id}/lineas", (string id, Db db, IConfiguration config) =>
        {
            if (id.StartsWith(ReplicaPedidos.Prefijo, StringComparison.Ordinal))
            {
                var partes = id[ReplicaPedidos.Prefijo.Length..].Split(':', 2);
                if (partes.Length != 2 || !int.TryParse(partes[0], out var compania)) return Results.BadRequest();
                using var replicaCn = db.Abrir();
                if (!ReplicaPedidos.Lista(replicaCn)) return Results.NotFound();
                if (!ReplicaPedidos.Conexiones(replicaCn).Any(x => x.CompaniaId == compania && x.Modo == "agente")) return Results.NotFound();
                var fila = ReplicaPedidos.Leer(replicaCn, compania).FirstOrDefault(x => x.Pedido.Id == id);
                return fila is null ? Results.NotFound() : Results.Ok(fila.Detalle);
            }
            if (!id.StartsWith(Softland.PrefijoId, StringComparison.Ordinal))
                return Results.Ok(Array.Empty<LineaPedidoDto>());
            using var cn = db.Abrir();
            var cfg = Softland.Leer(cn);
            if (cfg is null) return Results.BadRequest(new { mensaje = "No hay credenciales de SoftlandERP registradas." });
            try
            {
                return Results.Ok(Softland.Lineas(cfg, config["Jwt:Llave"] ?? "", id[Softland.PrefijoId.Length..]));
            }
            catch (Exception ex)
            {
                return Results.Json(new { mensaje = "SoftlandERP: " + ex.Message }, statusCode: 502);
            }
        });

        g.MapGet("/contratos/{id}/lineas", (string id, Db db, IConfiguration config) =>
        {
            const string prefijo = Softland.PrefijoId + "ct-";
            if (!id.StartsWith(prefijo, StringComparison.Ordinal))
                return Results.Ok(Array.Empty<LineaContratoDto>());
            using var cn = db.Abrir();
            foreach (var c in ReplicaDocumentos.Lista(cn) ? ReplicaDocumentos.CompaniasAgente(cn) : [])
                if (ReplicaDocumentos.Contratos(cn, c).FirstOrDefault(f => f.Contrato.Id == id) is { } replica)
                    return Results.Ok(replica.Detalle);
            var cfg = Softland.Leer(cn);
            if (cfg is null) return Results.BadRequest(new { mensaje = "No hay credenciales de SoftlandERP registradas." });
            try
            {
                return Results.Ok(Softland.LineasContrato(cfg, config["Jwt:Llave"] ?? "", id[prefijo.Length..]));
            }
            catch (Exception ex)
            {
                return Results.Json(new { mensaje = "SoftlandERP: " + ex.Message }, statusCode: 502);
            }
        });

        g.MapGet("/facturas/{id}/lineas", (string id, Db db, IConfiguration config) =>
        {
            if (!id.StartsWith(Softland.PrefijoId, StringComparison.Ordinal))
                return Results.Ok(Array.Empty<LineaFacturaDto>());
            using var cn = db.Abrir();
            foreach (var c in ReplicaDocumentos.Lista(cn) ? ReplicaDocumentos.CompaniasAgente(cn) : [])
                if (ReplicaDocumentos.Facturas(cn, c).FirstOrDefault(f => f.Factura.Id == id) is { } replica)
                    return replica.Detalle is { } detalle ? Results.Ok(detalle)
                        : Results.Json(new { mensaje = "El detalle de facturas antiguas y canceladas no se replica; consulte Softland." }, statusCode: 404);
            var cfg = Softland.Leer(cn);
            if (cfg is null) return Results.BadRequest(new { mensaje = "No hay credenciales de SoftlandERP registradas." });
            try
            {
                return Results.Ok(Softland.LineasFactura(cfg, config["Jwt:Llave"] ?? "", id[Softland.PrefijoId.Length..]));
            }
            catch (Exception ex)
            {
                return Results.Json(new { mensaje = "SoftlandERP: " + ex.Message }, statusCode: 502);
            }
        });

        // {fuente} admite "softland" (conexión 1) y "softland2" (conexión 2).
        g.MapGet("/fuentes-externas/{fuente}", (string fuente, HttpContext ctx, Db db) =>
        {
            if (!ctx.User.EsAdministrador()) return SinPermiso();
            var nombre = Softland.NombreFuente(fuente);
            if (nombre is null) return Results.NotFound(new { mensaje = "Fuente externa desconocida." });
            using var cn = db.Abrir();
            var c = Softland.Leer(cn, nombre);
            return Results.Ok(c is null
                ? new FuenteExternaDto(nombre, "", "", "", "", false, null, true)
                : new FuenteExternaDto(nombre, c.Servidor, c.BaseDatos, c.Esquema, c.Usuario,
                    !string.IsNullOrEmpty(c.ClaveCifrada), c.CompaniaId?.ToString(), c.Encriptar));
        });

        static ConfigSoftland Combinar(ConfigSoftland? actual, CambioFuenteExterna f, string secreto)
        {
            var clave = f.Clave is null ? (actual?.ClaveCifrada ?? "")
                : f.Clave.Length == 0 ? "" : Softland.Cifrar(f.Clave, secreto);
            return new ConfigSoftland
            {
                Servidor = f.Servidor.Trim(),
                BaseDatos = f.BaseDatos.Trim(),
                Esquema = f.Esquema.Trim(),
                Usuario = (f.Usuario ?? "").Trim(),
                ClaveCifrada = clave,
                CompaniaId = int.TryParse(f.CompaniaId, out var cid) ? cid : actual?.CompaniaId,
                Encriptar = f.Encriptar ?? actual?.Encriptar ?? true,
            };
        }

        g.MapPut("/fuentes-externas/{fuente}", (string fuente, CambioFuenteExterna f, HttpContext ctx, Db db, IConfiguration config) =>
        {
            if (!ctx.User.EsAdministrador()) return SinPermiso();
            var nombre = Softland.NombreFuente(fuente);
            if (nombre is null) return Results.NotFound(new { mensaje = "Fuente externa desconocida." });
            if (string.IsNullOrWhiteSpace(f.Servidor) || string.IsNullOrWhiteSpace(f.BaseDatos) || string.IsNullOrWhiteSpace(f.Esquema))
                return Results.BadRequest(new { mensaje = "Servidor, base de datos y esquema son obligatorios." });
            try { Softland.ValidarEsquema(f.Esquema.Trim()); }
            catch (ArgumentException ex) { return Results.BadRequest(new { mensaje = ex.Message }); }
            using var cn = db.Abrir();
            var actual = Softland.Leer(cn, nombre);
            var nuevo = Combinar(actual, f, config["Jwt:Llave"] ?? "");
            try
            {
                // Evita confirmar una configuración que conserva una clave cifrada
                // con una llave anterior. Al escribir una clave nueva, también
                // comprueba que el valor recién cifrado pueda recuperarse.
                if (!string.IsNullOrEmpty(nuevo.Usuario) && !string.IsNullOrEmpty(nuevo.ClaveCifrada))
                    _ = Softland.Descifrar(nuevo.ClaveCifrada, config["Jwt:Llave"] ?? "");
            }
            catch (InvalidOperationException)
            {
                return Results.BadRequest(new
                {
                    mensaje = "La contraseña guardada pertenece a otra llave de seguridad. Escriba nuevamente la contraseña SQL de la fuente externa antes de guardar."
                });
            }
            Softland.Guardar(cn, nuevo, ctx.User.UsuarioId(), nombre);
            Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Parámetros", "Conexión " + nombre,
                "Modificación",
                actual is null ? null : $"{actual.Servidor}/{actual.BaseDatos}.{actual.Esquema} ({actual.Usuario})",
                $"{nuevo.Servidor}/{nuevo.BaseDatos}.{nuevo.Esquema} ({nuevo.Usuario})");
            return Results.Ok(new { mensaje = $"Conexión {nombre} guardada." });
        });

        g.MapPost("/fuentes-externas/{fuente}/probar", (string fuente, CambioFuenteExterna f, HttpContext ctx, Db db, IConfiguration config) =>
        {
            if (!ctx.User.EsAdministrador()) return SinPermiso();
            var nombre = Softland.NombreFuente(fuente);
            if (nombre is null) return Results.NotFound(new { mensaje = "Fuente externa desconocida." });
            using var cn = db.Abrir();
            var secreto = config["Jwt:Llave"] ?? "";
            ConfigSoftland cfg;
            try { cfg = Combinar(Softland.Leer(cn, nombre), f, secreto); Softland.ValidarEsquema(cfg.Esquema); }
            catch (ArgumentException ex) { return Results.BadRequest(new { mensaje = ex.Message }); }
            var (ok, mensaje, pedidos) = Softland.Probar(cfg, secreto);
            return ok ? Results.Ok(new { mensaje, pedidos }) : Results.BadRequest(new { mensaje });
        });

        // Comprobación delegada al agente local (modo agente): la nube no abre conexión al SQL del cliente.
        g.MapPost("/fuentes-externas/{fuente}/probar-agente", (string fuente, HttpContext ctx, Db db) =>
        {
            if (!ctx.User.EsAdministrador()) return SinPermiso();
            var nombre = Softland.NombreFuente(fuente);
            if (nombre is null) return Results.NotFound(new { mensaje = "Fuente externa desconocida." });
            using var cn = db.Abrir();
            var cfg = Softland.Leer(cn, nombre);
            if (cfg is null || string.IsNullOrWhiteSpace(cfg.Servidor))
                return Results.BadRequest(new { mensaje = "Guarde primero las credenciales de la conexión." });
            PruebaFuenteAgente.Solicitar(cn, nombre, ctx.User.UsuarioId());
            return Results.Ok(PruebaFuenteAgente.Consultar(cn, nombre));
        });

        g.MapGet("/fuentes-externas/{fuente}/prueba-agente", (string fuente, HttpContext ctx, Db db) =>
        {
            if (!ctx.User.EsAdministrador()) return SinPermiso();
            var nombre = Softland.NombreFuente(fuente);
            if (nombre is null) return Results.NotFound(new { mensaje = "Fuente externa desconocida." });
            using var cn = db.Abrir();
            return Results.Ok(PruebaFuenteAgente.Consultar(cn, nombre));
        });

        // Documentos del Comparativo anual leídos de una fuente externa concreta (solo FACTURA).
        g.MapGet("/documentos-cobrar/comparativo/{fuente}", (string fuente, HttpContext ctx, Db db, IConfiguration config) =>
        {
            var nombre = Softland.NombreFuente(fuente);
            if (nombre is null) return Results.NotFound(new { mensaje = "Fuente externa desconocida." });
            using var cn = db.Abrir();
            var cfg = Softland.Leer(cn, nombre);
            if (cfg is null || string.IsNullOrWhiteSpace(cfg.Servidor))
                return Results.BadRequest(new { mensaje = $"La conexión {nombre} aún no tiene credenciales registradas." });
            try
            {
                var companiaId = cfg.CompaniaId?.ToString() ?? "0";
                return Results.Ok(Softland.DocumentosPorCobrar(
                    cfg, config["Jwt:Llave"] ?? "", companiaId));
            }
            catch (Exception ex)
            {
                return Results.Json(new { mensaje = nombre + ": " + ex.Message }, statusCode: 502);
            }
        });

        /* ------------------------ Servidor de correo ------------------------- */

        static ConfigCorreo CombinarCorreo(ConfigCorreo? actual, CambioCorreoSmtp f, string secreto) =>
            new()
            {
                Servidor = f.Servidor.Trim(),
                Puerto = f.Puerto is > 0 and < 65536 ? f.Puerto.Value : actual?.Puerto ?? 587,
                Ssl = f.Ssl ?? actual?.Ssl ?? true,
                Usuario = (f.Usuario ?? "").Trim(),
                ClaveCifrada = f.Clave is null
                    ? actual?.ClaveCifrada ?? ""
                    : f.Clave.Length == 0 ? "" : Softland.Cifrar(f.Clave, secreto),
                Remitente = f.Remitente.Trim(),
                NombreRemitente = (f.NombreRemitente ?? "").Trim(),
                CopiaOculta = (f.CopiaOculta ?? "").Trim(),
            };

        g.MapGet("/correo/smtp", (HttpContext ctx, Db db) =>
        {
            if (!ctx.User.EsAdministrador()) return SinPermiso();
            using var cn = db.Abrir();
            var c = Correo.Leer(cn);
            return Results.Ok(c is null
                ? new CorreoSmtpDto("", 587, true, "", false, "", "", "")
                : new CorreoSmtpDto(c.Servidor, c.Puerto, c.Ssl, c.Usuario,
                    !string.IsNullOrEmpty(c.ClaveCifrada), c.Remitente, c.NombreRemitente, c.CopiaOculta));
        });

        g.MapPut("/correo/smtp", (CambioCorreoSmtp f, HttpContext ctx, Db db, IConfiguration config) =>
        {
            if (!ctx.User.EsAdministrador()) return SinPermiso();
            if (string.IsNullOrWhiteSpace(f.Servidor) || string.IsNullOrWhiteSpace(f.Remitente))
                return Results.BadRequest(new { mensaje = "El servidor SMTP y el correo remitente son obligatorios." });
            using var cn = db.Abrir();
            var actual = Correo.Leer(cn);
            var nuevo = CombinarCorreo(actual, f, config["Jwt:Llave"] ?? "");
            Correo.Guardar(cn, nuevo, ctx.User.UsuarioId());
            Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Parámetros", "Servidor de correo",
                "Modificación",
                actual is null ? null : $"{actual.Servidor}:{actual.Puerto} ({actual.Remitente})",
                $"{nuevo.Servidor}:{nuevo.Puerto} ({nuevo.Remitente})");
            return Results.Ok(new { mensaje = "Servidor de correo guardado." });
        });

        g.MapPost("/correo/smtp/probar", (CambioCorreoSmtp f, HttpContext ctx, Db db, IConfiguration config) =>
        {
            if (!ctx.User.EsAdministrador()) return SinPermiso();
            using var cn = db.Abrir();
            var secreto = config["Jwt:Llave"] ?? "";
            var cfg = CombinarCorreo(Correo.Leer(cn), f, secreto);
            var destino = string.IsNullOrWhiteSpace(f.Destinatario) ? cfg.Remitente : f.Destinatario.Trim();
            var (ok, mensaje) = Correo.Enviar(cfg, secreto, destino,
                "Prueba de correo · Aplix Cash Flow Insights",
                """
                <p>Este es un mensaje de prueba enviado desde <strong>Aplix Cash Flow Insights</strong>.</p>
                <p>Si lo recibió, el servidor de correo está configurado correctamente y ya es posible
                enviar los estados de cuenta.</p>
                """);
            return ok ? Results.Ok(new { mensaje }) : Results.BadRequest(new { mensaje });
        });

        // Envío del estado de cuenta de un cliente con el PDF generado en el navegador.
        g.MapPost("/correo/estado-cuenta", (EnvioEstadoCuenta e, HttpContext ctx, Db db, IConfiguration config) =>
        {
            if (string.IsNullOrWhiteSpace(e.Destinatario) || string.IsNullOrWhiteSpace(e.Cliente))
                return Results.BadRequest(new { mensaje = "Indique el cliente y el correo del destinatario." });
            if (PlantillaEstadoCuenta.ValidarMensaje(e.Mensaje, e.CuerpoPersonalizado) is { } errorMensaje)
                return Results.BadRequest(new { mensaje = errorMensaje });
            if (Correo.ValidarCopias(e.Copia) is { } errorCopia)
                return Results.BadRequest(new { mensaje = errorCopia });

            byte[] pdf;
            try { pdf = Convert.FromBase64String(e.ArchivoBase64 ?? ""); }
            catch (FormatException) { return Results.BadRequest(new { mensaje = "El documento adjunto no es válido." }); }
            if (pdf.Length == 0)
                return Results.BadRequest(new { mensaje = "El estado de cuenta está vacío." });

            using var cn = db.Abrir();
            var cfg = Correo.Leer(cn);
            if (cfg is null || string.IsNullOrWhiteSpace(cfg.Servidor))
                return Results.BadRequest(new
                {
                    mensaje = "Falta configurar el servidor de correo en Parámetros → Notificaciones.",
                });

            var nombre = string.IsNullOrWhiteSpace(e.NombreArchivo) ? "estado-cuenta.pdf" : e.NombreArchivo!;
            var plantilla = PlantillaEstadoCuenta.Renderizar(
                Saas.Parametros(cn), e.Cliente, e.Dirigido, e.Compania,
                DateTime.Now.ToString("dd/MM/yyyy"), e.Mensaje, e.CuerpoPersonalizado);

            var (ok, mensaje) = Correo.Enviar(cfg, config["Jwt:Llave"] ?? "", e.Destinatario.Trim(),
                plantilla.Asunto, plantilla.CuerpoHtml, (nombre, pdf), copia: e.Copia);

            if (!ok) return Results.BadRequest(new { mensaje });

            // La bitácora solo admite las operaciones de CK_Bitacora_Operacion; el envío se registra como Exportación.
            Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Facturas", "Estado de cuenta",
                "Exportación", null,
                $"Envío por correo: {e.Cliente} → {e.Destinatario}; CC: {e.Copia ?? "sin copia"} ({e.Documentos ?? 0} documentos)");
            return Results.Ok(new { mensaje });
        });

        // Informe de pantalla (HTML en el cuerpo) con comentarios del usuario al final.
        g.MapPost("/correo/reporte", (EnvioReporte e, HttpContext ctx, Db db, IConfiguration config) =>
        {
            if (string.IsNullOrWhiteSpace(e.Destinatario) || string.IsNullOrWhiteSpace(e.Html))
                return Results.BadRequest(new { mensaje = "Indique los destinatarios del informe." });
            if (e.Html.Length > 2_000_000)
                return Results.BadRequest(new { mensaje = "El informe es demasiado grande; aplique más filtros." });
            // Solo se acepta HTML sin scripts; el informe se genera en la web con estilos en línea.
            if (System.Text.RegularExpressions.Regex.IsMatch(e.Html, @"<\s*(script|iframe|object|embed)|on\w+\s*=",
                    System.Text.RegularExpressions.RegexOptions.IgnoreCase))
                return Results.BadRequest(new { mensaje = "El contenido del informe no es válido." });

            using var cn = db.Abrir();
            var cfg = Correo.Leer(cn);
            if (cfg is null || string.IsNullOrWhiteSpace(cfg.Servidor))
                return Results.BadRequest(new
                {
                    mensaje = "Falta configurar el servidor de correo en Parámetros → Notificaciones.",
                });

            var comentarios = string.IsNullOrWhiteSpace(e.Comentarios)
                ? ""
                : "<div style=\"font-family:Arial,sans-serif;font-size:13px;margin-top:16px;\"><strong>Comentarios</strong><p style=\"white-space:pre-wrap;margin:4px 0 0 0;\">" +
                  System.Net.WebUtility.HtmlEncode(e.Comentarios.Trim()[..Math.Min(e.Comentarios.Trim().Length, 2000)]) +
                  "</p></div>";
            var cuerpo = e.Html + comentarios +
                $"<p style=\"font-family:Arial,sans-serif;font-size:11px;color:#64748b;margin-top:16px;\">Enviado por {System.Net.WebUtility.HtmlEncode(ctx.User.NombreUsuario())} desde Aplix Cash Flow Insights.</p>";
            var asunto = string.IsNullOrWhiteSpace(e.Asunto) ? "Informe · Aplix Cash Flow Insights" : e.Asunto.Trim();
            var (ok, mensaje) = Correo.Enviar(cfg, config["Jwt:Llave"] ?? "", e.Destinatario, asunto, cuerpo);
            if (!ok) return Results.BadRequest(new { mensaje });

            Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Pagos", asunto,
                "Exportación", null, $"Envío por correo → {e.Destinatario} ({e.Registros ?? 0} registros)");
            return Results.Ok(new { mensaje });
        });

        /* --------------------------- Carga inicial --------------------------- */
        g.MapPost("/importacion/lote", (LoteImportacion lote, HttpContext ctx, Db db) =>
        {
            if (!ctx.User.PuedeEditar()) return SinPermiso();
            foreach (var pago in lote.Pagos ?? [])
                if (ValidarReferenciaPago(pago.Referencia) is { } errorReferencia)
                    return Results.BadRequest(new { mensaje = errorReferencia });
            using var cn = db.Abrir();
            using var tx = cn.BeginTransaction();
            var insertadas = 0;

            foreach (var f in lote.Facturas ?? [])
            {
                var clienteId = Db.ObtenerCliente(cn, f.Cliente, tx);
                insertadas += cn.Execute(
                    """
                    INSERT INTO flujo.Factura (CompaniaId, Numero, ClienteId, FechaEmision, PlazoDias, Moneda, Monto, Notas)
                    SELECT @CompaniaId, @Numero, @ClienteId, @FechaEmision, @PlazoDias, @Moneda, @Monto, @Notas
                    WHERE NOT EXISTS (SELECT 1 FROM flujo.Factura WHERE CompaniaId=@CompaniaId AND Numero=@Numero)
                    """,
                    new
                    {
                        CompaniaId = Id(f.CompaniaId), f.Numero, ClienteId = clienteId,
                        FechaEmision = DateTime.Parse(f.FechaEmision), f.PlazoDias, f.Moneda, f.Monto, f.Notas,
                    }, tx);
            }

            foreach (var p in lote.Pagos ?? [])
                insertadas += cn.Execute(
                    """
                    INSERT INTO flujo.Pago (FacturaId, CuentaBancariaId, Fecha, Moneda, Monto, TipoCambioOperacion, Metodo, Referencia, AplicaFactura)
                    VALUES (@FacturaId, @BancoId, @Fecha, @Moneda, @Monto, @TipoCambioOperacion, @Metodo, @Referencia, @AplicaFactura)
                    """,
                    new
                    {
                        FacturaId = Id(p.FacturaId), BancoId = Id(p.BancoId), Fecha = DateTime.Parse(p.Fecha),
                        p.Moneda, p.Monto, p.TipoCambioOperacion, p.Metodo, p.Referencia,
                        AplicaFactura = p.AplicaFactura ?? true,
                    }, tx);

            foreach (var e in lote.Erogaciones ?? [])
            {
                var proveedorId = Db.ObtenerProveedor(cn, e.Proveedor, tx);
                insertadas += cn.Execute(
                    """
                    INSERT INTO flujo.Erogacion (CompaniaId, CuentaBancariaId, NumeroTransferencia, ProveedorId, Fecha, Moneda, Monto, Notas)
                    SELECT @CompaniaId, @BancoId, @NumeroTransferencia, @ProveedorId, @Fecha, @Moneda, @Monto, @Notas
                    WHERE NOT EXISTS (SELECT 1 FROM flujo.Erogacion WHERE CompaniaId=@CompaniaId AND NumeroTransferencia=@NumeroTransferencia)
                    """,
                    new
                    {
                        CompaniaId = Id(e.CompaniaId), BancoId = Id(e.BancoId), e.NumeroTransferencia,
                        ProveedorId = proveedorId, Fecha = DateTime.Parse(e.Fecha), e.Moneda, e.Monto, e.Notas,
                    }, tx);
            }

            Db.Auditar(cn, ctx.User.UsuarioId(), ctx.User.NombreUsuario(), "Carga inicial", "Importación",
                "Importación", valorNuevo: $"{insertadas} registros incorporados", tx: tx);
            tx.Commit();
            return Results.Ok(new { insertadas });
        });
    }

    /// <summary>Privilegio por usuario para modificar catálogos (perfil consulta nunca puede).</summary>
    private static bool PuedeEditarCatalogos(HttpContext ctx, Db db)
    {
        using var cn = db.Abrir();
        return cn.ExecuteScalar<bool>(
            """
            SELECT CAST(CASE WHEN ISNULL(u.EditarCatalogos, 0) = 1 AND p.Codigo <> 'consulta' THEN 1 ELSE 0 END AS BIT)
            FROM flujo.Usuario u JOIN flujo.Perfil p ON p.PerfilId = u.PerfilId
            WHERE u.UsuarioId = @id
            """, new { id = ctx.User.UsuarioId() });
    }
}

using Dapper;
using FlujoEfectivo.Api.Datos;
using FlujoEfectivo.Api.Modelos;
using FlujoEfectivo.Api.Seguridad;

namespace FlujoEfectivo.Api.Endpoints;

/// <summary>GET /api/estado devuelve, en una sola llamada, todo lo que la interfaz necesita.</summary>
public static class EstadoEndpoints
{
    /// <summary>Mensaje legible que incluye la causa raíz del error.</summary>
    private static string Detalle(Exception ex)
    {
        var raiz = ex.GetBaseException();
        return raiz.Message == ex.Message
            ? $"{ex.Message} ({ex.GetType().Name})"
            : $"{ex.Message} → {raiz.Message} ({raiz.GetType().Name})";
    }

    public static void MapEstado(this IEndpointRouteBuilder grupo)
    {
        grupo.MapGet("/estado", (HttpContext ctx, Db db, IConfiguration config) =>
        {
            using var cn = db.Abrir();
            var secreto = config["Jwt:Llave"] ?? "";

            var companias = cn.Query<CompaniaDto>(
                "SELECT CAST(CompaniaId AS NVARCHAR(20)) AS Id, Codigo, Nombre FROM flujo.Compania WHERE Activo = 1 ORDER BY Codigo").ToList();

            var bancos = cn.Query<BancoDto>(
                """
                SELECT CAST(CuentaBancariaId AS NVARCHAR(20)) AS Id, Nombre,
                       CAST(CompaniaId AS NVARCHAR(20)) AS CompaniaId,
                       SaldoInicialUSD, SaldoInicialCRC, Activo
                FROM flujo.CuentaBancaria ORDER BY CompaniaId, Nombre
                """);

            var pagos = cn.Query<PagoDto>(
                """
                SELECT CAST(PagoId AS NVARCHAR(20)) AS Id,
                       COALESCE(CAST(FacturaId AS NVARCHAR(20)), FacturaExterna) AS FacturaId,
                       CONVERT(CHAR(10), Fecha, 23) AS Fecha,
                       CAST(CuentaBancariaId AS NVARCHAR(20)) AS BancoId,
                       Monto, Moneda, TipoCambioOperacion, Metodo, Referencia,
                       CAST(ISNULL(AplicaFactura, 1) AS BIT) AS AplicaFactura
                FROM flujo.Pago ORDER BY Fecha DESC, PagoId DESC
                """);

            var erogaciones = cn.Query<ErogacionDto>(
                """
                SELECT CAST(e.ErogacionId AS NVARCHAR(20)) AS Id,
                       CAST(e.CompaniaId AS NVARCHAR(20)) AS CompaniaId,
                       CAST(e.CuentaBancariaId AS NVARCHAR(20)) AS BancoId,
                       e.NumeroTransferencia, p.Nombre AS Proveedor,
                       CONVERT(CHAR(10), e.Fecha, 23) AS Fecha,
                       e.Moneda, e.Monto, e.Notas,
                       CAST(e.DocumentoPorPagarId AS NVARCHAR(20)) AS DocumentoPagoId,
                       e.DocumentoPagoNumero
                FROM flujo.Erogacion e
                INNER JOIN flujo.Proveedor p ON p.ProveedorId = e.ProveedorId
                ORDER BY e.Fecha DESC, e.ErogacionId DESC
                """);

            var transferencias = cn.Query<TransferenciaDto>(
                """
                SELECT CAST(t.TransferenciaId AS NVARCHAR(20)) AS Id,
                       CONVERT(CHAR(10), t.Fecha, 23) AS Fecha,
                       t.Referencia,
                       CAST(t.CompaniaOrigenId AS NVARCHAR(20)) AS CompaniaOrigenId,
                       CAST(t.CuentaOrigenId AS NVARCHAR(20)) AS CuentaOrigenId,
                       CAST(t.CompaniaDestinoId AS NVARCHAR(20)) AS CompaniaDestinoId,
                       CAST(t.CuentaDestinoId AS NVARCHAR(20)) AS CuentaDestinoId,
                       t.Moneda, t.Monto, t.MonedaDestino, t.TipoCambioReferencia, t.Comentarios,
                       u.NombreCompleto AS CreadoPor,
                       CONVERT(VARCHAR(19), t.CreadoEn, 126) AS CreadoEn
                FROM flujo.Transferencia t
                LEFT JOIN flujo.Usuario u ON u.UsuarioId = t.CreadoPor
                ORDER BY t.Fecha DESC, t.TransferenciaId DESC
                """);

            var parametros = Saas.Parametros(cn);

            string? avisoFuente = null;

            // Contratos recurrentes: registro interno o fuente externa (CONTRATO / CONTRATO_LINEA).
            IEnumerable<ContratoDto> contratos;
            var contratosSoftland = parametros.GetValueOrDefault("contratosFuenteExterna") == "1"
                && string.Equals(parametros.GetValueOrDefault("pedidosFuenteOrigen", Softland.Fuente),
                    Softland.Fuente, StringComparison.OrdinalIgnoreCase);
            var companiasErpAgente = ReplicaDocumentos.Lista(cn) ? ReplicaDocumentos.CompaniasAgente(cn) : [];
            if (contratosSoftland)
            {
                var cfg = Softland.Leer(cn);
                if (companiasErpAgente.Contains(cfg?.CompaniaId ?? int.Parse(companias.FirstOrDefault()?.Id ?? "0")))
                {
                    contratos = [];
                }
                else if (cfg is null || string.IsNullOrWhiteSpace(cfg.Servidor))
                {
                    contratos = [];
                    avisoFuente ??= "La fuente SoftlandERP está activa, pero aún no se registran sus credenciales en Parámetros.";
                }
                else
                {
                    try
                    {
                        var companiaId = cfg.CompaniaId?.ToString()
                            ?? companias.FirstOrDefault()?.Id ?? "0";
                        contratos = Softland.Contratos(cfg, secreto, companiaId).ToList();
                        ReplicaPedidos.RegistrarVerificacion(cn, "contratos", int.Parse(companiaId), true);
                    }
                    catch (Exception ex)
                    {
                        contratos = [];
                        ReplicaPedidos.RegistrarVerificacion(cn, "contratos", cfg.CompaniaId ?? int.Parse(companias.FirstOrDefault()?.Id ?? "0"), false);
                        avisoFuente = (avisoFuente is null ? "" : avisoFuente + " ")
                            + "No fue posible leer los contratos de SoftlandERP: " + Detalle(ex);
                    }
                }
            }
            else
            contratos = cn.Query<ContratoDto>(
                """
                SELECT CAST(k.ContratoId AS NVARCHAR(20)) AS Id,
                       CAST(k.CompaniaId AS NVARCHAR(20)) AS CompaniaId,
                       k.Numero, c.Nombre AS Cliente, k.Periodicidad,
                       CONVERT(CHAR(10), k.ProximaFacturacion, 23) AS ProximaFacturacion,
                       k.PlazoDias, k.Moneda, k.Monto, k.Facturado, k.Estado, k.Notas,
                       CONVERT(CHAR(10), k.CreadoEn, 23) AS FechaCreacion
                FROM flujo.Contrato k
                INNER JOIN flujo.Cliente c ON c.ClienteId = k.ClienteId
                ORDER BY k.ProximaFacturacion
                """);
            IEnumerable<PedidoDto> pedidos;
            var conexionesPedidos = ReplicaPedidos.Conexiones(cn);
            var companiasAgente = conexionesPedidos.Where(x => x.Modo == "agente").Select(x => x.CompaniaId.ToString()).ToHashSet();
            var usaSoftland = parametros.GetValueOrDefault("pedidosFuenteExterna") == "1"
                && string.Equals(parametros.GetValueOrDefault("pedidosFuenteOrigen", Softland.Fuente),
                    Softland.Fuente, StringComparison.OrdinalIgnoreCase);
            if (usaSoftland)
            {
                var cfg = Softland.Leer(cn);
                if (companiasAgente.Contains(cfg?.CompaniaId?.ToString() ?? companias.FirstOrDefault()?.Id ?? "0"))
                {
                    pedidos = [];
                }
                else if (cfg is null || string.IsNullOrWhiteSpace(cfg.Servidor))
                {
                    pedidos = [];
                    avisoFuente = "La fuente SoftlandERP está activa, pero aún no se registran sus credenciales en Parámetros.";
                }
                else
                {
                    try
                    {
                        var companiaId = cfg.CompaniaId?.ToString()
                            ?? companias.FirstOrDefault()?.Id ?? "0";
                        pedidos = Softland.Pedidos(cfg, secreto, companiaId).ToList();
                        ReplicaPedidos.RegistrarVerificacion(cn, "pedidos", int.Parse(companiaId), true);
                    }
                    catch (Exception ex)
                    {
                        pedidos = [];
                        ReplicaPedidos.RegistrarVerificacion(cn, "pedidos", cfg.CompaniaId ?? int.Parse(companias.FirstOrDefault()?.Id ?? "0"), false);
                        avisoFuente = "No fue posible leer los pedidos de SoftlandERP: " + Detalle(ex);
                    }
                }
            }
            else
            pedidos = cn.Query<PedidoDto>(
                """
                SELECT CAST(d.PedidoId AS NVARCHAR(20)) AS Id,
                       CAST(d.CompaniaId AS NVARCHAR(20)) AS CompaniaId,
                       d.Numero, c.Nombre AS Cliente,
                       CONVERT(CHAR(10), d.FechaCreacion, 23) AS FechaCreacion,
                       d.PlazoDias, d.Moneda, d.Monto, d.Estado
                FROM flujo.Pedido d
                INNER JOIN flujo.Cliente c ON c.ClienteId = d.ClienteId
                ORDER BY d.FechaCreacion DESC, d.PedidoId DESC
                """);

            pedidos = pedidos.Where(p => !companiasAgente.Contains(p.CompaniaId))
                .Concat(conexionesPedidos.Where(x => x.Modo == "agente").SelectMany(x => ReplicaPedidos.Leer(cn, x.CompaniaId).Select(f => f.Pedido))).ToList();
            foreach (var c in conexionesPedidos.Where(x => x.Modo == "agente"))
                if (cn.ExecuteScalar<int>("SELECT COUNT(*) FROM flujo.ReplicaPedidos WHERE InquilinoId=@id AND CompaniaId=@compania", new { id = ReplicaPedidos.Principal(cn), compania = c.CompaniaId }) == 0)
                    avisoFuente = (avisoFuente is null ? "" : avisoFuente + " ") + $"Pedidos compañía {c.CompaniaId}: pendiente de la primera sincronización del agente.";

            IEnumerable<FacturaDto> facturas;
            var facturasSoftland = parametros.GetValueOrDefault("facturasFuenteExterna") == "1"
                && string.Equals(parametros.GetValueOrDefault("pedidosFuenteOrigen", Softland.Fuente),
                    Softland.Fuente, StringComparison.OrdinalIgnoreCase);
            if (facturasSoftland)
            {
                var cfg = Softland.Leer(cn);
                if (companiasErpAgente.Contains(cfg?.CompaniaId ?? int.Parse(companias.FirstOrDefault()?.Id ?? "0")))
                {
                    facturas = [];
                }
                else if (cfg is null || string.IsNullOrWhiteSpace(cfg.Servidor))
                {
                    facturas = [];
                    avisoFuente ??= "La fuente SoftlandERP está activa, pero aún no se registran sus credenciales en Parámetros.";
                }
                else
                {
                    try
                    {
                        var companiaId = cfg.CompaniaId?.ToString()
                            ?? companias.FirstOrDefault()?.Id ?? "0";
                        facturas = Softland.Facturas(cfg, secreto, companiaId).ToList();
                        ReplicaPedidos.RegistrarVerificacion(cn, "facturas", int.Parse(companiaId), true);
                    }
                    catch (Exception ex)
                    {
                        facturas = [];
                        ReplicaPedidos.RegistrarVerificacion(cn, "facturas", cfg.CompaniaId ?? int.Parse(companias.FirstOrDefault()?.Id ?? "0"), false);
                        avisoFuente = (avisoFuente is null ? "" : avisoFuente + " ")
                            + "No fue posible leer las facturas de SoftlandERP: " + Detalle(ex);
                    }
                }
            }
            else
            facturas = cn.Query<FacturaDto>(
                """
                SELECT CAST(f.FacturaId AS NVARCHAR(20)) AS Id,
                       CAST(f.CompaniaId AS NVARCHAR(20)) AS CompaniaId,
                       f.Numero, c.Nombre AS Cliente,
                       CONVERT(CHAR(10), f.FechaEmision, 23) AS FechaEmision,
                       f.PlazoDias, f.Moneda, f.Monto, f.Notas,
                       CONVERT(CHAR(10), f.CreadoEn, 23) AS FechaCreacion
                FROM flujo.Factura f
                INNER JOIN flujo.Cliente c ON c.ClienteId = f.ClienteId
                WHERE f.Anulada = 0
                ORDER BY f.FechaEmision DESC, f.FacturaId DESC
                """);

            // Fase 3: compañías en modo agente leen la réplica (mismos IDs y mapeo que el modo directo).
            if (contratosSoftland && companiasErpAgente.Count > 0)
            {
                contratos = contratos.Where(c => !companiasErpAgente.Contains(int.TryParse(c.CompaniaId, out var n) ? n : -1))
                    .Concat(companiasErpAgente.SelectMany(c => ReplicaDocumentos.Contratos(cn, c).Select(f => f.Contrato))).ToList();
                foreach (var c in companiasErpAgente.Where(c => !ReplicaDocumentos.Existe(cn, c, "contratos")))
                    avisoFuente = (avisoFuente is null ? "" : avisoFuente + " ") + $"Contratos compañía {c}: pendiente de la primera sincronización del agente.";
            }
            if (facturasSoftland && companiasErpAgente.Count > 0)
            {
                facturas = facturas.Where(f => !companiasErpAgente.Contains(int.TryParse(f.CompaniaId, out var n) ? n : -1))
                    .Concat(companiasErpAgente.SelectMany(c => ReplicaDocumentos.Facturas(cn, c).Select(f => f.Factura))).ToList();
                foreach (var c in companiasErpAgente.Where(c => !ReplicaDocumentos.Existe(cn, c, "facturas")))
                    avisoFuente = (avisoFuente is null ? "" : avisoFuente + " ") + $"Facturas compañía {c}: pendiente de la primera sincronización del agente.";
            }

            // Marca «Saldada / N/C (Cash Flow)»: notas de crédito aún no aplicadas en el ERP.
            facturas = MarcasFacturaCashFlow.Aplicar(cn, facturas.ToList());

            // Documentos por pagar: registro interno o fuente externa (DOCUMENTOS_CP).
            IEnumerable<DocumentoPorPagarDto> documentosPorPagar;
            var cpSoftland = parametros.GetValueOrDefault("documentosPagoFuenteExterna") == "1"
                && string.Equals(parametros.GetValueOrDefault("pedidosFuenteOrigen", Softland.Fuente),
                    Softland.Fuente, StringComparison.OrdinalIgnoreCase);
            if (cpSoftland)
            {
                var cfg = Softland.Leer(cn);
                var companiaCp = cfg?.CompaniaId ?? int.Parse(companias.FirstOrDefault()?.Id ?? "0");
                // Fase 3: cada compañía en modo agente lee su réplica, igual que facturas y contratos.
                var agentePagar = ReplicaDocumentos.ListaPagar(cn) ? companiasErpAgente : new List<int>();
                if (agentePagar.Contains(companiaCp))
                {
                    documentosPorPagar = [];
                }
                else if (cfg is null || string.IsNullOrWhiteSpace(cfg.Servidor))
                {
                    documentosPorPagar = [];
                    if (agentePagar.Count == 0)
                        avisoFuente ??= "La fuente SoftlandERP está activa, pero aún no se registran sus credenciales en Parámetros.";
                }
                else
                {
                    try
                    {
                        var companiaId = cfg.CompaniaId?.ToString()
                            ?? companias.FirstOrDefault()?.Id ?? "0";
                        documentosPorPagar = Softland.DocumentosPorPagar(cfg, secreto, companiaId).ToList();
                        ReplicaPedidos.RegistrarVerificacion(cn, "documentosPagar", int.Parse(companiaId), true);
                    }
                    catch (Exception ex)
                    {
                        documentosPorPagar = [];
                        ReplicaPedidos.RegistrarVerificacion(cn, "documentosPagar", cfg.CompaniaId ?? int.Parse(companias.FirstOrDefault()?.Id ?? "0"), false);
                        avisoFuente = (avisoFuente is null ? "" : avisoFuente + " ")
                            + "No fue posible leer los documentos por pagar de SoftlandERP: " + Detalle(ex);
                    }
                }
                if (agentePagar.Count > 0)
                {
                    documentosPorPagar = documentosPorPagar
                        .Where(d => !agentePagar.Contains(int.TryParse(d.CompaniaId, out var n) ? n : -1))
                        .Concat(agentePagar.SelectMany(c => ReplicaDocumentos.DocumentosPagar(cn, c))).ToList();
                    foreach (var c in agentePagar.Where(c => !ReplicaDocumentos.Existe(cn, c, "documentosPagar")))
                        avisoFuente = (avisoFuente is null ? "" : avisoFuente + " ") + $"Documentos por pagar compañía {c}: pendiente de la primera sincronización del agente.";
                }
            }
            else
            documentosPorPagar = cn.Query<DocumentoPorPagarDto>(
                """
                SELECT CAST(d.DocumentoPorPagarId AS NVARCHAR(20)) AS Id,
                       CAST(d.CompaniaId AS NVARCHAR(20)) AS CompaniaId,
                       d.Proveedor, d.Numero, d.Tipo,
                       CONVERT(CHAR(10), d.Fecha, 23) AS Fecha,
                       CONVERT(CHAR(10), d.FechaVence, 23) AS FechaVence,
                       d.Moneda, d.Monto, d.Saldo, d.Notas
                FROM flujo.DocumentoPorPagar d
                WHERE d.Saldo > 0 AND d.Anulado = 0
                ORDER BY d.Fecha DESC, d.DocumentoPorPagarId DESC
                """);

            // Marca «Pagado (Cash Flow)»: pagos conocidos aquí pero aún no registrados en el ERP.
            documentosPorPagar = MarcasPagoCashFlow.Aplicar(cn, documentosPorPagar.ToList());

            // Documentos por cobrar: FACTURA aporta el histórico externo y DOCUMENTOS_CC
            // complementa saldo/vencimiento; si no, se usa el registro interno.
            // El comparativo anual usa exclusivamente FACTURA para evitar que DOCUMENTOS_CC,
            // que puede depurar saldos cancelados, oculte documentos históricos.
            IEnumerable<DocumentoPorCobrarDto> documentosPorCobrar;
            IEnumerable<DocumentoPorCobrarDto> documentosPorCobrarComparativo;
            var ccSoftland = parametros.GetValueOrDefault("documentosCobroFuenteExterna") == "1"
                && string.Equals(parametros.GetValueOrDefault("pedidosFuenteOrigen", Softland.Fuente),
                    Softland.Fuente, StringComparison.OrdinalIgnoreCase);
            if (ccSoftland)
            {
                var cfg = Softland.Leer(cn);
                var companiaCc = cfg?.CompaniaId ?? int.Parse(companias.FirstOrDefault()?.Id ?? "0");
                if (companiasErpAgente.Contains(companiaCc) && (cfg is null || string.IsNullOrWhiteSpace(cfg.Servidor)))
                {
                    // Modo agente: la nube no exige credenciales directas ni muestra el aviso.
                    documentosPorCobrar = [];
                    documentosPorCobrarComparativo = [];
                }
                else if (cfg is null || string.IsNullOrWhiteSpace(cfg.Servidor))
                {
                    documentosPorCobrar = [];
                    documentosPorCobrarComparativo = [];
                    avisoFuente ??= "La fuente SoftlandERP está activa, pero aún no se registran sus credenciales en Parámetros.";
                }
                else
                {
                    try
                    {
                        var companiaId = cfg.CompaniaId?.ToString()
                            ?? companias.FirstOrDefault()?.Id ?? "0";
                        documentosPorCobrar = Softland.DocumentosPorCobrar(cfg, secreto, companiaId).ToList();
                        // El Comparativo anual usa exactamente la misma lista que el tab de
                        // Documentos (DOCUMENTOS_CC completado con el histórico de FACTURA),
                        // para que los totales de un mismo periodo coincidan.
                        documentosPorCobrarComparativo = documentosPorCobrar;
                    }
                    catch (Exception ex)
                    {
                        documentosPorCobrar = [];
                        documentosPorCobrarComparativo = [];
                        avisoFuente = (avisoFuente is null ? "" : avisoFuente + " ")
                            + "No fue posible leer los documentos por cobrar de SoftlandERP: " + Detalle(ex);
                    }
                }
            }
            else
            {
                documentosPorCobrar = cn.Query<DocumentoPorCobrarDto>(
                    """
                    SELECT CAST(d.DocumentoPorCobrarId AS NVARCHAR(20)) AS Id,
                           CAST(d.CompaniaId AS NVARCHAR(20)) AS CompaniaId,
                           d.Cliente, d.Numero, d.Tipo,
                           CONVERT(CHAR(10), d.Fecha, 23) AS Fecha,
                           CONVERT(CHAR(10), d.FechaVence, 23) AS FechaVence,
                           d.Moneda, d.Monto, d.Saldo, d.Notas
                    FROM flujo.DocumentoPorCobrar d
                    WHERE d.Anulado = 0
                    ORDER BY d.Fecha DESC, d.DocumentoPorCobrarId DESC
                    """);
                documentosPorCobrarComparativo = documentosPorCobrar;
            }

            var tiposCambio = cn.Query<TipoCambioDto>(
                """
                SELECT CAST(t.TipoCambioId AS NVARCHAR(20)) AS Id, t.Valor,
                       CONVERT(NVARCHAR(16), t.VigenteDesde, 126) AS Fecha,
                       ISNULL(u.NombreCompleto, 'Sistema') AS Usuario, t.Nota
                FROM flujo.TipoCambio t
                LEFT JOIN flujo.Usuario u ON u.UsuarioId = t.UsuarioId
                ORDER BY t.VigenteDesde
                """);

            var bitacora = cn.Query<BitacoraDto>(
                """
                SELECT TOP (500) CAST(BitacoraId AS NVARCHAR(20)) AS Id,
                       CONVERT(NVARCHAR(16), FechaHora, 126) AS FechaHora,
                       NombreUsuario AS Usuario, Modulo, Registro, Operacion, ValorAnterior, ValorNuevo
                FROM flujo.Bitacora
                WHERE @s IS NULL OR UsuarioId IN (SELECT UsuarioId FROM flujo.Usuario WHERE InquilinoId = @s)
                ORDER BY FechaHora DESC, BitacoraId DESC
                """, new { s = Saas.Secundaria(cn) });

            var esAdmin = string.Equals(ctx.User.Perfil(), "administrador", StringComparison.OrdinalIgnoreCase);
            const string consultaUsuarios =
                """
                SELECT CAST(u.UsuarioId AS NVARCHAR(20)) AS Id, u.NombreCompleto AS Nombre,
                       u.NombreUsuario, u.CorreoElectronico AS Correo, p.Codigo AS Perfil, u.Activo,
                       u.VerBancos, u.VerConsolidado, u.VerErogaciones, u.VerProyeccion, u.VerCatalogos, u.VerTablero,
                       u.EditarErogaciones, u.AsignarFacturaContrato, u.TrasladarContratosHistorico, u.EditarTransferencias, u.EditarCatalogos, u.EditarProyeccionGastos,
                       CAST(CASE WHEN u.SuperAdministrador = 1 THEN 1 ELSE u.EditarPagosRecibidos END AS BIT) AS EditarPagosRecibidos, u.SuperAdministrador
                FROM flujo.Usuario u
                INNER JOIN flujo.Perfil p ON p.PerfilId = u.PerfilId
                """;
            // El administrador ve la lista completa; los demás perfiles solo su
            // propio registro, para conocer sus permisos de visibilidad.
            var usuarios = esAdmin
                ? cn.Query<UsuarioAdminDto>(consultaUsuarios + " ORDER BY u.NombreCompleto")
                : cn.Query<UsuarioAdminDto>(consultaUsuarios + " WHERE u.UsuarioId = @usuarioId",
                    new { usuarioId = ctx.User.UsuarioId() });

            var usuario = new UsuarioDto(
                ctx.User.UsuarioId().ToString(), ctx.User.NombreUsuario(), ctx.User.Perfil());

            // Preferencias personales del usuario autenticado (filtros recordados).
            var preferencias = new Dictionary<string, string>();
            try
            {
                preferencias = cn.Query<(string Clave, string Valor)>(
                        "SELECT Clave, Valor FROM flujo.PreferenciaUsuario WHERE UsuarioId = @usuarioId",
                        new { usuarioId = ctx.User.UsuarioId() })
                    .ToDictionary(p => p.Clave, p => p.Valor);
            }
            catch
            {
                // La tabla puede no existir en bases antiguas; se ignora.
            }

            foreach (var c in conexionesPedidos)
                parametros[$"pedidosModoCompania:{c.CompaniaId}"] = c.Modo;
            // Aislamiento por empresa: solo compañías, bancos y documentos de la empresa del usuario.
            var alcance = Saas.AlcanceUsuario(cn, ctx.User.UsuarioId());
            if (alcance is not null)
            {
                companias = companias.Where(c => int.TryParse(c.Id, out var n) && alcance.Companias.Contains(n)).ToList();
                var inquilino = cn.ExecuteScalar<int>(
                    "SELECT InquilinoId FROM flujo.Usuario WHERE UsuarioId = @usuarioId", new { usuarioId = ctx.User.UsuarioId() });
                var mismos = cn.Query<int>("SELECT UsuarioId FROM flujo.Usuario WHERE InquilinoId = @inquilino", new { inquilino })
                    .Select(n => n.ToString()).ToHashSet();
                usuarios = usuarios.Where(u => mismos.Contains(u.Id)).ToList();
            }
            return Results.Ok(new EstadoDto(usuario, usuarios, companias,
                Saas.Acotar(bancos, alcance), Saas.Acotar(facturas, alcance), Saas.Acotar(pagos, alcance),
                Saas.Acotar(erogaciones, alcance), Saas.Acotar(documentosPorPagar, alcance),
                Saas.Acotar(documentosPorCobrar, alcance), Saas.Acotar(contratos, alcance), Saas.Acotar(pedidos, alcance),
                tiposCambio, bitacora, parametros, avisoFuente, preferencias,
                Saas.Acotar(documentosPorCobrarComparativo, alcance),
                transferencias is null ? null : Saas.Acotar(transferencias, alcance)));
        }).RequireAuthorization();
    }
}

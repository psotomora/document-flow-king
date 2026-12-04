using System.Data;
using System.Security.Claims;
using System.Text;
using Dapper;
using Fido2NetLib;
using Fido2NetLib.Objects;
using FlujoEfectivo.Api.Datos;
using FlujoEfectivo.Api.Modelos;
using FlujoEfectivo.Api.Seguridad;
using Microsoft.IdentityModel.Tokens;

namespace FlujoEfectivo.Api.Endpoints;

/// <summary>Passkeys (WebAuthn/FIDO2): registro por dispositivo e ingreso sin contraseña.</summary>
public static class PasskeyEndpoints
{
    public const string Parametro = "passkeysHabilitadas";
    public const int MaximoPorUsuario = 10;
    public const int MinutosDesafio = 5;
    public const string MensajeInvalida = "No se pudo verificar la llave de acceso. Intente nuevamente o ingrese con su contraseña.";
    public const string MensajeOrigen = "Las llaves de acceso requieren abrir Cash Flow desde su dirección segura (HTTPS).";

    public sealed record OrigenSeguro(string Origin, string RpId);
    public sealed record OpcionesRegistroRequest(string Contrasena);
    public sealed record RegistroRequest(Guid DesafioId, AuthenticatorAttestationRawResponse Respuesta, string Nombre);
    public sealed record IngresoRequest(Guid DesafioId, AuthenticatorAssertionRawResponse Respuesta);

    private sealed class UsuarioRegistro
    {
        public int UsuarioId { get; set; }
        public string NombreUsuario { get; set; } = "";
        public string NombreCompleto { get; set; } = "";
        public string? HashContrasena { get; set; }
        public bool Activo { get; set; }
    }

    private sealed class Llave
    {
        public Guid PasskeyId { get; set; }
        public int UsuarioId { get; set; }
        public string CredencialId { get; set; } = "";
        public byte[] ClavePublica { get; set; } = [];
        public long Contador { get; set; }
        public string? Transportes { get; set; }
        public string Nombre { get; set; } = "";
        public string RpId { get; set; } = "";
        public DateTime Creada { get; set; }
        public DateTime? UltimoUso { get; set; }
    }

    private sealed class LlaveUsuario
    {
        public Guid PasskeyId { get; set; }
        public int UsuarioId { get; set; }
        public string NombreUsuario { get; set; } = "";
        public string NombreCompleto { get; set; } = "";
        public string Perfil { get; set; } = "";
        public bool Activo { get; set; }
        public byte[] ClavePublica { get; set; } = [];
        public long Contador { get; set; }
        public string? Transportes { get; set; }
        public string RpId { get; set; } = "";
    }

    /// <summary>Solo el origen real del navegador define dominio y origen que debe firmar el dispositivo.</summary>
    public static OrigenSeguro? OrigenDe(string? valor)
    {
        if (!Uri.TryCreate(valor, UriKind.Absolute, out var uri)
            || !string.IsNullOrEmpty(uri.UserInfo)
            || uri.AbsolutePath != "/" || !string.IsNullOrEmpty(uri.Query) || !string.IsNullOrEmpty(uri.Fragment))
            return null;
        var local = uri.Host is "localhost" or "127.0.0.1";
        if (uri.Scheme != Uri.UriSchemeHttps && !(local && uri.Scheme == Uri.UriSchemeHttp)) return null;
        return new OrigenSeguro(uri.GetLeftPart(UriPartial.Authority), uri.Host);
    }

    /// <summary>Los Súper Administradores también tienen perfil administrador.</summary>
    public static bool PuedeConfigurar(ClaimsPrincipal usuario) => usuario.EsAdministrador();

    private static Fido2NetLib.Fido2 Crear(OrigenSeguro origen) => new(new Fido2Configuration
    {
        RPID = origen.RpId,
        RPName = "Aplix Cash Flow Insights",
        Origins = new HashSet<string>(StringComparer.OrdinalIgnoreCase) { origen.Origin },
        ChallengeSize = 32,
        Timeout = 60_000,
    });

    private static bool Habilitada(IDbConnection cn, int usuarioId)
    {
        var contexto = Saas.Contexto(cn, usuarioId);
        var clave = Saas.ClaveParametro(contexto is { EsPrincipal: false } ? contexto.InquilinoId : null, Parametro);
        return cn.ExecuteScalar<string?>("SELECT Valor FROM flujo.Parametro WHERE Clave = @clave", new { clave }) == "1";
    }

    private static bool AlgunaHabilitada(IDbConnection cn) => cn.ExecuteScalar<int>(
        """
        SELECT COUNT(1) FROM flujo.Parametro
        WHERE Valor = '1' AND (Clave = @clave OR Clave LIKE 't[0-9]%:' + @clave)
        """, new { clave = Parametro }) > 0;

    private static byte[] IdentificadorUsuario(int id) => Encoding.UTF8.GetBytes($"cashflow:{id}");

    /// <summary>Distingue las llaves nuevas de Cash Flow de otros sistemas Aplix en el mismo dominio.</summary>
    public static string IdentificadorPasskey(string valor) => $"{valor} · Cash Flow";

    private static string Credencial(byte[] id) => Base64UrlEncoder.Encode(id);

    private static PublicKeyCredentialDescriptor Descriptor(string credencialId, string? transportes)
    {
        var id = Base64UrlEncoder.DecodeBytes(credencialId);
        var valores = (transportes ?? "").Split(',', StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        var parsed = valores.Select(v => Enum.TryParse<AuthenticatorTransport>(v, true, out var t) ? t : (AuthenticatorTransport?)null)
            .Where(t => t is not null).Select(t => t!.Value).ToArray();
        return new PublicKeyCredentialDescriptor(PublicKeyCredentialType.PublicKey, id, parsed);
    }

    private static string GuardarDesafio(IDbConnection cn, string opciones, string tipo, int? usuarioId, string rpId)
    {
        cn.Execute("DELETE FROM flujo.PasskeyDesafio WHERE Vence < DATEADD(DAY, -1, SYSUTCDATETIME())");
        return cn.ExecuteScalar<Guid>(
            """
            INSERT INTO flujo.PasskeyDesafio (Opciones, UsuarioId, Tipo, RpId, Vence)
            OUTPUT INSERTED.DesafioId
            VALUES (@opciones, @usuarioId, @tipo, @rpId, DATEADD(MINUTE, @minutos, SYSUTCDATETIME()))
            """, new { opciones, usuarioId, tipo, rpId, minutos = MinutosDesafio }).ToString();
    }

    private static string? ConsumirDesafio(IDbConnection cn, Guid id, string tipo, int? usuarioId, string rpId) =>
        cn.QueryFirstOrDefault<string?>(
            """
            DELETE FROM flujo.PasskeyDesafio
            OUTPUT DELETED.Opciones
            WHERE DesafioId = @id AND Tipo = @tipo AND RpId = @rpId
              AND Vence >= SYSUTCDATETIME()
              AND ((@usuarioId IS NULL AND UsuarioId IS NULL) OR UsuarioId = @usuarioId)
            """, new { id, tipo, usuarioId, rpId });

    /// <summary>SQL Server no tiene entero sin signo: el contador FIDO2 (uint) se guarda como BIGINT.</summary>
    public static long ContadorSql(uint contador) => contador;

    private static IResult NoValida(int estado = 400) => Results.Json(new { mensaje = MensajeInvalida }, statusCode: estado);

    public static void MapPasskeys(this IEndpointRouteBuilder grupo)
    {
        grupo.MapGet("/auth/passkeys/disponible", (Db db) =>
        {
            using var cn = db.Abrir();
            return Results.Ok(new { habilitado = AlgunaHabilitada(cn) });
        }).AllowAnonymous();

        grupo.MapPost("/auth/passkeys/opciones", (HttpContext ctx, Db db) =>
        {
            var origen = OrigenDe(ctx.Request.Headers.Origin.ToString());
            if (origen is null) return Results.BadRequest(new { mensaje = MensajeOrigen });
            using var cn = db.Abrir();
            if (!AlgunaHabilitada(cn)) return Results.Json(new { mensaje = "El ingreso con Passkeys no está habilitado." }, statusCode: 403);
            var opciones = Crear(origen).GetAssertionOptions(new GetAssertionOptionsParams
            {
                AllowedCredentials = [],
                UserVerification = UserVerificationRequirement.Preferred,
            });
            var id = GuardarDesafio(cn, opciones.ToJson(), "ingreso", null, origen.RpId);
            return Results.Text($"{{\"desafioId\":\"{id}\",\"opciones\":{opciones.ToJson()}}}", "application/json");
        }).AllowAnonymous().RequireRateLimiting("passkeys");

        grupo.MapPost("/auth/passkeys/login", async (IngresoRequest datos, HttpContext ctx, Db db, TokenServicio tokens, ILoggerFactory logs) =>
        {
            var origen = OrigenDe(ctx.Request.Headers.Origin.ToString());
            if (origen is null) return Results.BadRequest(new { mensaje = MensajeOrigen });
            using var cn = db.Abrir();
            var json = ConsumirDesafio(cn, datos.DesafioId, "ingreso", null, origen.RpId);
            if (json is null || datos.Respuesta?.RawId is null) return NoValida(401);
            var credencialId = Credencial(datos.Respuesta.RawId);
            var llave = cn.QueryFirstOrDefault<LlaveUsuario>(
                """
                SELECT k.PasskeyId, k.UsuarioId, u.NombreUsuario, u.NombreCompleto,
                       p.Codigo AS Perfil, u.Activo, k.ClavePublica, k.Contador, k.Transportes, k.RpId
                FROM flujo.Passkey k
                INNER JOIN flujo.Usuario u ON u.UsuarioId = k.UsuarioId
                INNER JOIN flujo.Perfil p ON p.PerfilId = u.PerfilId
                WHERE k.CredencialId = @credencialId AND k.RpId = @rpId
                """, new { credencialId, rpId = origen.RpId });
            if (llave is null || !llave.Activo || !Habilitada(cn, llave.UsuarioId)) return NoValida(401);
            var bloqueo = Saas.BloqueoIngreso(Saas.Contexto(cn, llave.UsuarioId), DateTime.Today);
            if (bloqueo is not null) return Results.Json(new { mensaje = bloqueo }, statusCode: 403);

            VerifyAssertionResult verificacion;
            try
            {
                var opciones = AssertionOptions.FromJson(json);
                verificacion = await Crear(origen).MakeAssertionAsync(new MakeAssertionParams
                {
                    AssertionResponse = datos.Respuesta,
                    OriginalOptions = opciones,
                    StoredPublicKey = llave.ClavePublica,
                    StoredSignatureCounter = checked((uint)llave.Contador),
                    IsUserHandleOwnerOfCredentialIdCallback = (args, _) => Task.FromResult(
                        args.CredentialId.AsSpan().SequenceEqual(datos.Respuesta.RawId)
                        && args.UserHandle.AsSpan().SequenceEqual(IdentificadorUsuario(llave.UsuarioId))),
                }, ctx.RequestAborted);
            }
            catch (Exception ex)
            {
                logs.CreateLogger("Passkeys").LogWarning(ex, "Ingreso con Passkey rechazado en la verificación FIDO2 ({Seguimiento})", ctx.TraceIdentifier);
                return NoValida(401);
            }
            // La biblioteca devuelve un resultado solo si origen, desafío, firma y contador son válidos.
            cn.Execute(
                "UPDATE flujo.Passkey SET Contador = @contador, UltimoUso = SYSUTCDATETIME() WHERE PasskeyId = @id",
                new { contador = ContadorSql(verificacion.SignCount), id = llave.PasskeyId });
            var sesionId = SesionUnica.Abrir(cn, llave.UsuarioId);
            if (sesionId is null)
                return Results.Json(new
                {
                    codigo = "sesion_activa",
                    mensaje = "Este usuario ya tiene una sesión activa en otro equipo o navegador. Cierre esa sesión para poder ingresar.",
                }, statusCode: 409);
            var usuario = new UsuarioDto(llave.UsuarioId.ToString(), llave.NombreCompleto, llave.Perfil);
            var (token, expira) = tokens.Crear(usuario, sesionId);
            Db.Auditar(cn, llave.UsuarioId, llave.NombreCompleto, "Seguridad", llave.NombreUsuario, "Acceso",
                valorNuevo: "Inicio de sesión con Passkey");
            return Results.Ok(new LoginResponse(token, usuario, expira));
        }).AllowAnonymous().RequireRateLimiting("passkeys");

        grupo.MapGet("/auth/passkeys", (HttpContext ctx, Db db) =>
        {
            using var cn = db.Abrir();
            var llaves = cn.Query<Llave>(
                """
                SELECT PasskeyId, UsuarioId, Nombre, Creada, UltimoUso
                FROM flujo.Passkey WHERE UsuarioId = @id ORDER BY Creada DESC
                """, new { id = ctx.User.UsuarioId() })
                .Select(k => new { id = k.PasskeyId, k.Nombre, k.Creada, k.UltimoUso });
            return Results.Ok(llaves);
        }).RequireAuthorization();

        grupo.MapPost("/auth/passkeys/opciones-registro", (OpcionesRegistroRequest datos, HttpContext ctx, Db db) =>
        {
            var origen = OrigenDe(ctx.Request.Headers.Origin.ToString());
            if (origen is null) return Results.BadRequest(new { mensaje = MensajeOrigen });
            using var cn = db.Abrir();
            var id = ctx.User.UsuarioId();
            if (!Habilitada(cn, id)) return Results.Json(new { mensaje = "Un administrador debe habilitar Passkeys en Parámetros → Seguridad." }, statusCode: 403);
            var usuario = cn.QueryFirstOrDefault<UsuarioRegistro>(
                "SELECT UsuarioId, NombreUsuario, NombreCompleto, HashContrasena, Activo FROM flujo.Usuario WHERE UsuarioId = @id", new { id });
            if (usuario is null || !usuario.Activo || !Contrasenas.Verificar(datos.Contrasena ?? "", usuario.HashContrasena))
                return Results.BadRequest(new { mensaje = "La contraseña actual no es correcta." });
            var existentes = cn.Query<Llave>(
                "SELECT PasskeyId, UsuarioId, CredencialId, Transportes FROM flujo.Passkey WHERE UsuarioId = @id AND RpId = @rpId",
                new { id, rpId = origen.RpId }).ToList();
            if (existentes.Count >= MaximoPorUsuario)
                return Results.Json(new { mensaje = $"Puede registrar hasta {MaximoPorUsuario} llaves. Elimine una antes de agregar otra." }, statusCode: 409);
            var opciones = Crear(origen).RequestNewCredential(new RequestNewCredentialParams
            {
                User = new Fido2User
                {
                    Id = IdentificadorUsuario(id),
                    Name = IdentificadorPasskey(usuario.NombreUsuario),
                    DisplayName = IdentificadorPasskey(usuario.NombreCompleto),
                },
                ExcludeCredentials = existentes.Select(k => Descriptor(k.CredencialId, k.Transportes)).ToList(),
                AuthenticatorSelection = new AuthenticatorSelection
                {
                    ResidentKey = ResidentKeyRequirement.Required,
                    UserVerification = UserVerificationRequirement.Preferred,
                },
                AttestationPreference = AttestationConveyancePreference.None,
            });
            var desafioId = GuardarDesafio(cn, opciones.ToJson(), "registro", id, origen.RpId);
            return Results.Text($"{{\"desafioId\":\"{desafioId}\",\"opciones\":{opciones.ToJson()}}}", "application/json");
        }).RequireAuthorization().RequireRateLimiting("passkeys");

        grupo.MapPost("/auth/passkeys", async (RegistroRequest datos, HttpContext ctx, Db db, ILoggerFactory logs) =>
        {
            var origen = OrigenDe(ctx.Request.Headers.Origin.ToString());
            if (origen is null) return Results.BadRequest(new { mensaje = MensajeOrigen });
            var nombre = (datos.Nombre ?? "").Trim();
            if (nombre.Length is < 1 or > 100) return Results.BadRequest(new { mensaje = "Indique un nombre de hasta 100 caracteres." });
            using var cn = db.Abrir();
            var id = ctx.User.UsuarioId();
            if (!Habilitada(cn, id)) return Results.Json(new { mensaje = "Passkeys no está habilitado para su empresa." }, statusCode: 403);
            var json = ConsumirDesafio(cn, datos.DesafioId, "registro", id, origen.RpId);
            if (json is null || datos.Respuesta is null) return NoValida();
            // Igual que CRM+: solo la verificación criptográfica responde con el mensaje genérico;
            // un fallo al guardar llega al manejador global con su causa y seguimiento.
            RegisteredPublicKeyCredential credencial;
            try
            {
                var opciones = CredentialCreateOptions.FromJson(json);
                credencial = await Crear(origen).MakeNewCredentialAsync(new MakeNewCredentialParams
                {
                    AttestationResponse = datos.Respuesta,
                    OriginalOptions = opciones,
                    IsCredentialIdUniqueToUserCallback = (_, _) => Task.FromResult(true),
                }, ctx.RequestAborted);
            }
            catch (Exception ex)
            {
                logs.CreateLogger("Passkeys").LogWarning(ex, "Registro de Passkey rechazado en la verificación FIDO2 ({Seguimiento})", ctx.TraceIdentifier);
                return NoValida();
            }
            var credencialId = Credencial(credencial.Id);
            if (cn.ExecuteScalar<int>("SELECT COUNT(1) FROM flujo.Passkey WHERE CredencialId = @id", new { id = credencialId }) > 0)
                return Results.Json(new { mensaje = "Esta llave de acceso ya está registrada." }, statusCode: 409);
            cn.Execute(
                """
                INSERT INTO flujo.Passkey
                    (UsuarioId, CredencialId, ClavePublica, Contador, Transportes, Nombre, RpId)
                VALUES (@usuarioId, @credencialId, @clave, @contador, @transportes, @nombre, @rpId)
                """, new
                {
                    usuarioId = id,
                    credencialId,
                    clave = credencial.PublicKey,
                    contador = ContadorSql(credencial.SignCount),
                    transportes = credencial.Transports is null ? null : string.Join(',', credencial.Transports.Select(t => t.ToString())),
                    nombre,
                    rpId = origen.RpId,
                });
            Db.Auditar(cn, id, ctx.User.NombreUsuario(), "Seguridad", nombre, "Creación", valorNuevo: "Passkey registrada");
            return Results.Ok(new { mensaje = "Llave de acceso registrada." });
        }).RequireAuthorization().RequireRateLimiting("passkeys");

        grupo.MapDelete("/auth/passkeys/{id:guid}", (Guid id, HttpContext ctx, Db db) =>
        {
            using var cn = db.Abrir();
            var usuarioId = ctx.User.UsuarioId();
            var nombre = cn.ExecuteScalar<string?>(
                "SELECT Nombre FROM flujo.Passkey WHERE PasskeyId = @id AND UsuarioId = @usuarioId", new { id, usuarioId });
            if (nombre is null) return Results.NotFound(new { mensaje = "La llave no existe o no pertenece a su usuario." });
            cn.Execute("DELETE FROM flujo.Passkey WHERE PasskeyId = @id AND UsuarioId = @usuarioId", new { id, usuarioId });
            Db.Auditar(cn, usuarioId, ctx.User.NombreUsuario(), "Seguridad", nombre, "Eliminación", valorAnterior: "Passkey registrada");
            return Results.Ok(new { mensaje = "Llave de acceso eliminada." });
        }).RequireAuthorization();
    }
}

using System.Net;
using System.Text.RegularExpressions;

namespace FlujoEfectivo.Api.Datos;

/// <summary>Plantilla por empresa del correo que acompaña el PDF del estado de cuenta.</summary>
public static class PlantillaEstadoCuenta
{
    public const string ClaveAsunto = "correoEstadoCuentaAsunto";
    public const string ClaveCuerpo = "correoEstadoCuentaCuerpo";
    public const int MaxAsunto = 200;
    public const int MaxCuerpo = 4000;

    public const string AsuntoDefecto = "Estado de cuenta · {{cliente}}";
    public const string CuerpoDefecto =
        "Estimado(a) {{contacto}}:\n\n" +
        "Adjunto encontrará su estado de cuenta con el desglose de las facturas pendientes al {{fecha}}.\n\n" +
        "Cordialmente,\nAdministración Aplix\nTheronix, S. A.";

    public sealed record Resultado(string Asunto, string CuerpoHtml);

    public static string? ValidarMensaje(string? adicional, string? personalizado) =>
        (adicional?.Length ?? 0) > MaxCuerpo || (personalizado?.Length ?? 0) > MaxCuerpo
            ? "El mensaje no puede exceder 4000 caracteres."
            : null;

    public static Resultado Renderizar(
        IReadOnlyDictionary<string, string> parametros,
        string cliente,
        string? contacto,
        string? compania,
        string fecha,
        string? mensajeAdicional,
        string? cuerpoPersonalizado = null)
    {
        var valores = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase)
        {
            ["cliente"] = cliente,
            ["contacto"] = string.IsNullOrWhiteSpace(contacto) ? cliente : contacto.Trim(),
            ["compania"] = compania?.Trim() ?? "",
            ["fecha"] = fecha,
        };

        string Aplicar(string plantilla) => Regex.Replace(
            plantilla,
            @"\{\{(cliente|contacto|compania|fecha)\}\}",
            m => valores[m.Groups[1].Value],
            RegexOptions.IgnoreCase);

        var asuntoGuardado = parametros.GetValueOrDefault(ClaveAsunto);
        var cuerpoGuardado = parametros.GetValueOrDefault(ClaveCuerpo);
        var asunto = Aplicar(string.IsNullOrWhiteSpace(asuntoGuardado) ? AsuntoDefecto : asuntoGuardado)
            .Replace('\r', ' ').Replace('\n', ' ').Trim();
        var texto = cuerpoPersonalizado is not null
            ? Aplicar(cuerpoPersonalizado)
            : Aplicar(string.IsNullOrWhiteSpace(cuerpoGuardado) ? CuerpoDefecto : cuerpoGuardado);
        var cuerpo = "<p>" + Html(texto) + "</p>";

        var libre = (mensajeAdicional ?? "").Trim();
        if (cuerpoPersonalizado is null && libre.Length > 0) cuerpo += "<p>" + Html(libre) + "</p>";

        return new Resultado(asunto, cuerpo);
    }

    private static string Html(string texto) =>
        WebUtility.HtmlEncode(texto)
            .Replace("\r\n", "\n")
            .Replace('\r', '\n')
            .Replace("\n", "<br/>");
}

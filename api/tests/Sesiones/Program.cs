using FlujoEfectivo.Api.Seguridad;

static void Exigir(bool cumple, string regla)
{
    if (!cumple) throw new Exception(regla);
    Console.WriteLine($"PASS: {regla}");
}

using var cn = new ConexionSesiones { SuperAdministrador = true };
var original = cn.Sesion;
var primera = SesionUnica.Abrir(cn, 7);
var segunda = SesionUnica.Abrir(cn, 7);
Exigir(primera is not null && segunda is not null && primera != segunda && cn.Sesion == original,
    "Dos ingresos de Superadmin crean sesiones distintas sin desplazar ninguna");
Exigir(SesionUnica.Validar(cn, 7, primera!.Value) && SesionUnica.Validar(cn, 7, segunda!.Value),
    "Los dos tokens de Superadmin siguen válidos simultáneamente");
SesionUnica.Cerrar(cn, 7, primera.Value);
Exigir(cn.Sesion == original && SesionUnica.Validar(cn, 7, segunda!.Value),
    "Salir de un equipo no cierra el otro equipo del Superadmin");
cn.SuperAdministrador = false;
Exigir(!SesionUnica.Validar(cn, 7, primera.Value) && !SesionUnica.Validar(cn, 7, segunda!.Value),
    "Retirar Superadmin elimina inmediatamente la excepción de ambos tokens");

cn.Sesion = null;
var normal = SesionUnica.Abrir(cn, 7);
Exigir(normal is not null && SesionUnica.Abrir(cn, 7) is null && cn.Sesion == normal,
    "Usuario sin Superadmin conserva sesión única y el segundo ingreso no desplaza al primero");
Exigir(SesionUnica.Validar(cn, 7, normal!.Value) && !SesionUnica.Validar(cn, 7, Guid.NewGuid()),
    "Usuario normal solo puede usar el identificador registrado");
SesionUnica.Cerrar(cn, 7, Guid.NewGuid());
Exigir(cn.Sesion == normal, "Cerrar un identificador ajeno no interrumpe la sesión normal");
SesionUnica.Cerrar(cn, 7, normal.Value);
Exigir(!SesionUnica.Validar(cn, 7, normal.Value) && SesionUnica.Abrir(cn, 7) is not null,
    "Salir libera la sesión normal y permite volver a ingresar");

cn.SuperAdministrador = true;
cn.Activo = false;
Exigir(!SesionUnica.Validar(cn, 7, primera.Value), "Desactivar el Superadmin invalida la excepción");
cn.Activo = true;
Exigir(!SesionUnica.Validar(cn, 999, primera.Value), "Un usuario inexistente no obtiene excepción");
cn.EsquemaSaas = false;
cn.Sesion = null;
var anterior = SesionUnica.Abrir(cn, 7);
Exigir(anterior is not null && SesionUnica.Abrir(cn, 7) is null,
    "Sin la columna de Superadmin se conserva sesión única sin consultas inválidas");
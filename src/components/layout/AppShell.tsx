import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  Briefcase,
  ChevronDown,
  BarChart3,
  ArrowLeftRight,
  Banknote,
  BookLock,
  Building2,
  CalendarClock,
  FileSpreadsheet,
  FileText,
  KeyRound,
  Landmark,
  LogOut,
  Menu,
  PiggyBank,
  Receipt,
  ShieldCheck,
  Settings2,
  ShoppingCart,
  TrendingDown,
  TrendingUp,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { filtrarPorCompania, useApp } from "@/contexto/AppContexto";
import { AvisoLicencia } from "@/components/comunes/AvisoLicencia";

import { formatearFecha, formatearNumero } from "@/lib/formato";
import { opcionDeRuta, puedeVer } from "@/lib/permisos";
import { cn } from "@/lib/utils";
import { useFiltroGuardado } from "@/lib/preferencias";
import { useSesionSaas } from "@/lib/empresas";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "@/components/ui/sheet";

import { VersionApp } from "@/components/layout/VersionApp";
import { ConexionApi } from "@/components/layout/ConexionApi";
import { IndicadorConexion } from "@/components/layout/IndicadorConexion";
import {
  estadoLicencia,
  licenciaDisponible,
  type EstadoLicencia,
} from "@/lib/licencia";
import logoAplix from "@/assets/aplix-isotipo.png";
// El grupo null se muestra sin encabezado (opción independiente).
const navegacion = [
  {
    grupo: null,
    items: [{ to: "/", etiqueta: "Tablero", icono: BarChart3 }],
  },
  {
    grupo: "Operación",
    items: [
      { to: "/pedidos", etiqueta: "Pedidos pendientes", icono: ShoppingCart },
      { to: "/contratos", etiqueta: "Contratos", icono: CalendarClock },
      { to: "/facturas", etiqueta: "Facturas por cobrar", icono: FileText },
      { to: "/pagos", etiqueta: "Pagos recibidos", icono: Receipt },
      { to: "/documentos-pagar", etiqueta: "Documentos por pagar", icono: Receipt },
      { to: "/erogaciones", etiqueta: "Erogaciones", icono: Banknote },
    ],
  },
  {
    grupo: "Proyección",
    items: [
      { to: "/proyeccion", etiqueta: "Proyección de cobros", icono: TrendingUp },
      { to: "/proyeccion-gastos", etiqueta: "Proyección de gastos", icono: TrendingDown },
    ],
  },
  {
    grupo: "Información",
    items: [
      { to: "/bancos", etiqueta: "Saldo por banco", icono: Landmark },
      { to: "/consolidado", etiqueta: "Saldo consolidado", icono: PiggyBank },
      { to: "/movimientos", etiqueta: "Movimientos bancarios", icono: ArrowLeftRight },
      { to: "/documentos-cobrar", etiqueta: "Reporte de documentos", icono: FileText },
    ],
  },
  {
    grupo: "Administración",
    items: [
      { to: "/catalogos", etiqueta: "Catálogos", icono: Building2 },
      { to: "/parametros", etiqueta: "Parámetros", icono: Settings2 },
      { to: "/bitacora", etiqueta: "Bitácora", icono: BookLock },
      { to: "/acceso", etiqueta: "Usuarios y perfiles", icono: FileSpreadsheet },
      { to: "/empresas", etiqueta: "Empresas", icono: Briefcase },
      { to: "/licencia", etiqueta: "Licencia", icono: KeyRound },
    ],
  },
] as const;


export function AppShell({ children }: { children: ReactNode }) {
  const {
    companias,
    companiaActiva,
    setCompaniaActiva,
    usuario,
    usuarios,
    cambiarUsuario,
    hoy,
    tipoCambio,
    modoApi,
    cerrarSesion,
  } = useApp();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const navegar = useNavigate();
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [licencia, setLicencia] = useState<EstadoLicencia | null>(null);
  // El panel móvil se cierra al cambiar de pantalla.
  useEffect(() => setMenuAbierto(false), [pathname]);

  useEffect(() => {
    if (!licenciaDisponible()) return;
    let activo = true;
    void estadoLicencia()
      .then((estado) => {
        if (activo) setLicencia(estado);
      })
      .catch(() => {
        // El estado de la licencia no debe impedir el uso del menú.
      });
    return () => {
      activo = false;
    };
  }, []);

  const detalleLicencia = licencia
    ? {
        vigente: { etiqueta: "Vigente", tono: "text-exito" },
        porVencer: { etiqueta: "Próxima a vencer", tono: "text-advertencia-foreground" },
        gracia: { etiqueta: "Periodo de gracia", tono: "text-destructive" },
        bloqueada: { etiqueta: "Bloqueada", tono: "text-destructive" },
        ausente: { etiqueta: "Sin licencia", tono: "text-destructive" },
        libre: { etiqueta: "No requerida", tono: "text-sidebar-foreground/70" },
      }[licencia.estado]
    : null;

  // Opciones ocultas para el usuario según sus permisos de visibilidad.
  const sesionSaas = useSesionSaas(modoApi ? 1 : 0);
  const rutaVisible = (item: { to: string }) => {
    // Empresas solo para el Súper Administrador de Aplix.
    if (item.to === "/empresas") return !!sesionSaas?.superAdministrador;
    // Licencia: mismo permiso que Parámetros, donde estaba antes.
    if (item.to === "/licencia") {
      const parametros = opcionDeRuta("/parametros");
      return !parametros || puedeVer(usuario, parametros.clave);
    }
    const opcion = opcionDeRuta(item.to);
    return !opcion || puedeVer(usuario, opcion.clave);
  };
  // Grupos del menú expandidos; la primera vez todos aparecen colapsados.
  const [gruposAbiertos, setGruposAbiertos] = useFiltroGuardado<string[]>("menu", "gruposAbiertos", []);
  const alternarGrupo = (grupo: string) =>
    setGruposAbiertos((prev) => (prev.includes(grupo) ? prev.filter((g) => g !== grupo) : [...prev, grupo]));
  const secciones = navegacion.map((seccion) => ({
    grupo: seccion.grupo,
    items: [...seccion.items],
  }));

  const opcionActual = opcionDeRuta(pathname);
  const accesoDenegado = !!opcionActual && !puedeVer(usuario, opcionActual.clave);

  // Sin permiso para el Tablero, se abre la primera opción visible del menú.
  const primeraVisible = secciones
    .flatMap((s) => s.items)
    .find((i) => i.to !== "/" && rutaVisible(i))?.to;
  useEffect(() => {
    if (pathname === "/" && accesoDenegado && primeraVisible) {
      void navegar({ to: primeraVisible as "/" });
    }
  }, [pathname, accesoDenegado, primeraVisible, navegar]);


  /** Contenido del menú, compartido por la barra fija de escritorio y el panel móvil. */
  const contenidoMenu = (alNavegar?: () => void) => (
    <>
        <div className="flex flex-col items-center border-b border-sidebar-border px-5 py-4">
          <img
            src={logoAplix}
            alt="Aplix"
            className="mb-2 h-10 w-auto object-contain"
          />
          <div className="text-center leading-tight">
            <p className="text-sm font-semibold">Aplix Cash Flow Insights</p>
            <p className="text-xs text-sidebar-foreground/70">Flujo de Efectivo</p>
          </div>
        </div>


        <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
          {secciones.map((seccion) => (
            <div key={seccion.grupo ?? "tablero"}>
              {seccion.grupo ? (
                <button
                  type="button"
                  onClick={() => alternarGrupo(seccion.grupo!)}
                  aria-expanded={gruposAbiertos.includes(seccion.grupo)}
                  className="flex w-full items-center justify-between rounded px-2 pb-1.5 text-[11px] font-semibold tracking-wider text-sidebar-foreground/50 uppercase hover:text-sidebar-foreground/80"
                >
                  {seccion.grupo}
                  <ChevronDown
                    className={cn("size-3.5 transition-transform", gruposAbiertos.includes(seccion.grupo) ? "" : "-rotate-90")}
                  />
                </button>
              ) : null}
              {seccion.grupo && !gruposAbiertos.includes(seccion.grupo) ? null : (
              <ul className="space-y-0.5">
                {seccion.items.filter(rutaVisible).map((item) => {
                  const activo =
                    item.to === "/" ? pathname === "/" : pathname.startsWith(item.to);
                  const Icono = item.icono;
                  return (
                    <li key={item.to}>
                      <Link
                        onClick={alNavegar}
                        to={item.to}
                        className={cn(
                          "flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm transition-colors",
                          activo
                            ? "bg-sidebar-accent font-medium text-sidebar-accent-foreground"
                            : "text-sidebar-foreground/80 hover:bg-sidebar-accent/60 hover:text-sidebar-accent-foreground",
                        )}
                      >
                        <Icono className="size-4 shrink-0" />
                        <span className="truncate">{item.etiqueta}</span>
                      </Link>
                    </li>
                  );
                })}
              </ul>
              )}
            </div>
          ))}
        </nav>

        <div className="space-y-1 border-t border-sidebar-border px-4 py-3 text-[11px] text-sidebar-foreground/60">
          <p className="text-xs font-medium text-sidebar-foreground/90">{usuario.nombre}</p>
          <p className="capitalize">Perfil: {usuario.perfil}</p>
          <p className="truncate">
            Compañía:{" "}
            {companias.length === 1
              ? companias[0]?.nombre
              : companiaActiva === "todas"
              ? "Todas las compañías"
              : (companias.find((c) => c.id === companiaActiva)?.nombre ?? "—")}
          </p>
          <p>Fecha de corte: {formatearFecha(hoy)}</p>
          {licencia && detalleLicencia ? (
            <Link
              to="/licencia"
              onClick={() => alNavegar?.()}
              className="my-2 block border-y border-sidebar-border py-2 hover:text-sidebar-foreground"
            >
              <p className="flex items-center gap-1.5 text-xs font-medium text-sidebar-foreground/90">
                <ShieldCheck className="size-3.5 shrink-0" />
                Licencia
              </p>
              <p className={cn("mt-1 font-medium", detalleLicencia.tono)}>
                Estado: {detalleLicencia.etiqueta}
              </p>
              {licencia.vence ? <p>Vence: {formatearFecha(licencia.vence)}</p> : null}
            </Link>
          ) : null}
          <VersionApp />
          <Button
            variant="ghost"
            size="sm"
            className="mt-2 w-full justify-start gap-2 text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
            onClick={() => {
              alNavegar?.();
              cerrarSesion();
              // Ruta válida para que el ingreso se muestre aunque la URL actual no exista.
              void navegar({ to: "/" });
            }}
          >
            <LogOut className="size-4" />
            Cerrar sesión
          </Button>
        </div>

    </>
  );

  return (
    <div className="flex min-h-screen bg-background">
      <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-sidebar-border bg-sidebar text-sidebar-foreground lg:flex">
        {contenidoMenu()}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex flex-wrap items-center gap-3 border-b border-border bg-card/95 px-4 py-3 backdrop-blur lg:px-6">
          <Sheet open={menuAbierto} onOpenChange={setMenuAbierto}>
            <SheetTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="lg:hidden"
                aria-label="Abrir menú de navegación"
              >
                <Menu className="size-5" />
              </Button>
            </SheetTrigger>
            <SheetContent
              side="left"
              className="flex w-[17rem] flex-col border-sidebar-border bg-sidebar p-0 text-sidebar-foreground"
            >
              <SheetTitle className="sr-only">Menú de navegación</SheetTitle>
              {contenidoMenu(() => setMenuAbierto(false))}
            </SheetContent>
          </Sheet>

          {companias.length > 1 ? <div className="flex min-w-0 items-center gap-2">
            <span className="text-xs font-medium text-muted-foreground">Compañía</span>
            <Select
              value={companiaActiva}
              onValueChange={(v) => setCompaniaActiva(v as string)}
            >
              <SelectTrigger aria-label="Seleccionar compañía" className="h-8 w-full max-w-[11rem] sm:w-44">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todas">Todas las compañías</SelectItem>
                {companias.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.codigo} — {c.nombre}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div> : null}

          <div className="hidden items-center gap-1.5 rounded-md border border-border bg-muted px-2.5 py-1 text-xs md:flex">
            <span className="text-muted-foreground">Tipo de cambio</span>
            <span className="font-mono font-medium tabular-nums">
              ₡{formatearNumero(tipoCambio)}
            </span>
          </div>

          <IndicadorConexion />

          <div className="ml-auto flex min-w-0 items-center gap-2">
            <ConexionApi />
            {modoApi ? (
              <div className="flex flex-col items-end leading-tight">
                <span className="text-xs font-medium text-foreground">{usuario.nombre}</span>
                <span className="text-[11px] capitalize text-muted-foreground">
                  {usuario.perfil}
                </span>
              </div>
            ) : (
              <Select value={usuario.id} onValueChange={cambiarUsuario}>
                <SelectTrigger className="h-8 w-44 sm:w-56">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {usuarios.map((u) => (
                    <SelectItem key={u.id} value={u.id}>
                      {u.nombre} · {u.perfil}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          </div>
        </header>

        <main className="min-w-0 flex-1 space-y-6 px-4 py-6 lg:px-6">
          <AvisoLicencia />

          {accesoDenegado ? (
            <div className="rounded-lg border border-border bg-card p-6">
              <p className="text-sm font-medium">Opción no disponible</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Su usuario no tiene habilitada la opción «{opcionActual?.etiqueta}». Solicite el
                permiso a un administrador del sistema.
              </p>
            </div>
          ) : (
            children
          )}
        </main>
      </div>
    </div>
  );
}

export { filtrarPorCompania };

import { puedeEditarPagosRecibidos, type CambiosPagoRecibido } from "@/lib/edicion-pagos";
import { marcarPagado, puedeMarcarPagado, quitarMarcaPagado } from "@/lib/pago-cash-flow";
import { validarReferenciaPago } from "@/lib/referencias-pago";
import { erogacionDeDocumento, validarPagoDocumento, type DatosPagoDocumento } from "@/lib/pago-documento-erogacion";
import { marcarSaldada, quitarMarcaSaldada } from "@/lib/saldada-cash-flow";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { toast } from "sonner";
import * as semilla from "@/data/semilla";
import type {
  Banco,
  Compania,
  Contrato,
  DocumentoPorCobrar,
  DocumentoPorPagar,
  Erogacion,
  Factura,
  OperacionBitacora,
  Pago,
  Pedido,
  Perfil,
  RegistroBitacora,
  TipoCambio,
  Transferencia,
  Usuario,
} from "@/data/tipos";
import { calcularFacturas, type FacturaCalculada } from "@/lib/calculos";
import { api, ErrorApi, guardarToken, hayApi, obtenerToken } from "@/lib/api";
import { MS_LATIDO_SESION } from "@/lib/sesion-unica";
import { ingresarConPasskey } from "@/lib/passkeys";
import { clavePreferenciasDemo, leerPreferenciasDemo, resolverCompaniaActiva } from "@/lib/filtros-guardados";
import {
  contratosPorFacturarDelMes,
  pedidosPendientesDeContratos,
  type ContratoDelMes,
} from "@/lib/contratos";


let contador = 0;
const nuevoId = (prefijo: string) => `${prefijo}-${Date.now().toString(36)}-${contador++}`;

/** Respuesta de GET /estado en la API .NET. */
interface EstadoServidor {
  usuario: Usuario;
  usuarios?: Usuario[];
  companias: Compania[];
  bancos: Banco[];
  facturas: Factura[];
  pagos: Pago[];
  erogaciones: Erogacion[];
  transferencias?: Transferencia[];
  documentosPorPagar?: DocumentoPorPagar[];
  documentosPorCobrar?: DocumentoPorCobrar[];
  /** Documentos por cobrar usados exclusivamente por el Comparativo anual (solo FACTURA). */
  documentosPorCobrarComparativo?: DocumentoPorCobrar[];
  contratos: Contrato[];
  pedidos: Pedido[];
  tiposCambio: TipoCambio[];
  bitacora: RegistroBitacora[];
  parametros?: Record<string, string>;
  preferencias?: Record<string, string>;
  avisoFuenteExterna?: string | null;
}

/** Clave del parámetro que indica si los pedidos se leen de una fuente externa. */
export const PARAM_PEDIDOS_FUENTE_EXTERNA = "pedidosFuenteExterna";
/** Clave del parámetro que indica si las facturas se leen de una fuente externa. */
export const PARAM_FACTURAS_FUENTE_EXTERNA = "facturasFuenteExterna";
/** Clave del parámetro que indica si los documentos por pagar se leen de una fuente externa. */
export const PARAM_DOCUMENTOS_PAGO_FUENTE_EXTERNA = "documentosPagoFuenteExterna";
/** Clave del parámetro que indica si los documentos por cobrar se leen de una fuente externa. */
export const PARAM_DOCUMENTOS_COBRO_FUENTE_EXTERNA = "documentosCobroFuenteExterna";
/** Clave del parámetro que indica si los contratos recurrentes se leen de una fuente externa. */
export const PARAM_CONTRATOS_FUENTE_EXTERNA = "contratosFuenteExterna";
/** Clave del subparámetro que indica cuál es la fuente externa (compartida por pedidos y facturas). */
export const PARAM_PEDIDOS_FUENTE_ORIGEN = "pedidosFuenteOrigen";
/** Fuentes externas de pedidos disponibles. */
export const FUENTES_PEDIDOS: { valor: string; etiqueta: string }[] = [
  { valor: "SoftlandERP", etiqueta: "SoftlandERP" },
];
export const FUENTE_PEDIDOS_DEFECTO = "SoftlandERP";
/** Preferencia que recuerda el último mes revisado de contratos por facturar. */
export const PREF_CONTRATOS_MES_REVISADO = "contratosMesRevisado";
/** Preferencias de los filtros de la subsección de contratos del mes. */
export const PREF_CONTRATOS_MES_FILTROS = "contratosMesFiltros";
/** Marcas históricas de contratos del mes indicados como pagados por el usuario. */
export const PREF_CONTRATOS_MES_PAGADOS = "contratosMesPagados";
/** Facturas asignadas manualmente a cada línea de contratos por facturar del mes. */
export const PREF_CONTRATOS_MES_FACTURAS = "contratosMesFacturas";
/** Histórico de meses cerrados de contratos por facturar. */
export const PREF_CONTRATOS_MES_HISTORICO = "contratosMesHistorico";
/** Líneas del mes trasladadas manualmente al histórico (salen de la lista activa). */
export const PREF_CONTRATOS_MES_TRASLADADOS = "contratosMesTrasladados";
/** Parámetro: al cambio de mes se archivan los contratos del mes anterior y se limpia la lista. */
export const PARAM_CONTRATOS_MES_LIMPIAR = "contratosMesLimpiar";
/** Parámetro: la instalación corresponde a un equipo o servidor del cliente. */
export const PARAM_INSTALACION_CLIENTE = "instalacionCliente";
/** Parámetro por empresa: permite registrar y usar Passkeys. */
export const PARAM_PASSKEYS_HABILITADAS = "passkeysHabilitadas";

/** Línea archivada de un mes ya cerrado. */
export interface LineaHistoricoContrato {
  contratoId: string;
  companiaId: string;
  numero: string;
  cliente: string;
  periodicidad: string;
  fecha: string;
  moneda: string;
  monto: number;
  pagado: boolean;
  documento?: string;
}

/** Mes cerrado de contratos por facturar. */
export interface MesHistoricoContratos {
  mes: string;
  archivadoEn: string;
  lineas: LineaHistoricoContrato[];
}

const PARAMETROS_DEFECTO: Record<string, string> = {
  [PARAM_PEDIDOS_FUENTE_EXTERNA]: "0",
  [PARAM_FACTURAS_FUENTE_EXTERNA]: "0",
  [PARAM_DOCUMENTOS_PAGO_FUENTE_EXTERNA]: "0",
  [PARAM_DOCUMENTOS_COBRO_FUENTE_EXTERNA]: "0",
  [PARAM_CONTRATOS_FUENTE_EXTERNA]: "0",
  [PARAM_CONTRATOS_MES_LIMPIAR]: "0",
  [PARAM_INSTALACION_CLIENTE]: "0",
  [PARAM_PASSKEYS_HABILITADAS]: "0",
  [PARAM_PEDIDOS_FUENTE_ORIGEN]: FUENTE_PEDIDOS_DEFECTO,
};

interface EstadoApp {
  hoy: string;
  usuario: Usuario;
  usuarios: Usuario[];
  perfil: Perfil;
  autenticado: boolean;
  sesionCerrada: boolean;
  modoApi: boolean;
  cargando: boolean;
  errorApi: string | null;
  companiaActiva: string | "todas";
  companias: Compania[];
  bancos: Banco[];
  facturas: Factura[];
  pagos: Pago[];
  erogaciones: Erogacion[];
  transferencias: Transferencia[];
  documentosPorPagar: DocumentoPorPagar[];
  documentosPorCobrar: DocumentoPorCobrar[];
  documentosPorCobrarComparativo: DocumentoPorCobrar[];
  contratos: Contrato[];
  pedidos: Pedido[];
  tiposCambio: TipoCambio[];
  tipoCambio: number;
  bitacora: RegistroBitacora[];
  parametros: Record<string, string>;
  /** Preferencias personales del usuario (filtros recordados). */
  preferencias: Record<string, string>;
  actualizarPreferencia: (clave: string, valor: string) => void;
  /** Contratos activos que deben facturarse en el mes corriente. */
  contratosDelMes: ContratoDelMes[];
  /** Meses ya cerrados y archivados de contratos por facturar. */
  contratosMesHistorico: MesHistoricoContratos[];
  /** Claves `contratoId|fecha` de líneas del mes marcadas como pagadas. */
  contratosMesPagados: Set<string>;
  /** Traslada al histórico las líneas indicadas y las saca de la lista del mes. */
  trasladarContratosMes: (lineas: LineaHistoricoContrato[]) => Promise<void>;
  /** Si está activo, al cambio de mes se archiva y limpia la lista del mes anterior. */
  contratosMesLimpiar: boolean;
  /** Si está activo, la instalación es de un cliente y no muestra la emisión de licencias. */
  instalacionCliente: boolean;
  pedidosFuenteExterna: boolean;
  facturasFuenteExterna: boolean;
  documentosPagoFuenteExterna: boolean;
  documentosCobroFuenteExterna: boolean;
  contratosFuenteExterna: boolean;
  pedidosFuenteOrigen: string;
  /** Mensaje del servidor cuando la fuente externa está activa pero no pudo leerse. */
  avisoFuenteExterna: string | null;
  actualizarParametro: (clave: string, valor: string) => Promise<boolean>;
  facturasCalculadas: FacturaCalculada[];
  puedeEditar: boolean;
  esAdministrador: boolean;
  iniciarSesion: (usuarioId: string) => void;
  autenticar: (usuario: string, contrasena: string) => Promise<void>;
  autenticarConPasskey: () => Promise<void>;
  /** Entra a la aplicación con los datos de prueba, sin conectarse a SQL Server. */
  entrarDemostracion: () => void;
  recargar: () => Promise<void>;
  cerrarSesion: () => void;
  volverAlLogin: () => void;

  cambiarUsuario: (usuarioId: string) => void;
  crearUsuario: (datos: {
    nombre: string;
    nombreUsuario: string;
    correo?: string;
    perfil: Perfil;
    activo: boolean;
    contrasena?: string;
    verBancos?: boolean;
    verConsolidado?: boolean;
    verErogaciones?: boolean;
    verProyeccion?: boolean;
    verCatalogos?: boolean;
    verTablero?: boolean;
    editarErogaciones?: boolean;
    asignarFacturaContrato?: boolean;
    trasladarContratosHistorico?: boolean;
    editarTransferencias?: boolean;
    editarCatalogos?: boolean;
    editarProyeccionGastos?: boolean;
    editarPagosRecibidos?: boolean;
  }) => Promise<void>;
  actualizarUsuario: (
    id: string,
    cambios: {
      nombre?: string;
      nombreUsuario?: string;
      correo?: string;
      perfil?: Perfil;
      activo?: boolean;
      contrasena?: string;
      verBancos?: boolean;
      verConsolidado?: boolean;
      verErogaciones?: boolean;
      verProyeccion?: boolean;
      verCatalogos?: boolean;
    verTablero?: boolean;
      editarErogaciones?: boolean;
      asignarFacturaContrato?: boolean;
      trasladarContratosHistorico?: boolean;
      editarTransferencias?: boolean;
      editarCatalogos?: boolean;
      editarProyeccionGastos?: boolean;
      editarPagosRecibidos?: boolean;
    },
  ) => Promise<void>;
  eliminarUsuario: (id: string) => Promise<void>;
  setCompaniaActiva: (id: string | "todas") => void;
  agregarFactura: (f: Omit<Factura, "id">) => void;
  eliminarFactura: (id: string) => void;
  agregarPago: (p: Omit<Pago, "id">) => Promise<boolean>;
  actualizarPago: (id: string, cambios: CambiosPagoRecibido) => Promise<boolean>;
  eliminarPago: (id: string) => void;
  agregarErogacion: (e: Omit<Erogacion, "id">) => void;
  actualizarErogacion: (id: string, cambios: Omit<Erogacion, "id">) => void;
  eliminarErogacion: (id: string) => void;
  agregarDocumentoPorPagar: (d: Omit<DocumentoPorPagar, "id">) => void;
  actualizarDocumentoPorPagar: (id: string, cambios: Partial<DocumentoPorPagar>) => void;
  eliminarDocumentoPorPagar: (id: string) => void;
  marcarPagoDocumento: (id: string, fechaPago: string, nota: string | null, pago?: DatosPagoDocumento) => Promise<boolean>;
  marcarFacturaSaldada: (id: string, fecha: string, nota: string | null) => Promise<boolean>;
  quitarFacturaSaldada: (id: string) => Promise<boolean>;
  quitarPagoDocumento: (id: string, soloEstado?: boolean) => Promise<boolean>;
  agregarDocumentoPorCobrar: (d: Omit<DocumentoPorCobrar, "id">) => void;
  actualizarDocumentoPorCobrar: (id: string, cambios: Partial<DocumentoPorCobrar>) => void;
  eliminarDocumentoPorCobrar: (id: string) => void;
  agregarContrato: (c: Omit<Contrato, "id">) => void;
  actualizarContrato: (id: string, cambios: Partial<Contrato>) => void;
  eliminarContrato: (id: string) => void;
  agregarPedido: (p: Omit<Pedido, "id">) => void;
  actualizarPedido: (id: string, cambios: Partial<Pedido>) => void;
  eliminarPedido: (id: string) => void;
  agregarTransferencia: (t: Omit<Transferencia, "id">) => void;
  actualizarTransferencia: (id: string, t: Omit<Transferencia, "id">) => void;
  eliminarTransferencia: (id: string) => void;
  agregarCompania: (c: Omit<Compania, "id">) => Promise<boolean>;
  actualizarCompania: (id: string, c: Omit<Compania, "id">) => Promise<boolean>;
  agregarBanco: (b: Omit<Banco, "id">) => void;
  actualizarBanco: (id: string, cambios: Partial<Banco>) => void;
  registrarTipoCambio: (valor: number, nota?: string) => void;
  importarLote: (datos: {
    facturas?: Omit<Factura, "id">[];
    pagos?: Omit<Pago, "id">[];
    erogaciones?: Omit<Erogacion, "id">[];
  }) => void;
  reiniciar: () => void;
}

const Contexto = createContext<EstadoApp | null>(null);

export function ProveedorApp({ children }: { children: ReactNode }) {
  const [modoApi, setModoApi] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [errorApi, setErrorApi] = useState<string | null>(null);
  // La aplicación siempre arranca en la pantalla de inicio de sesión.
  const [autenticado, setAutenticado] = useState(false);

  const [sesionCerrada, setSesionCerrada] = useState(false);
  const [usuario, setUsuario] = useState<Usuario>(semilla.usuarios[0]!);
  const [usuarios, setUsuarios] = useState<Usuario[]>(semilla.usuarios);
  const [companias, setCompanias] = useState<Compania[]>(semilla.companias);
  const [bancos, setBancos] = useState<Banco[]>(semilla.bancos);
  const [facturas, setFacturas] = useState<Factura[]>(semilla.facturas);
  const [pagos, setPagos] = useState<Pago[]>(semilla.pagos);
  const [erogaciones, setErogaciones] = useState<Erogacion[]>(semilla.erogaciones);
  const [transferencias, setTransferencias] = useState<Transferencia[]>(semilla.transferencias);
  const [documentosPorPagar, setDocumentosPorPagar] = useState<DocumentoPorPagar[]>(
    semilla.documentosPorPagar,
  );
  const [documentosPorCobrar, setDocumentosPorCobrar] = useState<DocumentoPorCobrar[]>(
    semilla.documentosPorCobrar,
  );
  const [documentosPorCobrarComparativo, setDocumentosPorCobrarComparativo] = useState<
    DocumentoPorCobrar[]
  >(semilla.documentosPorCobrar);
  const [contratos, setContratos] = useState<Contrato[]>(semilla.contratos);
  const [pedidos, setPedidos] = useState<Pedido[]>(semilla.pedidos);
  const [tiposCambio, setTiposCambio] = useState<TipoCambio[]>(semilla.tiposCambio);
  const [bitacora, setBitacora] = useState<RegistroBitacora[]>(semilla.bitacoraInicial);
  const [parametros, setParametros] = useState<Record<string, string>>({ ...PARAMETROS_DEFECTO });
  const [preferencias, setPreferencias] = useState<Record<string, string>>({});
  const companiaGuardada = preferencias["filtro_global_compania"] ?? "todas";
  const companiaActiva = resolverCompaniaActiva(companias, companiaGuardada);
  const preferenciasActuales = useRef(preferencias);
  preferenciasActuales.current = preferencias;
  const guardadosPendientes = useRef(new Map<string, Promise<unknown>>());
  const cambiosPreferencias = useRef(new Map<string, number>());
  const revisionPreferencias = useRef(0);
  const usuarioPreferencias = useRef<string | null>(null);
  const [avisoFuenteExterna, setAvisoFuenteExterna] = useState<string | null>(null);
  const iniciado = useRef(false);

  const hoy = modoApi ? new Date().toISOString().slice(0, 10) : semilla.FECHA_CORTE;
  const tipoCambio = tiposCambio[tiposCambio.length - 1]?.valor ?? 0;

  const aplicarEstado = useCallback((estado: EstadoServidor, revisionInicio = revisionPreferencias.current) => {
    // El usuario del token trae datos mínimos; si viene la lista completa, se usa ese registro.
    const completo = estado.usuarios?.find((u) => u.id === estado.usuario.id);
    setUsuario(completo ? { ...estado.usuario, ...completo } : estado.usuario);
    setUsuarios(
      estado.usuarios && estado.usuarios.length > 0
        ? estado.usuarios
        : [completo ?? estado.usuario],
    );
    setCompanias(estado.companias);
    setBancos(estado.bancos);
    setFacturas(estado.facturas);
    setPagos(estado.pagos);
    setErogaciones(estado.erogaciones);
    setTransferencias(estado.transferencias ?? []);
    setDocumentosPorPagar(estado.documentosPorPagar ?? []);
    setDocumentosPorCobrar(estado.documentosPorCobrar ?? []);
    setDocumentosPorCobrarComparativo(
      estado.documentosPorCobrarComparativo ?? estado.documentosPorCobrar ?? [],
    );
    setContratos(estado.contratos);
    setPedidos(estado.pedidos);
    setTiposCambio(estado.tiposCambio);
    setBitacora(estado.bitacora);
    setParametros({ ...PARAMETROS_DEFECTO, ...(estado.parametros ?? {}) });
    const restauradas = { ...(estado.preferencias ?? {}) };
    if (usuarioPreferencias.current === estado.usuario.id) {
      for (const [clave, revision] of cambiosPreferencias.current) {
        if (revision > revisionInicio || guardadosPendientes.current.has(`${estado.usuario.id}:${clave}`)) {
          const local = preferenciasActuales.current[clave];
          if (local !== undefined) restauradas[clave] = local;
        }
      }
    } else {
      cambiosPreferencias.current.clear();
    }
    usuarioPreferencias.current = estado.usuario.id;
    preferenciasActuales.current = restauradas;
    setPreferencias(restauradas);
    setAvisoFuenteExterna(estado.avisoFuenteExterna ?? null);
  }, []);

  /** Cierra la sesión y devuelve al inicio de sesión. */
  const forzarLogin = useCallback((mensaje?: string) => {
    guardarToken(null);
    setAutenticado(false);
    setSesionCerrada(false);
    if (mensaje) toast.error(mensaje);
  }, []);

  /**
   * Si la sesión venció o se perdió la conexión con el servidor, se cierra la
   * sesión y se vuelve a pedir el inicio de sesión.
   */
  const sesionExpirada = useCallback(
    (e: unknown): boolean => {
      const estado = e instanceof ErrorApi ? e.estado : null;
      const expiro = estado === 401 || (e instanceof Error && e.message.includes("Sesión"));
      const sinConexion = estado === 0 || estado === 502 || estado === 503 || estado === 504;
      if (!expiro && !sinConexion) return false;
      forzarLogin(
        sinConexion
          ? "Se perdió la conexión con el servidor. Inicie sesión nuevamente."
          : undefined,
      );
      return true;
    },
    [forzarLogin],
  );

  const recargar = useCallback(async () => {
    if (!hayApi()) return;
    setCargando(true);
    try {
      const revisionInicio = revisionPreferencias.current;
      const estado = await api<EstadoServidor>("/estado");
      aplicarEstado(estado, revisionInicio);
      setAutenticado(true);
      setErrorApi(null);
    } catch (e) {
      const mensaje = e instanceof Error ? e.message : "Error desconocido";
      setErrorApi(mensaje);
      sesionExpirada(e);
    } finally {
      setCargando(false);
    }
  }, [aplicarEstado, sesionExpirada]);

  // Arranque: si hay una sesión guardada y sigue vigente, se restaura sin pedir el login.
  useEffect(() => {
    if (iniciado.current) return;
    iniciado.current = true;
    const conApi = hayApi();
    setModoApi(conApi);
    if (conApi && obtenerToken()) {
      void recargar();
      return;
    }
    guardarToken(null);
    setAutenticado(false);
    // Solo debe ejecutarse una vez al montar.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);


  // Revalida la sesión al volver a la pestaña: si el token venció, se pide el login otra vez.
  useEffect(() => {
    if (!modoApi || !autenticado) return;
    const alVolver = () => {
      if (document.visibilityState === "visible") void recargar();
    };
    window.addEventListener("focus", alVolver);
    document.addEventListener("visibilitychange", alVolver);
    return () => {
      window.removeEventListener("focus", alVolver);
      document.removeEventListener("visibilitychange", alVolver);
    };
  }, [modoApi, autenticado, recargar]);

  // Latido de sesión única: mantiene la sesión ocupada mientras la aplicación está abierta.
  useEffect(() => {
    if (!modoApi || !autenticado) return;
    const id = window.setInterval(() => {
      void api("/auth/latido", { metodo: "POST" }).catch((e) => {
        if (e instanceof ErrorApi && e.estado === 401)
          forzarLogin("Su sesión fue cerrada. Inicie sesión nuevamente.");
      });
    }, MS_LATIDO_SESION);
    return () => window.clearInterval(id);
  }, [modoApi, autenticado, forzarLogin]);

  // Vigilancia de la conexión: solo se cierra la sesión tras varios fallos seguidos,
  // para que un corte momentáneo no expulse al usuario.
  useEffect(() => {
    if (!modoApi || !autenticado) return;
    let vivo = true;
    let fallos = 0;
    const revisar = async () => {
      try {
        await api<{ estado?: string }>("/salud", { sinToken: true });
        fallos = 0;
      } catch (e) {
        if (!vivo) return;
        const estado = e instanceof ErrorApi ? e.estado : null;
        const caido = estado === 0 || estado === 502 || estado === 503 || estado === 504;
        if (!caido) {
          fallos = 0;
          return;
        }
        fallos += 1;
        if (fallos >= 3)
          forzarLogin("Se perdió la conexión con el servidor. Inicie sesión nuevamente.");
      }
    };
    const id = window.setInterval(() => void revisar(), 20000);
    return () => {
      vivo = false;
      window.clearInterval(id);
    };
  }, [modoApi, autenticado, forzarLogin]);


  const completarIngreso = useCallback(
    async (resp: { token: string; usuario: Usuario }) => {
      guardarToken(resp.token);
      setUsuario(resp.usuario);
      setAutenticado(true);
      setSesionCerrada(false);
      await recargar();
    },
    [recargar],
  );

  const autenticar = useCallback(
    async (nombreUsuario: string, contrasena: string) => {
      const resp = await api<{ token: string; usuario: Usuario }>("/auth/login", {
        metodo: "POST",
        cuerpo: { usuario: nombreUsuario, contrasena },
        sinToken: true,
      });
      await completarIngreso(resp);
    },
    [completarIngreso],
  );

  const autenticarConPasskey = useCallback(async () => {
    await completarIngreso(await ingresarConPasskey());
  }, [completarIngreso]);

  /** Ejecuta una mutación contra la API y recarga el estado; en modo demo usa el callback local. */
  /** Ejecuta el cambio (en la API o localmente) y resuelve `true` solo si se guardó. */
  const mutar = useCallback(
    async (ruta: string, metodo: string, cuerpo: unknown, local: () => void): Promise<boolean> => {
      if (!modoApi) {
        local();
        return true;
      }
      try {
        await api(ruta, { metodo, cuerpo });
        await recargar();
        return true;
      } catch (e) {
        if (sesionExpirada(e)) {
          toast.error("Su sesión expiró. Inicie sesión nuevamente.");
          return false;
        }
        toast.error(e instanceof Error ? e.message : "No se pudo guardar el cambio");
        return false;
      }
    },
    [modoApi, recargar, sesionExpirada],
  );

  const anotar = useCallback(
    (
      modulo: string,
      registro: string,
      operacion: OperacionBitacora,
      valorNuevo?: string,
      valorAnterior?: string,
    ) => {
      if (hayApi()) return; // la API registra la bitácora en SQL Server
      setBitacora((prev) => [
        {
          id: nuevoId("bit"),
          fechaHora: `${hoy}T${new Date().toISOString().slice(11, 16)}`,
          usuario: usuario.nombre,
          modulo,
          registro,
          operacion,
          valorNuevo,
          valorAnterior,
        },
        ...prev,
      ]);
    },
    [hoy, usuario.nombre],
  );

  const facturasCalculadas = useMemo(
    () => calcularFacturas(facturas, pagos, hoy),
    [facturas, pagos, hoy],
  );

  // Genera automáticamente los pedidos de contratos activos cuya próxima
  // facturación ya venció y que todavía no tienen pedido asociado (RF-011).
  const pedidosGenerados = useRef(new Set<string>());
  useEffect(() => {
    if (!autenticado || cargando || contratos.length === 0) return;
    // Con contratos o pedidos de fuente externa no se generan pedidos: la lista
    // visible no refleja la tabla local y la próxima facturación no es editable,
    // lo que provocaba intentos repetidos con números duplicados.
    if (
      parametros[PARAM_CONTRATOS_FUENTE_EXTERNA] === "1" ||
      parametros[PARAM_PEDIDOS_FUENTE_EXTERNA] === "1"
    )
      return;
    // Con API, los identificadores del servidor son numéricos: si quedan datos
    // de demostración en memoria (ids como "tx"), no se intenta crearlos.
    const idServidor = (v: string) => /^\d+$/.test(v);
    const pendientes = pedidosPendientesDeContratos(contratos, pedidos, hoy)
      .filter((g) => parametros[`pedidosModoCompania:${g.pedido.companiaId}`] !== "agente")
      .filter((g) => !pedidosGenerados.current.has(g.pedido.numero))
      .filter(
        (g) =>
          !hayApi() || (idServidor(g.contratoId) && idServidor(g.pedido.companiaId)),
      );
    if (pendientes.length === 0) return;
    pendientes.forEach((g) => pedidosGenerados.current.add(g.pedido.numero));

    const ultimaPorContrato = new Map<string, string>();
    pendientes.forEach((g) => ultimaPorContrato.set(g.contratoId, g.proximaFacturacion));

    if (!hayApi()) {
      setPedidos((prev) => [
        ...pendientes.map((g) => ({ ...g.pedido, id: nuevoId("pd") })),
        ...prev,
      ]);
      setContratos((prev) =>
        prev.map((c) =>
          ultimaPorContrato.has(c.id)
            ? { ...c, proximaFacturacion: ultimaPorContrato.get(c.id)!, facturado: false }
            : c,
        ),
      );
      pendientes.forEach((g) => {
        anotar(
          "Pedidos",
          g.pedido.numero,
          "Creación",
          `Generado automáticamente del contrato ${g.numeroContrato}`,
        );
      });
      toast.info(
        pendientes.length === 1
          ? `Se generó 1 pedido a partir de contratos vigentes.`
          : `Se generaron ${pendientes.length} pedidos a partir de contratos vigentes.`,
      );
      return;
    }

    void (async () => {
      let creados = 0;
      let duplicados = 0;
      try {
        for (const g of pendientes) {
          try {
            await api("/pedidos", { metodo: "POST", cuerpo: g.pedido });
            creados++;
          } catch (e) {
            // Si el pedido ya existe en la base (número repetido) se omite en
            // silencio: no es un error, simplemente ya fue generado antes.
            const mensaje = e instanceof Error ? e.message : String(e);
            if (/UNIQUE|duplicate|duplicad/i.test(mensaje)) {
              duplicados++;
              continue;
            }
            throw e;
          }
        }
        for (const [contratoId, proximaFacturacion] of ultimaPorContrato) {
          try {
            await api(`/contratos/${contratoId}`, {
              metodo: "PUT",
              cuerpo: { proximaFacturacion, facturado: false },
            });
          } catch {
            // El contrato puede no ser editable; no interrumpe la generación.
          }
        }
        if (creados > 0 || duplicados > 0) await recargar();
      } catch (e) {
        toast.error(
          e instanceof Error ? e.message : "No se pudieron generar los pedidos de contratos",
        );
      }
      if (creados > 0) {
        toast.info(
          creados === 1
            ? `Se generó 1 pedido a partir de contratos vigentes.`
            : `Se generaron ${creados} pedidos a partir de contratos vigentes.`,
        );
      }
    })();
  }, [anotar, autenticado, cargando, contratos, hoy, parametros, pedidos, recargar]);

  /** Lee una preferencia que guarda una lista de claves `contratoId|fecha`. */
  const leerClaves = useCallback(
    (clave: string) => {
      try {
        const bruto = preferencias[clave];
        const lista = bruto ? (JSON.parse(bruto) as unknown) : [];
        return new Set(
          Array.isArray(lista) ? lista.filter((x): x is string => typeof x === "string") : [],
        );
      } catch {
        return new Set<string>();
      }
    },
    [preferencias],
  );

  // Marcas de "pagado" de las líneas del mes (solo histórico del usuario).
  const contratosMesPagados = useMemo(
    () => leerClaves(PREF_CONTRATOS_MES_PAGADOS),
    [leerClaves],
  );

  // Líneas ya trasladadas manualmente al histórico: salen de la lista activa.
  const contratosMesTrasladados = useMemo(
    () => leerClaves(PREF_CONTRATOS_MES_TRASLADADOS),
    [leerClaves],
  );

  // Contratos activos que deben facturarse en el mes corriente (RF-011).
  // Se calcula igual con datos locales o con origen externo (SoftlandERP),
  // porque los contratos siempre viven en la base del sistema.
  const contratosDelMesBase = useMemo(() => {
    const documentos = [
      ...pedidos
        .filter((p) => p.estado !== "Anulado")
        .map((p) => ({ ...p, fecha: p.fechaCreacion, tipo: "pedido" as const })),
      ...facturas.map((f) => ({ ...f, fecha: f.fechaEmision, tipo: "factura" as const })),
    ];
    return contratosPorFacturarDelMes(contratos, documentos, hoy.slice(0, 7));
  }, [contratos, pedidos, facturas, hoy]);



  // Histórico de meses cerrados de contratos por facturar.
  // Con SQL Server vive en la tabla flujo.ContratoMesHistorico (se consulta
  // aparte de la lista activa, así la pantalla principal no crece con el tiempo).
  // En modo demostración se conserva en la preferencia del usuario.
  const [historicoBd, setHistoricoBd] = useState<MesHistoricoContratos[]>([]);

  const cargarHistorico = useCallback(async () => {
    if (!hayApi()) return;
    try {
      const filas = await api<(LineaHistoricoContrato & { mes: string; archivadoEn: string })[]>(
        "/contratos-mes-historico",
      );
      const meses = new Map<string, MesHistoricoContratos>();
      for (const f of filas ?? []) {
        const actual = meses.get(f.mes) ?? { mes: f.mes, archivadoEn: f.archivadoEn, lineas: [] };
        actual.lineas.push({
          contratoId: f.contratoId,
          companiaId: f.companiaId,
          numero: f.numero,
          cliente: f.cliente,
          periodicidad: f.periodicidad,
          fecha: f.fecha,
          moneda: f.moneda,
          monto: f.monto,
          pagado: f.pagado,
          ...(f.documento ? { documento: f.documento } : {}),
        });
        meses.set(f.mes, actual);
      }
      setHistoricoBd([...meses.values()].sort((a, b) => b.mes.localeCompare(a.mes)));
    } catch {
      // Bases antiguas pueden no tener la tabla todavía; no interrumpe la sesión.
    }
  }, []);

  useEffect(() => {
    if (!autenticado || !hayApi()) return;
    void cargarHistorico();
  }, [autenticado, cargarHistorico]);

  const contratosMesHistorico = useMemo<MesHistoricoContratos[]>(() => {
    if (hayApi()) return historicoBd;
    try {
      const bruto = preferencias[PREF_CONTRATOS_MES_HISTORICO];
      if (!bruto) return [];
      const datos = JSON.parse(bruto) as MesHistoricoContratos[];
      return Array.isArray(datos) ? datos : [];
    } catch {
      return [];
    }
  }, [preferencias, historicoBd]);

  /**
   * Lista activa del mes. Las líneas ya trasladadas al histórico salen para
   * todos los usuarios: el criterio se toma del histórico compartido del mes
   * (tabla flujo.ContratoMesHistorico) y no solo de la preferencia personal.
   */
  const contratosDelMes = useMemo(() => {
    const mes = hoy.slice(0, 7);
    const archivadas = new Set(
      (contratosMesHistorico.find((h) => h.mes === mes)?.lineas ?? []).map(
        (l) => `${l.contratoId}|${l.fecha}`,
      ),
    );
    return contratosDelMesBase.filter((c) => {
      const clave = `${c.contratoId}|${c.fecha}`;
      return !archivadas.has(clave) && !contratosMesTrasladados.has(clave);
    });
  }, [contratosDelMesBase, contratosMesHistorico, contratosMesTrasladados, hoy]);




  const guardarPreferencia = useCallback((clave: string, valorPref: string) => {
    setPreferencias((prev) => ({ ...prev, [clave]: valorPref }));
    if (hayApi())
      void api(`/preferencias/${encodeURIComponent(clave)}`, {
        metodo: "PUT",
        cuerpo: { valor: valorPref },
      }).catch(() => undefined);
  }, []);

  /**
   * Traslado manual al histórico de las líneas ya marcadas como pagadas.
   * El endpoint reemplaza el mes completo, así que se envía la unión de lo ya
   * archivado con las líneas nuevas. Las claves trasladadas salen de la lista activa.
   */
  const trasladarContratosMes = useCallback(
    async (lineas: LineaHistoricoContrato[]) => {
      if (lineas.length === 0) return;
      const mes = hoy.slice(0, 7);
      const previas = contratosMesHistorico.find((h) => h.mes === mes)?.lineas ?? [];
      const mapa = new Map(previas.map((l) => [`${l.contratoId}|${l.fecha}`, l]));
      for (const l of lineas) mapa.set(`${l.contratoId}|${l.fecha}`, l);
      const todas = [...mapa.values()];

      if (hayApi()) {
        await api("/contratos-mes-historico", {
          metodo: "POST",
          cuerpo: { mes, archivadoEn: hoy, lineas: todas },
        });
        await cargarHistorico();
      } else {
        const historico = [
          { mes, archivadoEn: hoy, lineas: todas },
          ...contratosMesHistorico.filter((h) => h.mes !== mes),
        ].slice(0, 24);
        guardarPreferencia(PREF_CONTRATOS_MES_HISTORICO, JSON.stringify(historico));
      }

      const claves = lineas.map((l) => `${l.contratoId}|${l.fecha}`);
      guardarPreferencia(
        PREF_CONTRATOS_MES_TRASLADADOS,
        JSON.stringify([...new Set([...contratosMesTrasladados, ...claves])]),
      );
      guardarPreferencia(
        PREF_CONTRATOS_MES_PAGADOS,
        JSON.stringify([...contratosMesPagados].filter((k) => !claves.includes(k))),
      );
      anotar(
        "Contratos",
        `Contratos del mes ${mes}`,
        "Modificación",
        `${lineas.length} contrato(s) pagados trasladados al histórico`,
      );
    },
    [
      hoy,
      contratosMesHistorico,
      contratosMesPagados,
      contratosMesTrasladados,
      cargarHistorico,
      guardarPreferencia,
      anotar,
    ],
  );



  // Al primer ingreso de cada mes se revisa la lista y se avisa al usuario.
  const mesRevisado = useRef<string | null>(null);
  useEffect(() => {
    if (!autenticado || cargando) return;
    const mes = hoy.slice(0, 7);
    if (mesRevisado.current === mes) return;
    if (preferencias[PREF_CONTRATOS_MES_REVISADO] === mes) {
      mesRevisado.current = mes;
      return;
    }
    const mesAnterior = preferencias[PREF_CONTRATOS_MES_REVISADO];
    mesRevisado.current = mes;

    // Si el parámetro está encendido, el mes anterior se archiva y la lista queda limpia.
    if (parametros[PARAM_CONTRATOS_MES_LIMPIAR] === "1" && mesAnterior && mesAnterior !== mes) {
      let pagados: string[] = [];
      try {
        const bruto = preferencias[PREF_CONTRATOS_MES_PAGADOS];
        if (bruto) pagados = JSON.parse(bruto) as string[];
      } catch {
        pagados = [];
      }
      const documentos = [
        ...pedidos
          .filter((p) => p.estado !== "Anulado")
          .map((p) => ({ ...p, fecha: p.fechaCreacion, tipo: "pedido" as const })),
        ...facturas.map((f) => ({ ...f, fecha: f.fechaEmision, tipo: "factura" as const })),
      ];
      const lineas: LineaHistoricoContrato[] = contratosPorFacturarDelMes(
        contratos,
        documentos,
        mesAnterior,
      ).map((c) => ({
        contratoId: c.contratoId,
        companiaId: c.companiaId,
        numero: c.numero,
        cliente: c.cliente,
        periodicidad: c.periodicidad,
        fecha: c.fecha,
        moneda: c.moneda,
        monto: c.monto,
        pagado: pagados.includes(`${c.contratoId}|${c.fecha}`),
        ...(c.documento ? { documento: c.documento } : {}),
      }));
      if (lineas.length > 0) {
        if (hayApi()) {
          // Se archiva en la tabla histórica de SQL Server.
          void api("/contratos-mes-historico", {
            metodo: "POST",
            cuerpo: { mes: mesAnterior, archivadoEn: hoy, lineas },
          })
            .then(() => cargarHistorico())
            .catch(() => undefined);
        } else {
          const historico = [
            { mes: mesAnterior, archivadoEn: hoy, lineas },
            ...contratosMesHistorico.filter((h) => h.mes !== mesAnterior),
          ].slice(0, 24);
          guardarPreferencia(PREF_CONTRATOS_MES_HISTORICO, JSON.stringify(historico));
        }
      }

      // La lista principal conserva solo las marcas del mes corriente.
      guardarPreferencia(
        PREF_CONTRATOS_MES_PAGADOS,
        JSON.stringify(pagados.filter((k) => (k.split("|")[1] ?? "").slice(0, 7) === mes)),
      );
      toast.info(`Los contratos de ${mesAnterior} se archivaron en el histórico.`);
    }

    guardarPreferencia(PREF_CONTRATOS_MES_REVISADO, mes);
    const porFacturar = contratosDelMes.filter(
      (c) => !c.yaDocumentado && !contratosMesPagados.has(`${c.contratoId}|${c.fecha}`),
    ).length;
    if (porFacturar > 0)
      toast.info(
        porFacturar === 1
          ? "1 contrato debe facturarse este mes. Vea Contratos por facturar del mes."
          : `${porFacturar} contratos deben facturarse este mes. Vea Contratos por facturar del mes.`,
      );
  }, [
    autenticado,
    cargando,
    hoy,
    preferencias,
    parametros,
    contratos,
    pedidos,
    facturas,
    contratosDelMes,
    contratosMesHistorico,
    contratosMesPagados,
    guardarPreferencia,
    cargarHistorico,

  ]);

  const actualizarPreferencia = useCallback((clave: string, nuevoValor: string) => {
        cambiosPreferencias.current.set(clave, ++revisionPreferencias.current);
        const siguientes = { ...preferenciasActuales.current, [clave]: nuevoValor };
        preferenciasActuales.current = siguientes;
        setPreferencias((prev) => ({ ...prev, [clave]: nuevoValor }));
        if (!modoApi) {
          try {
            window.localStorage.setItem(clavePreferenciasDemo(usuario.id), JSON.stringify(siguientes));
          } catch {
            toast.error("No fue posible recordar la selección en este navegador.");
          }
        } else {
          const cola = `${usuario.id}:${clave}`;
          const guardar = () => api(`/preferencias/${encodeURIComponent(clave)}`, {
            metodo: "PUT",
            cuerpo: { valor: nuevoValor },
          });
          // El primer envío es inmediato; cambios posteriores del mismo campo se ordenan.
          const anterior = guardadosPendientes.current.get(cola);
          const pendiente = (anterior ? anterior.then(guardar, guardar) : guardar()).catch((error: unknown) => {
            const detalle = error instanceof Error ? error.message : "";
            toast.error("No fue posible guardar la preferencia", {
              description: detalle || "El cambio se perderá al recargar la página.",
            });
          });
          guardadosPendientes.current.set(cola, pendiente);
          void pendiente.finally(() => {
            if (guardadosPendientes.current.get(cola) === pendiente) guardadosPendientes.current.delete(cola);
          });
        }
        }, [modoApi, usuario.id]);

  const valor = useMemo<EstadoApp>(() => {
    const puedeEditar = usuario.perfil !== "consulta";
    const esAdministrador = usuario.perfil === "administrador";

    return {
      hoy,
      usuario,
      usuarios,
      perfil: usuario.perfil,
      autenticado,
      sesionCerrada,
      modoApi,
      cargando,
      errorApi,
      companiaActiva,
      companias,
      bancos,
      facturas,
      pagos,
      erogaciones,
      transferencias,
      documentosPorPagar,
      documentosPorCobrar,
      documentosPorCobrarComparativo,
      contratos,
      pedidos,
      tiposCambio,
      tipoCambio,
      bitacora,
      parametros,
      preferencias,
      actualizarPreferencia,
      contratosDelMes,
      contratosMesHistorico,
      contratosMesPagados,
      trasladarContratosMes,
      contratosMesLimpiar: parametros[PARAM_CONTRATOS_MES_LIMPIAR] === "1",
      instalacionCliente: parametros[PARAM_INSTALACION_CLIENTE] === "1",
      pedidosFuenteExterna: parametros[PARAM_PEDIDOS_FUENTE_EXTERNA] === "1" || (companiaActiva === "todas"
        ? Object.entries(parametros).some(([k, v]) => k.startsWith("pedidosModoCompania:") && v === "agente")
        : parametros[`pedidosModoCompania:${companiaActiva}`] === "agente"),
      facturasFuenteExterna: parametros[PARAM_FACTURAS_FUENTE_EXTERNA] === "1",
      documentosPagoFuenteExterna: parametros[PARAM_DOCUMENTOS_PAGO_FUENTE_EXTERNA] === "1",
      documentosCobroFuenteExterna: parametros[PARAM_DOCUMENTOS_COBRO_FUENTE_EXTERNA] === "1",
      contratosFuenteExterna: parametros[PARAM_CONTRATOS_FUENTE_EXTERNA] === "1",
      pedidosFuenteOrigen: parametros[PARAM_PEDIDOS_FUENTE_ORIGEN] || FUENTE_PEDIDOS_DEFECTO,
      avisoFuenteExterna,
      actualizarParametro: (clave, nuevoValor) =>
        mutar(`/parametros/${encodeURIComponent(clave)}`, "PUT", { valor: nuevoValor }, () => {
          const anterior = parametros[clave];
          setParametros((prev) => ({ ...prev, [clave]: nuevoValor }));
          anotar("Parámetros", clave, "Modificación", nuevoValor, anterior);
        }),
      facturasCalculadas,
      puedeEditar,
      esAdministrador,
      autenticar,
      autenticarConPasskey,
      entrarDemostracion: () => {
        guardarToken(null);
        setModoApi(false);
        setUsuario(semilla.usuarios[0]!);
        const demo = semilla.usuarios[0];
        setPreferencias(demo ? leerPreferenciasDemo(demo.id) : {});
        setUsuarios(semilla.usuarios);
        setDocumentosPorCobrarComparativo(semilla.documentosPorCobrar);
        setAutenticado(true);
        setSesionCerrada(false);
      },
      recargar,

      iniciarSesion: (usuarioId) => {
        const u = semilla.usuarios.find((x) => x.id === usuarioId);
        if (u) {
          setUsuario(u);
          setPreferencias(leerPreferenciasDemo(u.id));
        }
        setAutenticado(true);
      },
      cerrarSesion: () => {
        const pendientes = [...guardadosPendientes.current.values()];
        const terminar = () => {
        const eraDemo = !modoApi;
        // Libera la sesión única en la API para poder ingresar desde otro equipo.
        if (!eraDemo && obtenerToken()) void api("/auth/salir", { metodo: "POST" }).catch(() => undefined);
        guardarToken(null);
        setModoApi(hayApi());
        setAutenticado(false);
        // En modo demostración no se muestra la pantalla de despedida:
        // el botón Salir regresa directo a la pantalla de ingreso.
        setSesionCerrada(!eraDemo);
        };
        if (pendientes.length) void Promise.allSettled(pendientes).then(terminar);
        else terminar();
      },
      volverAlLogin: () => setSesionCerrada(false),

      cambiarUsuario: (usuarioId) => {
        const u = usuarios.find((x) => x.id === usuarioId);
        if (u) {
          setUsuario(u);
          setPreferencias(leerPreferenciasDemo(u.id));
        }
      },
      crearUsuario: async (datos) => {
        if (modoApi) {
          await api("/usuarios", { metodo: "POST", cuerpo: datos });
          await recargar();
          return;
        }
        if (usuarios.some((u) => u.nombreUsuario === datos.nombreUsuario))
          throw new Error("Ya existe un usuario con ese nombre de inicio de sesión.");
        const nuevo: Usuario = {
          id: nuevoId("us"),
          nombre: datos.nombre,
          perfil: datos.perfil,
          nombreUsuario: datos.nombreUsuario,
          correo: datos.correo,
          activo: datos.activo,
          verBancos: datos.verBancos ?? true,
          verConsolidado: datos.verConsolidado ?? true,
          verErogaciones: datos.verErogaciones ?? true,
          verProyeccion: datos.verProyeccion ?? true,
          verCatalogos: datos.verCatalogos ?? true,
          verTablero: datos.verTablero ?? true,
          editarErogaciones: datos.editarErogaciones ?? true,
          asignarFacturaContrato: datos.asignarFacturaContrato ?? false,
          trasladarContratosHistorico: datos.trasladarContratosHistorico ?? false,
          editarTransferencias: datos.editarTransferencias ?? false,
          editarCatalogos: datos.editarCatalogos ?? false,
          editarProyeccionGastos: datos.editarProyeccionGastos ?? false,
          editarPagosRecibidos: datos.editarPagosRecibidos ?? false,
        };
        setUsuarios((prev) => [...prev, nuevo]);
        anotar("Seguridad", datos.nombreUsuario, "Creación", `Perfil: ${datos.perfil}`);
      },
      actualizarUsuario: async (id, cambios) => {
        if (modoApi) {
          await api(`/usuarios/${id}`, { metodo: "PUT", cuerpo: cambios });
          await recargar();
          return;
        }
        const anterior = usuarios.find((u) => u.id === id);
        const visibilidad = {
          ...(cambios.verBancos !== undefined ? { verBancos: cambios.verBancos } : {}),
          ...(cambios.verConsolidado !== undefined
            ? { verConsolidado: cambios.verConsolidado }
            : {}),
          ...(cambios.verErogaciones !== undefined
            ? { verErogaciones: cambios.verErogaciones }
            : {}),
          ...(cambios.verProyeccion !== undefined ? { verProyeccion: cambios.verProyeccion } : {}),
          ...(cambios.verCatalogos !== undefined ? { verCatalogos: cambios.verCatalogos } : {}),
          ...(cambios.verTablero !== undefined ? { verTablero: cambios.verTablero } : {}),
          ...(cambios.editarErogaciones !== undefined
            ? { editarErogaciones: cambios.editarErogaciones }
            : {}),
          ...(cambios.asignarFacturaContrato !== undefined
            ? { asignarFacturaContrato: cambios.asignarFacturaContrato }
            : {}),
          ...(cambios.trasladarContratosHistorico !== undefined
            ? { trasladarContratosHistorico: cambios.trasladarContratosHistorico }
            : {}),
          ...(cambios.editarTransferencias !== undefined
            ? { editarTransferencias: cambios.editarTransferencias }
            : {}),
          ...(cambios.editarCatalogos !== undefined
            ? { editarCatalogos: cambios.editarCatalogos }
            : {}),
          ...(cambios.editarProyeccionGastos !== undefined
            ? { editarProyeccionGastos: cambios.editarProyeccionGastos }
            : {}),
          ...(cambios.editarPagosRecibidos !== undefined
            ? { editarPagosRecibidos: cambios.editarPagosRecibidos }
            : {}),
        };
        setUsuarios((prev) =>
          prev.map((u) =>
            u.id === id
              ? {
                  ...u,
                  ...(cambios.nombre !== undefined ? { nombre: cambios.nombre } : {}),
                  ...(cambios.nombreUsuario !== undefined
                    ? { nombreUsuario: cambios.nombreUsuario }
                    : {}),
                  ...(cambios.correo !== undefined ? { correo: cambios.correo } : {}),
                  ...(cambios.perfil !== undefined ? { perfil: cambios.perfil } : {}),
                  ...(cambios.activo !== undefined ? { activo: cambios.activo } : {}),
                  ...visibilidad,
                }
              : u,
          ),
        );
        if (anterior?.id === usuario.id)
          setUsuario((u) => ({
            ...u,
            ...(cambios.perfil ? { perfil: cambios.perfil } : {}),
            ...visibilidad,
          }));
        anotar(
          "Seguridad",
          anterior?.nombreUsuario ?? anterior?.nombre ?? id,
          "Modificación",
          JSON.stringify({ ...cambios, contrasena: undefined }),
        );
      },
      eliminarUsuario: async (id) => {
        if (hayApi()) {
          await api(`/usuarios/${id}`, { metodo: "DELETE" });
          await recargar();
          return;
        }
        const u = usuarios.find((x) => x.id === id);
        if (!u) return;
        if (u.id === usuario.id) throw new Error("No puede eliminar el usuario de la sesión activa.");
        const referencias =
          tiposCambio.filter((t) => t.usuario === u.nombre).length +
          bitacora.filter((b) => b.usuario === u.nombre).length;
        if (referencias > 0)
          throw new Error(
            "No se puede eliminar: el usuario tiene movimientos registrados. Inactívelo en su lugar.",
          );
        setUsuarios((prev) => prev.filter((x) => x.id !== id));
        anotar("Seguridad", u.nombreUsuario ?? u.nombre, "Eliminación");
      },
      setCompaniaActiva: (id) => actualizarPreferencia("filtro_global_compania", id),
      agregarFactura: (f) =>
        mutar("/facturas", "POST", f, () => {
          setFacturas((prev) => [{ ...f, id: nuevoId("f") }, ...prev]);
          anotar("Facturas", f.numero, "Creación", `Monto: ${f.monto}`);
        }),
      eliminarFactura: (id) =>
        mutar(`/facturas/${id}`, "DELETE", undefined, () => {
          const f = facturas.find((x) => x.id === id);
          setFacturas((prev) => prev.filter((x) => x.id !== id));
          setPagos((prev) => prev.filter((p) => p.facturaId !== id));
          if (f) anotar("Facturas", f.numero, "Eliminación", undefined, `Monto: ${f.monto}`);
        }),
      agregarPago: (p) => {
        const error = validarReferenciaPago(p.referencia);
        if (error) { toast.error(error); return Promise.resolve(false); }
        return mutar("/pagos", "POST", p, () => {
          setPagos((prev) => [{ ...p, id: nuevoId("p") }, ...prev]);
          anotar("Pagos", p.referencia ?? "Pago", "Creación", `Monto: ${p.monto}`);
        });
      },
      actualizarPago: (id, cambios) => {
        if (!puedeEditarPagosRecibidos(usuario)) {
          toast.error("No tiene el privilegio Editar pagos recibidos.");
          return Promise.resolve(false);
        }
        const error = validarReferenciaPago(cambios.referencia);
        if (error) { toast.error(error); return Promise.resolve(false); }
        return mutar(`/pagos/${id}`, "PUT", cambios, () => {
          const anterior = pagos.find((p) => p.id === id);
          setPagos((prev) => prev.map((p) => p.id === id ? { ...p, ...cambios } : p));
          anotar("Pagos", anterior?.referencia ?? "Pago", "Modificación", JSON.stringify(cambios), JSON.stringify(anterior));
        });
      },
      eliminarPago: (id) =>
        mutar(`/pagos/${id}`, "DELETE", undefined, () => {
          const p = pagos.find((x) => x.id === id);
          setPagos((prev) => prev.filter((x) => x.id !== id));
          if (p)
            anotar("Pagos", p.referencia ?? "Pago", "Eliminación", undefined, `Monto: ${p.monto}`);
        }),
      agregarErogacion: (e) =>
        mutar("/erogaciones", "POST", e, () => {
          setErogaciones((prev) => [{ ...e, id: nuevoId("e") }, ...prev]);
          // Si la erogación se aplica a un documento por pagar interno, baja su saldo.
          if (e.documentoPagoId)
            setDocumentosPorPagar((prev) =>
              prev.map((d) =>
                d.id === e.documentoPagoId
                  ? { ...d, saldo: Math.max(0, Number((d.saldo - e.monto).toFixed(2))) }
                  : d,
              ),
            );
          anotar("Erogaciones", e.numeroTransferencia, "Creación", `Monto: ${e.monto}`);
        }),
      actualizarErogacion: (id, cambios) =>
        mutar(`/erogaciones/${id}`, "PUT", cambios, () => {
          const anterior = erogaciones.find((x) => x.id === id);
          setErogaciones((prev) => prev.map((e) => (e.id === id ? { ...e, ...cambios } : e)));
          if (anterior?.documentoPagoId)
            setDocumentosPorPagar((prev) =>
              prev.map((d) =>
                d.id === anterior.documentoPagoId
                  ? { ...d, saldo: Math.min(d.monto, Number((d.saldo + anterior.monto).toFixed(2))) }
                  : d,
              ),
            );
          if (cambios.documentoPagoId)
            setDocumentosPorPagar((prev) =>
              prev.map((d) =>
                d.id === cambios.documentoPagoId
                  ? { ...d, saldo: Math.max(0, Number((d.saldo - cambios.monto).toFixed(2))) }
                  : d,
              ),
            );
          if (anterior)
            anotar(
              "Erogaciones",
              cambios.numeroTransferencia,
              "Modificación",
              JSON.stringify(cambios),
              JSON.stringify(anterior),
            );
        }),
      agregarDocumentoPorPagar: (d) =>
        mutar("/documentos-pagar", "POST", d, () => {
          setDocumentosPorPagar((prev) => [{ ...d, id: nuevoId("dp") }, ...prev]);
          anotar("Documentos por pagar", d.numero, "Creación", `${d.moneda} ${d.monto}`);
        }),
      actualizarDocumentoPorPagar: (id, cambios) =>
        mutar(`/documentos-pagar/${id}`, "PUT", cambios, () => {
          setDocumentosPorPagar((prev) =>
            prev.map((d) => (d.id === id ? { ...d, ...cambios } : d)),
          );
          const d = documentosPorPagar.find((x) => x.id === id);
          if (d)
            anotar("Documentos por pagar", d.numero, "Modificación", JSON.stringify(cambios));
        }),
      agregarDocumentoPorCobrar: (d) =>
        mutar("/documentos-cobrar", "POST", d, () => {
          setDocumentosPorCobrar((prev) => [{ ...d, id: nuevoId("dc") }, ...prev]);
          anotar("Documentos por cobrar", d.numero, "Creación", `${d.moneda} ${d.monto}`);
        }),
      actualizarDocumentoPorCobrar: (id, cambios) =>
        mutar(`/documentos-cobrar/${id}`, "PUT", cambios, () => {
          setDocumentosPorCobrar((prev) =>
            prev.map((d) => (d.id === id ? { ...d, ...cambios } : d)),
          );
          const d = documentosPorCobrar.find((x) => x.id === id);
          if (d) anotar("Documentos por cobrar", d.numero, "Modificación", JSON.stringify(cambios));
        }),
      eliminarDocumentoPorCobrar: (id) =>
        mutar(`/documentos-cobrar/${id}`, "DELETE", undefined, () => {
          const d = documentosPorCobrar.find((x) => x.id === id);
          setDocumentosPorCobrar((prev) => prev.filter((x) => x.id !== id));
          if (d) anotar("Documentos por cobrar", d.numero, "Eliminación");
        }),
      marcarFacturaSaldada: (id, fecha, nota) => {
        const f = facturas.find((x) => x.id === id);
        if (!f) return Promise.resolve(false);
        return mutar("/facturas/marca-saldada", "POST", { companiaId: f.companiaId, numero: f.numero, fecha, nota }, () => {
          setFacturas((prev) => prev.map((x) => (x.id === id ? marcarSaldada(x, fecha, nota, usuario.nombre) : x)));
          anotar("Facturas por cobrar", f.numero, "Modificación", `Saldada / N/C (Cash Flow) ${fecha}`);
        });
      },
      quitarFacturaSaldada: (id) => {
        const f = facturas.find((x) => x.id === id);
        if (!f) return Promise.resolve(false);
        return mutar("/facturas/desmarcar-saldada", "POST", { companiaId: f.companiaId, numero: f.numero }, () => {
          setFacturas((prev) => prev.map((x) => (x.id === id ? quitarMarcaSaldada(x) : x)));
          anotar("Facturas por cobrar", f.numero, "Modificación", "Se quitó la marca Saldada / N/C (Cash Flow)");
        });
      },
      marcarPagoDocumento: (id, fechaPago, nota, pago) => {
        const d = documentosPorPagar.find((x) => x.id === id);
        if (!d) return Promise.resolve(false);
        if (!pago) {
          if (d.erogacionPagoId || !puedeMarcarPagado(d)) return Promise.resolve(false);
          return mutar("/documentos-pagar/marca-pago", "POST", {
            companiaId: d.companiaId, proveedor: d.proveedor, tipo: d.tipo, numero: d.numero,
            fechaPago, nota: null, moneda: d.moneda, monto: d.saldoOrigen ?? d.saldo,
            documentoId: d.id, soloEstado: true,
          }, () => {
            setDocumentosPorPagar((prev) => prev.map((x) => x.id === id ? marcarPagado(x, fechaPago, null, usuario.nombre) : x));
            anotar("Documentos por pagar", d.numero, "Modificación", "Pagado (Cash Flow), sin erogación");
          });
        }
        const error = validarPagoDocumento(d, pago, bancos);
        if (error) { toast.error(error); return Promise.resolve(false); }
        const erogacionId = d.erogacionPagoId ?? nuevoId("e");
        const erogacion = { ...erogacionDeDocumento(d, pago, fechaPago, nota), id: erogacionId };
        return mutar(
          "/documentos-pagar/marca-pago",
          "POST",
          { companiaId: d.companiaId, proveedor: d.proveedor, tipo: d.tipo, numero: d.numero, fechaPago, nota,
            ...pago, moneda: d.moneda, documentoId: d.id },
          () => {
            setErogaciones((prev) => [erogacion, ...prev.filter((e) => e.id !== erogacionId)]);
            setDocumentosPorPagar((prev) =>
              prev.map((x) => (x.id === id ? { ...marcarPagado(x, fechaPago, nota, usuario.nombre), erogacionPagoId: erogacionId } : x)),
            );
            anotar("Erogaciones", pago.numeroTransferencia, d.erogacionPagoId ? "Modificación" : "Creación", `${d.moneda} ${pago.monto}; documento ${d.numero}`);
            anotar("Documentos por pagar", d.numero, "Modificación", `Pagado (Cash Flow) ${fechaPago}`);
          },
        );
      },
      quitarPagoDocumento: (id, soloEstado = false) => {
        const d = documentosPorPagar.find((x) => x.id === id);
        if (!d || (soloEstado && d.erogacionPagoId)) return Promise.resolve(false);
        return mutar(
          "/documentos-pagar/desmarcar-pago",
          "POST",
          { companiaId: d.companiaId, proveedor: d.proveedor, tipo: d.tipo, numero: d.numero, soloEstado },
          () => {
            if (d.erogacionPagoId) setErogaciones((prev) => prev.filter((e) => e.id !== d.erogacionPagoId));
            setDocumentosPorPagar((prev) => prev.map((x) => (x.id === id ? quitarMarcaPagado(x) : x)));
            anotar("Documentos por pagar", d.numero, "Modificación", "Se quitó la marca Pagado (Cash Flow)");
          },
        );
      },
      eliminarDocumentoPorPagar: (id) =>
        mutar(`/documentos-pagar/${id}`, "DELETE", undefined, () => {
          const d = documentosPorPagar.find((x) => x.id === id);
          setDocumentosPorPagar((prev) => prev.filter((x) => x.id !== id));
          if (d) anotar("Documentos por pagar", d.numero, "Eliminación");
        }),
      eliminarErogacion: (id) =>
        mutar(`/erogaciones/${id}`, "DELETE", undefined, () => {
          const e = erogaciones.find((x) => x.id === id);
          setErogaciones((prev) => prev.filter((x) => x.id !== id));
          if (e)
            anotar(
              "Erogaciones",
              e.numeroTransferencia,
              "Eliminación",
              undefined,
              `Monto: ${e.monto}`,
            );
        }),
      agregarContrato: (c) =>
        mutar("/contratos", "POST", c, () => {
          setContratos((prev) => [{ ...c, id: nuevoId("c") }, ...prev]);
          anotar("Contratos", c.numero, "Creación", `Monto: ${c.monto}`);
        }),
      actualizarContrato: (id, cambios) =>
        mutar(`/contratos/${id}`, "PUT", cambios, () => {
          setContratos((prev) => prev.map((c) => (c.id === id ? { ...c, ...cambios } : c)));
          const c = contratos.find((x) => x.id === id);
          if (c) anotar("Contratos", c.numero, "Modificación", JSON.stringify(cambios));
        }),
      eliminarContrato: (id) =>
        mutar(`/contratos/${id}`, "DELETE", undefined, () => {
          const c = contratos.find((x) => x.id === id);
          setContratos((prev) => prev.filter((x) => x.id !== id));
          if (c) anotar("Contratos", c.numero, "Eliminación");
        }),
      agregarPedido: (p) =>
        mutar("/pedidos", "POST", p, () => {
          setPedidos((prev) => [{ ...p, id: nuevoId("pd") }, ...prev]);
          anotar("Pedidos", p.numero, "Creación", `Monto: ${p.monto}`);
        }),
      actualizarPedido: (id, cambios) =>
        mutar(`/pedidos/${id}`, "PUT", cambios, () => {
          setPedidos((prev) => prev.map((p) => (p.id === id ? { ...p, ...cambios } : p)));
          const p = pedidos.find((x) => x.id === id);
          if (p) anotar("Pedidos", p.numero, "Modificación", JSON.stringify(cambios));
        }),
      eliminarPedido: (id) =>
        mutar(`/pedidos/${id}`, "DELETE", undefined, () => {
          const p = pedidos.find((x) => x.id === id);
          setPedidos((prev) => prev.filter((x) => x.id !== id));
          if (p) anotar("Pedidos", p.numero, "Eliminación");
        }),
      agregarTransferencia: (t) =>
        mutar("/transferencias", "POST", t, () => {
          setTransferencias((prev) => [{ ...t, id: nuevoId("tr") }, ...prev]);
          anotar(
            "Transferencias",
            t.referencia,
            "Creación",
            `${t.moneda} ${t.monto}`,
          );
        }),
      actualizarTransferencia: (id, cambios) =>
        mutar(`/transferencias/${id}`, "PUT", cambios, () => {
          setTransferencias((prev) => prev.map((x) => (x.id === id ? { ...x, ...cambios } : x)));
          anotar("Transferencias", cambios.referencia, "Modificación", `${cambios.moneda} ${cambios.monto}`);
        }),
      eliminarTransferencia: (id) =>
        mutar(`/transferencias/${id}`, "DELETE", undefined, () => {
          const t = transferencias.find((x) => x.id === id);
          setTransferencias((prev) => prev.filter((x) => x.id !== id));
          if (t)
            anotar("Transferencias", t.referencia, "Eliminación", undefined, `${t.moneda} ${t.monto}`);
        }),
      agregarCompania: (c) =>
        mutar("/companias", "POST", c, () => {
          setCompanias((prev) => [...prev, { ...c, id: nuevoId("co") }]);
          anotar("Catálogos", c.codigo, "Creación", c.nombre);
        }),
      actualizarCompania: (id, c) =>
        mutar(`/companias/${id}`, "PUT", c, () => {
          setCompanias((prev) => prev.map((x) => x.id === id ? { ...x, ...c } : x));
          anotar("Catálogos", c.codigo, "Modificación", c.nombre);
        }),
      agregarBanco: (b) =>
        mutar("/bancos", "POST", b, () => {
          setBancos((prev) => [...prev, { ...b, id: nuevoId("bk") }]);
          anotar("Catálogos", b.nombre, "Creación");
        }),
      actualizarBanco: (id, cambios) =>
        mutar(`/bancos/${id}`, "PUT", cambios, () => {
          setBancos((prev) => prev.map((b) => (b.id === id ? { ...b, ...cambios } : b)));
          const b = bancos.find((x) => x.id === id);
          if (b) anotar("Catálogos", b.nombre, "Modificación", JSON.stringify(cambios));
        }),
      registrarTipoCambio: (nuevoValor, nota) =>
        mutar("/tipos-cambio", "POST", { valor: nuevoValor, nota }, () => {
          const anterior = tipoCambio;
          setTiposCambio((prev) => [
            ...prev,
            {
              id: nuevoId("tc"),
              valor: nuevoValor,
              fecha: `${hoy}T${new Date().toISOString().slice(11, 16)}`,
              usuario: usuario.nombre,
              nota,
            },
          ]);
          anotar(
            "Parámetros",
            "Tipo de cambio",
            "Modificación",
            nota ? `${nuevoValor} (${nota})` : String(nuevoValor),
            String(anterior),
          );
        }),
      importarLote: (datos) =>
        mutar("/importacion/lote", "POST", datos, () => {
          if (datos.facturas?.length)
            setFacturas((prev) => [
              ...datos.facturas!.map((f) => ({ ...f, id: nuevoId("f") })),
              ...prev,
            ]);
          if (datos.pagos?.length)
            setPagos((prev) => [...datos.pagos!.map((p) => ({ ...p, id: nuevoId("p") })), ...prev]);
          if (datos.erogaciones?.length)
            setErogaciones((prev) => [
              ...datos.erogaciones!.map((e) => ({ ...e, id: nuevoId("e") })),
              ...prev,
            ]);
          anotar("Carga inicial", "Importación", "Creación", "Lote incorporado");
        }),
      reiniciar: () => {
        if (hayApi()) {
          void recargar();
          return;
        }
        setCompanias(semilla.companias);
        setBancos(semilla.bancos);
        setFacturas(semilla.facturas);
        setPagos(semilla.pagos);
        setErogaciones(semilla.erogaciones);
        setTransferencias(semilla.transferencias);
        setDocumentosPorPagar(semilla.documentosPorPagar);
        setDocumentosPorCobrar(semilla.documentosPorCobrar);
        setDocumentosPorCobrarComparativo(semilla.documentosPorCobrar);
        setContratos(semilla.contratos);
        setPedidos(semilla.pedidos);
        setTiposCambio(semilla.tiposCambio);
        setBitacora(semilla.bitacoraInicial);
        setUsuarios(semilla.usuarios);
      },
    };
  }, [
    actualizarPreferencia,
    anotar,
    autenticar,
    autenticarConPasskey,
    autenticado,
    avisoFuenteExterna,
    sesionCerrada,
    bancos,
    bitacora,
    cargando,
    companiaActiva,
    companias,
    contratos,
    erogaciones,
    transferencias,
    documentosPorPagar,
    documentosPorCobrar,
    errorApi,
    facturas,
    facturasCalculadas,
    hoy,
    modoApi,
    mutar,
    pagos,
    parametros,
    preferencias,
    contratosDelMes,
    contratosMesHistorico,
    contratosMesPagados,
    trasladarContratosMes,

    pedidos,
    recargar,
    tipoCambio,
    tiposCambio,
    usuario,
    usuarios,
  ]);

  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

export function useApp(): EstadoApp {
  const ctx = useContext(Contexto);
  if (!ctx) throw new Error("useApp debe usarse dentro de ProveedorApp");
  return ctx;
}

/** Filtra cualquier colección por la compañía activa del encabezado. */
export function filtrarPorCompania<T extends { companiaId: string }>(
  items: T[],
  companiaActiva: string | "todas",
): T[] {
  return companiaActiva === "todas" ? items : items.filter((i) => i.companiaId === companiaActiva);
}

export const usuariosDemo = semilla.usuarios;

/** Acceso opcional al estado: devuelve null fuera de ProveedorApp. */
export function useAppOpcional(): EstadoApp | null {
  return useContext(Contexto);
}

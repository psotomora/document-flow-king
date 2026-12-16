import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Download, GripVertical, Pencil, Plus, Trash2, TriangleAlert, Upload } from "lucide-react";
import { toast } from "sonner";
import { EncabezadoPagina } from "@/components/comunes/EncabezadoPagina";
import { TarjetaIndicador } from "@/components/comunes/TarjetaIndicador";
import {
  DialogoMontoGasto,
  DialogoPlantillaGastos,
  DialogoRubroGasto,
} from "@/components/proyeccion-gastos/DialogosGastos";
import { GraficosProyeccion } from "@/components/proyeccion-gastos/GraficosProyeccion";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { filtrarPorCompania, useApp } from "@/contexto/AppContexto";
import type { Moneda } from "@/data/tipos";
import { useProyeccionGastos } from "@/hooks/use-proyeccion-gastos";
import { calcularSaldoProyectado, calcularSaldosPorBanco, contratosPendientesEnUsd, totalizarSaldos } from "@/lib/calculos";
import { formatearMoneda, formatearNumero } from "@/lib/formato";
import { coberturaEnCascada, puntosProyeccion } from "@/lib/graficos-proyeccion";
import { useFiltroGuardado } from "@/lib/preferencias";
import { moverRubro, ordenarRubros, type OrdenRubros } from "@/lib/orden-rubros";
import {
  MAX_MESES_ADELANTE,
  MAX_MESES_ATRAS,
  MESES_HORIZONTE,
  claveEstimado,
  completarMesesNuevos,
  convertirMoneda,
  desplazarPeriodo,
  etiquetaMes,
  gastosPorMes,
  ingresosProyectados,
  inicioDeVentana,
  leerEscenario,
  mesesCubiertosDe,
  primerMesNegativoDe,
  saldoSegunEscenario,
  mesesDeCalculo,
  mesesDesde,
  proyectarFlujo,
  type RubroGasto,
} from "@/lib/proyeccion-gastos";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/proyeccion-gastos")({
  // «desde» tiene prioridad sobre el mes recordado por usuario; Hoy conserva la ventana móvil.
  validateSearch: (search: Record<string, unknown>): { desde?: string } =>
    typeof search["desde"] === "string" ? { desde: search["desde"] } : {},
  head: () => ({
    meta: [
      { title: "Proyección de gastos | Aplix Cash Flow Insights" },
      {
        name: "description",
        content:
          "Gastos presupuestados por rubro y mes frente al saldo en bancos y los ingresos proyectados, con la posición neta de los próximos doce meses.",
      },
      { property: "og:title", content: "Proyección de gastos | Aplix Cash Flow Insights" },
      {
        property: "og:description",
        content: "Posición de caja de los próximos meses considerando gastos, bancos e ingresos esperados.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PaginaProyeccionGastos,
});

const celda = "px-2.5 py-1.5 text-right font-mono text-xs tabular-nums whitespace-nowrap";
const fija = "sticky left-0 z-10 px-3 py-1.5 text-left text-xs";

function Monto({ valor, resaltar = false }: { valor: number; resaltar?: boolean }) {
  return (
    <span className={cn(valor < -0.009 && "text-destructive", resaltar && "font-semibold")}>
      {formatearNumero(valor)}
    </span>
  );
}

function FilaPosicion({
  etiqueta,
  valores,
  total,
  variante = "normal",
}: {
  etiqueta: string;
  /** null: mes ya transcurrido, sin proyección. */
  valores: (number | null)[];
  /** Los saldos acumulados no se suman: se deja la celda vacía. */
  total?: number;
  variante?: "normal" | "detalle" | "saldo";
}) {
  const fondo = variante === "saldo" ? "bg-muted" : "bg-card";
  return (
    <tr className={cn("border-b border-border last:border-0", variante === "saldo" && "bg-muted font-medium")}>
      <th
        scope="row"
        className={cn(fija, fondo, "whitespace-nowrap", variante === "detalle" ? "pl-6 font-normal text-muted-foreground" : "font-medium")}
      >
        {etiqueta}
      </th>
      {valores.map((v, i) => (
        <td key={i} className={celda}>
          {v === null ? <span className="text-muted-foreground">—</span> : <Monto valor={v} resaltar={variante === "saldo"} />}
        </td>
      ))}
      <td className={cn(celda, "border-l border-border")}>
        {total === undefined ? <span className="text-muted-foreground">—</span> : <Monto valor={total} resaltar />}
      </td>
    </tr>
  );
}

function PaginaProyeccionGastos() {
  const {
    bancos,
    pagos,
    erogaciones,
    transferencias,
    facturasCalculadas,
    pedidos,
    contratos,
    contratosDelMes,
    contratosMesPagados,
    companias,
    companiaActiva,
    tipoCambio,
    hoy,
    usuario,
    esAdministrador,
    puedeEditar,
  } = useApp();
  const gastos = useProyeccionGastos();
  const navigate = Route.useNavigate();
  const { desde } = Route.useSearch();
  const [mesGuardado, setMesGuardado] = useFiltroGuardado<string>("proyeccionGastos", "mesInicio", "");
  const [monedaGuardada, setMoneda] = useFiltroGuardado<string>("proyeccionGastos", "moneda", "USD");
  const moneda: Moneda = monedaGuardada === "CRC" ? "CRC" : "USD";
  const [orden, setOrden] = useFiltroGuardado<OrdenRubros>("proyeccionGastos", "ordenRubros", { modo: "manual", ids: [] });
  const [posicionContraida, setPosicionContraida] = useFiltroGuardado<boolean>("proyeccionGastos", "posicionContraida", false);
  const [gastosContraidos, setGastosContraidos] = useFiltroGuardado<boolean>("proyeccionGastos", "gastosContraidos", false);
  const [graficosOcultos, setGraficosOcultos] = useFiltroGuardado<boolean>("proyeccionGastos", "graficosContraidos", false);
  const [escenarioGuardado, setEscenario] = useFiltroGuardado<string>("proyeccionGastos", "escenario", "ingresos");
  const escenario = leerEscenario(escenarioGuardado);
  const soloBancos = escenario === "bancos";
  const [arrastrado, setArrastrado] = useState<string | null>(null);
  const [destinoArrastre, setDestinoArrastre] = useState<string | null>(null);
  const [menuRubro, setMenuRubro] = useState<string | null>(null);
  const puedeAjustar = esAdministrador || (puedeEditar && usuario.editarProyeccionGastos === true);

  const [celdaEditada, setCeldaEditada] = useState<{ rubro: RubroGasto; periodo: string } | null>(null);
  const [dialogoRubro, setDialogoRubro] = useState<{ rubro: RubroGasto | null } | null>(null);
  const [plantillaAbierta, setPlantillaAbierta] = useState(false);
  const [porEliminar, setPorEliminar] = useState<RubroGasto | null>(null);

  const mesActual = hoy.slice(0, 7);
  const inicio = inicioDeVentana(mesActual, desde, mesGuardado);
  const meses = useMemo(() => mesesDesde(inicio, MESES_HORIZONTE), [inicio]);
  // La posición siempre parte del mes en curso, con el saldo en bancos de hoy.
  const mesesCalculo = useMemo(() => mesesDeCalculo(mesActual, meses), [mesActual, meses]);
  const { rubros, estimados } = useMemo(
    () =>
      completarMesesNuevos(ordenarRubros(filtrarPorCompania(gastos.rubros, companiaActiva), orden), [
        ...new Set([...meses, ...mesesCalculo]),
      ]),
    [gastos.rubros, companiaActiva, meses, mesesCalculo, orden],
  );
  const cambiarPosicion = (origen: string, destino: string) => {
    const ids = ordenarRubros(gastos.rubros, orden).map((r) => r.id);
    setOrden({ modo: "manual", ids: moverRubro(ids, origen, destino) });
    setArrastrado(null);
    setDestinoArrastre(null);
  };
  const moverVentana = (destino: string | null) => {
    setMesGuardado(destino ?? "");
    void navigate({
      to: ".",
      search: destino === null ? {} : { desde: destino },
      replace: true,
    });
  };
  const puedeRetroceder = inicio > desplazarPeriodo(mesActual, -MAX_MESES_ATRAS);
  const puedeAvanzar = inicio < desplazarPeriodo(mesActual, MAX_MESES_ADELANTE);
  const variasCompanias = companiaActiva === "todas" && companias.length > 1;
  const companiaInicial = companiaActiva === "todas" ? (companias[0]?.id ?? "") : companiaActiva;
  const codigoCompania = (id: string) => companias.find((c) => c.id === id)?.codigo ?? "";

  const proyeccion = useMemo(() => {
    const bancosVisibles = filtrarPorCompania(bancos, companiaActiva).filter((b) => b.activo);
    const saldo = (m: Moneda) =>
      totalizarSaldos(calcularSaldosPorBanco(bancosVisibles, pagos, erogaciones, m, transferencias)).saldoNeto;
    const saldoBancos =
      convertirMoneda(saldo("USD"), "USD", moneda, tipoCambio) + convertirMoneda(saldo("CRC"), "CRC", moneda, tipoCambio);
    // Mismo cálculo del Tablero y de Saldo consolidado: bancos + por cobrar + pedidos + contratos del mes.
    const consolidado = calcularSaldoProyectado(
      calcularSaldosPorBanco(bancosVisibles, pagos, erogaciones, "USD", transferencias),
      calcularSaldosPorBanco(bancosVisibles, pagos, erogaciones, "CRC", transferencias),
      filtrarPorCompania(facturasCalculadas, companiaActiva),
      filtrarPorCompania(pedidos, companiaActiva),
      tipoCambio,
      contratosPendientesEnUsd(filtrarPorCompania(contratosDelMes, companiaActiva), contratosMesPagados, tipoCambio).usd,
    );
    const saldoProyectado = convertirMoneda(consolidado.saldoProyectadoTotalUSD, "USD", moneda, tipoCambio);
    const gastosMes = gastosPorMes(rubros, meses, moneda, tipoCambio);
    const gastosCalculo = gastosPorMes(rubros, mesesCalculo, moneda, tipoCambio);
    const ingresos = ingresosProyectados({
      facturas: filtrarPorCompania(facturasCalculadas, companiaActiva),
      pedidos: filtrarPorCompania(pedidos, companiaActiva),
      contratos: filtrarPorCompania(contratos, companiaActiva),
      contratosMesPendientes: filtrarPorCompania(contratosDelMes, companiaActiva).filter(
        (c) => !c.yaDocumentado && !contratosMesPagados.has(`${c.contratoId}|${c.fecha}`),
      ),
      meses: mesesCalculo,
      moneda,
      tipoCambio,
    });
    return {
      saldoBancos,
      saldoProyectado,
      gastosMes,
      ingresos,
      flujo: proyectarFlujo(saldoBancos, mesesCalculo, gastosCalculo, ingresos.total),
    };
  }, [
    bancos, pagos, erogaciones, transferencias, facturasCalculadas, pedidos, contratos, contratosDelMes,
    contratosMesPagados, companiaActiva, rubros, meses, mesesCalculo, moneda, tipoCambio,
  ]);

  const { saldoBancos, saldoProyectado, gastosMes, ingresos, flujo } = proyeccion;
  const suma = (valores: (number | null)[]) => valores.reduce<number>((s, v) => s + (v ?? 0), 0);
  // Cada mes visible toma su valor del cálculo; los meses ya transcurridos no se proyectan.
  const indices = meses.map((m) => mesesCalculo.indexOf(m));
  const enVentana = <T,>(valores: readonly T[], leer: (v: T) => number) =>
    indices.map((i) => {
      const v = i === -1 ? undefined : valores[i];
      return v === undefined ? null : leer(v);
    });
  const numero = (v: number) => v;
  const ingresosVentana = {
    facturas: enVentana(ingresos.facturas, numero),
    pedidos: enVentana(ingresos.pedidos, numero),
    contratos: enVentana(ingresos.contratos, numero),
    total: enVentana(ingresos.total, numero),
  };
  const totalGastos = suma(gastosMes);
  const totalIngresos = suma(ingresosVentana.total);
  const gastosProyectados = enVentana(flujo.filas, (f) => -f.gastos);
  const totalGastosProyectados = suma(gastosProyectados);
  const hayMesesPasados = indices.includes(-1);
  const ventanaAdelantada = inicio > mesActual;
  const ultimoVisible = meses[meses.length - 1] ?? mesActual;
  const filaFinal =
    flujo.filas.find((f) => f.periodo === ultimoVisible) ?? flujo.filas[flujo.filas.length - 1];
  const posicionFinal = filaFinal ? saldoSegunEscenario(filaFinal, escenario) : saldoBancos;
  const primerNegativo = primerMesNegativoDe(flujo, escenario);
  const sinTipoCambio = !(tipoCambio > 0);
  // Saldo con que inicia cada mes en la capa «solo bancos».
  const inicioSoloBancos = enVentana(flujo.filas, (f) => f.saldoSoloBancos + f.gastos);
  const mesesCubiertos = mesesCubiertosDe(flujo, escenario);
  // Los gráficos leen los mismos meses y valores que las tablas.
  const puntosGrafico = puntosProyeccion(
    meses,
    soloBancos ? ingresosVentana.total.map((v) => (v === null ? null : 0)) : ingresosVentana.total,
    gastosMes,
    enVentana(flujo.filas, (f) => saldoSegunEscenario(f, escenario)),
  );
  const coberturaGrafico = coberturaEnCascada(puntosGrafico);
  const hayEstimados = rubros.some((r) => meses.some((m) => estimados.has(claveEstimado(r.id, m))));

  const descargarPlantilla = async () => {
    try {
      const XLSX = await import("xlsx");
      const filas: (string | number)[][] = [["Concepto", ...meses]];
      if (rubros.length) for (const r of rubros) filas.push([r.nombre, ...meses.map((m) => r.montos[m] ?? 0)]);
      else filas.push(["ALQUILER DE OFICINAS", ...meses.map(() => 0)], ["PLANILLAS", ...meses.map(() => 0)]);
      const libro = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(libro, XLSX.utils.aoa_to_sheet(filas), "Gastos");
      XLSX.writeFile(libro, "plantilla-proyeccion-gastos.xlsx");
    } catch {
      toast.error("No se pudo generar la plantilla.");
    }
  };

  const columnasMes = meses.map((m) => (
    <th key={m} scope="col" className="px-2.5 py-2 text-right text-xs font-medium whitespace-nowrap">
      {etiquetaMes(m)}
    </th>
  ));

  return (
    <div className="space-y-6">
      <EncabezadoPagina
        titulo="Proyección de gastos"
        descripcion="Primero los gastos presupuestados contra el saldo en bancos; luego la misma proyección sumando los ingresos que el sistema ya registra (facturas por cobrar, pedidos pendientes y contratos)."
        acciones={
          <Tabs value={moneda} onValueChange={setMoneda}>
            <TabsList aria-label="Moneda de presentación">
              <TabsTrigger value="USD">USD</TabsTrigger>
              <TabsTrigger value="CRC">CRC</TabsTrigger>
            </TabsList>
          </Tabs>
        }
      />

      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Periodo de la proyección">
        <Button
          variant="outline"
          size="icon"
          className="size-8"
          aria-label="Mes anterior"
          disabled={!puedeRetroceder}
          onClick={() => moverVentana(desplazarPeriodo(inicio, -1))}
        >
          <ChevronLeft className="size-4" />
        </Button>
        <p className="min-w-40 text-center text-sm font-medium" data-testid="periodo-ventana" aria-live="polite">
          {etiquetaMes(inicio)} – {etiquetaMes(ultimoVisible)}
        </p>
        <Button
          variant="outline"
          size="icon"
          className="size-8"
          aria-label="Mes siguiente"
          disabled={!puedeAvanzar}
          onClick={() => moverVentana(desplazarPeriodo(inicio, 1))}
        >
          <ChevronRight className="size-4" />
        </Button>
        <Button variant="outline" size="sm" disabled={inicio === mesActual} onClick={() => moverVentana(null)}>
          Hoy
        </Button>
        {inicio !== mesActual ? (
          <p className="text-xs text-muted-foreground">
            {ventanaAdelantada
              ? `El saldo inicial de ${etiquetaMes(inicio)} es la posición proyectada desde ${etiquetaMes(mesActual)}.`
              : `Los meses anteriores a ${etiquetaMes(mesActual)} muestran solo el presupuesto; la posición se proyecta desde el mes en curso.`}
          </p>
        ) : null}
      </div>

      {sinTipoCambio ? (
        <div className="flex items-start gap-2 rounded-md border border-border bg-advertencia-suave p-3 text-sm" role="alert">
          <TriangleAlert className="mt-0.5 size-4 shrink-0" />
          <p>No hay un tipo de cambio registrado: los montos en la otra moneda no se incluyen en la proyección.</p>
        </div>
      ) : null}
      {gastos.error ? (
        <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm whitespace-pre-line text-destructive" role="alert">
          No se pudieron leer los gastos proyectados. {gastos.error}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <Tabs value={escenario} onValueChange={setEscenario}>
          <TabsList aria-label="Escenario de la proyección">
            <TabsTrigger value="bancos">Solo bancos</TabsTrigger>
            <TabsTrigger value="ingresos">Con ingresos proyectados</TabsTrigger>
          </TabsList>
        </Tabs>
        <p className="text-xs text-muted-foreground" data-testid="escenario-detalle">
          {soloBancos
            ? "Escenario conservador: los gastos se cubren únicamente con el saldo en bancos de hoy."
            : "Flujo completo: al saldo en bancos se suman los cobros esperados de cada mes."}
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5">
        <TarjetaIndicador
          titulo={`Saldo en bancos (${moneda})`}
          valor={formatearMoneda(saldoBancos, moneda)}
          detalle={`Tipo de cambio ${formatearNumero(tipoCambio)}`}
          tono="primario"
        />
        <TarjetaIndicador
          titulo={`Saldo proyectado (${moneda})`}
          valor={formatearMoneda(saldoProyectado, moneda)}
          detalle="Bancos + facturas por cobrar + pedidos pendientes + contratos del mes"
        />
        <TarjetaIndicador
          titulo={inicio === mesActual ? "Gastos a 12 meses" : `Gastos ${etiquetaMes(inicio)} – ${etiquetaMes(ultimoVisible)}`}
          valor={formatearMoneda(totalGastos, moneda)}
          detalle={`${rubros.length} rubros presupuestados`}
        />
        <TarjetaIndicador
          titulo={soloBancos ? "Cobertura solo con bancos" : "Cobertura con ingresos proyectados"}
          valor={
            mesesCubiertos === null
              ? `Más de ${mesesCalculo.length} meses`
              : mesesCubiertos === 1
                ? "1 mes"
                : `${mesesCubiertos} meses`
          }
          detalle={
            mesesCubiertos === null
              ? soloBancos
                ? "El saldo actual cubre todo el horizonte"
                : "El saldo actual y los ingresos proyectados cubren todo el horizonte"
              : `${soloBancos ? "Sin ingresos" : "Aun con los ingresos proyectados"}, el saldo se agota en ${etiquetaMes(mesesCalculo[mesesCubiertos] ?? "")}`
          }
          tono={mesesCubiertos === null ? "exito" : mesesCubiertos < 3 ? "peligro" : "advertencia"}
        />
        <TarjetaIndicador
          titulo={`${soloBancos ? "Saldo sin ingresos" : "Posición"} a ${etiquetaMes(filaFinal?.periodo ?? ultimoVisible)}`}
          valor={formatearMoneda(posicionFinal, moneda)}
          detalle={
            primerNegativo
              ? `Queda en negativo desde ${etiquetaMes(primerNegativo)}`
              : soloBancos
                ? "Solo con el saldo en bancos, sin ingresos"
                : `Con ingresos proyectados por ${formatearMoneda(totalIngresos, moneda)}`
          }
          tono={posicionFinal < 0 || primerNegativo ? "peligro" : "exito"}
        />
      </div>

      <GraficosProyeccion
        puntos={puntosGrafico}
        cobertura={coberturaGrafico}
        escenario={escenario}
        moneda={moneda}
        periodo={`${etiquetaMes(inicio)} – ${etiquetaMes(ultimoVisible)}`}
        contraida={graficosOcultos}
        onContraidaCambio={setGraficosOcultos}
      />

      <section className="space-y-2" aria-labelledby="titulo-posicion">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div className="flex items-center gap-2">
          <h2 id="titulo-posicion" className="text-base font-semibold">
            Posición proyectada
          </h2>
          <Button variant="ghost" size="icon" className="size-8 shrink-0"
            aria-label={`${posicionContraida ? "Expandir" : "Contraer"} Posición proyectada`}
            aria-expanded={!posicionContraida} aria-controls="tabla-posicion"
            onClick={() => setPosicionContraida((anterior) => !anterior)}>
            {posicionContraida ? <ChevronDown className="size-4" /> : <ChevronUp className="size-4" />}
          </Button>
          </div>
          <p className="text-xs text-muted-foreground">
            Montos en {moneda}. El mes en curso incluye lo vencido.
            {hayMesesPasados ? " Los meses ya transcurridos no se proyectan." : ""}
          </p>
        </div>
        <div className="overflow-x-auto rounded-lg border border-border bg-card">
          <table id="tabla-posicion" className="w-full border-collapse" data-testid="grid-posicion">
            <thead>
              <tr className="border-b border-border bg-muted/50">
                <th scope="col" className={cn(fija, "bg-muted py-2 font-medium")}>
                  Concepto
                </th>
                {columnasMes}
                <th scope="col" className="border-l border-border px-2.5 py-2 text-right text-xs font-medium">
                  Total
                </th>
              </tr>
            </thead>
            <tbody>
              {!posicionContraida ? <>
              <tr className="border-b border-border">
                <th colSpan={meses.length + 2} scope="colgroup" className="bg-card px-3 pt-3 pb-1 text-left text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                  1. Solo con el saldo en bancos
                </th>
              </tr>
              <FilaPosicion etiqueta="Saldo inicial en bancos" valores={inicioSoloBancos} />
              <FilaPosicion etiqueta="Gastos proyectados" valores={gastosProyectados} total={totalGastosProyectados} />
              </> : null}
              <FilaPosicion etiqueta="Saldo sin ingresos" valores={enVentana(flujo.filas, (f) => f.saldoSoloBancos)} variante="saldo" />
              {!posicionContraida && !soloBancos ? <>
              <tr className="border-b border-border">
                <th colSpan={meses.length + 2} scope="colgroup" className="bg-card px-3 pt-4 pb-1 text-left text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                  2. Con los ingresos proyectados
                </th>
              </tr>
              <FilaPosicion etiqueta="Facturas por cobrar" valores={ingresosVentana.facturas} total={suma(ingresosVentana.facturas)} variante="detalle" />
              <FilaPosicion etiqueta="Pedidos pendientes" valores={ingresosVentana.pedidos} total={suma(ingresosVentana.pedidos)} variante="detalle" />
              <FilaPosicion etiqueta="Contratos por facturar" valores={ingresosVentana.contratos} total={suma(ingresosVentana.contratos)} variante="detalle" />
              <FilaPosicion etiqueta="Ingresos proyectados" valores={ingresosVentana.total} total={totalIngresos} />
              <FilaPosicion etiqueta="Gastos proyectados" valores={gastosProyectados} total={totalGastosProyectados} />
              <FilaPosicion etiqueta="Neto del mes" valores={enVentana(flujo.filas, (f) => f.neto)} total={totalIngresos + totalGastosProyectados} />
              </> : null}
              {soloBancos ? null : (
                <FilaPosicion etiqueta="Posición acumulada" valores={enVentana(flujo.filas, (f) => f.posicion)} variante="saldo" />
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-2" aria-labelledby="titulo-gastos">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2">
            <h2 id="titulo-gastos" className="text-base font-semibold">
              Gastos por rubro
            </h2>
            <Button variant="ghost" size="icon" className="size-8 shrink-0"
              aria-label={`${gastosContraidos ? "Expandir" : "Contraer"} Gastos por rubro`}
              aria-expanded={!gastosContraidos} aria-controls="tabla-gastos"
              onClick={() => setGastosContraidos((anterior) => !anterior)}>
              {gastosContraidos ? <ChevronDown className="size-4" /> : <ChevronUp className="size-4" />}
            </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              Montos en {moneda}.{" "}
              {puedeAjustar
                ? "Seleccione un monto para ajustarlo."
                : "Solo los usuarios con el privilegio de ajuste pueden modificar los montos."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Tabs value={orden.modo} onValueChange={(modo) => setOrden({ ...orden, modo: modo === "alfabetico" ? "alfabetico" : "manual" })}>
              <TabsList aria-label="Orden de los rubros">
                <TabsTrigger value="alfabetico">Alfabético A–Z</TabsTrigger>
                <TabsTrigger value="manual">Manual</TabsTrigger>
              </TabsList>
            </Tabs>
            <Button variant="outline" size="sm" className="gap-1.5" onClick={() => void descargarPlantilla()}>
              <Download className="size-4" /> Descargar plantilla
            </Button>
            {puedeAjustar ? (
              <>
                <Button variant="outline" size="sm" className="gap-1.5" onClick={() => setPlantillaAbierta(true)}>
                  <Upload className="size-4" /> Subir plantilla
                </Button>
                <Button size="sm" className="gap-1.5" onClick={() => setDialogoRubro({ rubro: null })}>
                  <Plus className="size-4" /> Agregar rubro
                </Button>
              </>
            ) : null}
          </div>
        </div>
        <div className="overflow-x-auto rounded-lg border border-border bg-card">
          <table id="tabla-gastos" className="w-full border-collapse" data-testid="grid-gastos">
            <thead>
              <tr className="border-b border-border bg-muted/50">
                <th scope="col" className={cn(fija, "bg-muted py-2 font-medium")}>
                  <span className="block min-w-48">Rubro</span>
                </th>
                {columnasMes}
                <th scope="col" className="border-l border-border px-2.5 py-2 text-right text-xs font-medium">
                  Total
                </th>
              </tr>
            </thead>
            <tbody hidden={gastosContraidos}>
              {rubros.map((r, indiceRubro) => {
                const valores = meses.map((m) => convertirMoneda(r.montos[m] ?? 0, r.moneda, moneda, tipoCambio));
                return (
                  <tr key={r.id}
                    className={cn("border-b border-border last:border-0", arrastrado === r.id && "opacity-50", destinoArrastre === r.id && "outline-2 outline-primary")}
                    onDragOver={(e) => { if (arrastrado && orden.modo === "manual") { e.preventDefault(); e.dataTransfer.dropEffect = "move"; setDestinoArrastre(r.id); } }}
                    onDrop={(e) => { e.preventDefault(); if (arrastrado) cambiarPosicion(arrastrado, r.id); }}
                  >
                    <th scope="row" className={cn(fija, "bg-card font-normal")}>
                      <div className="flex min-w-48 items-center gap-2">
                        <DropdownMenu open={menuRubro === r.id} onOpenChange={(abierto) => setMenuRubro(abierto ? r.id : null)}>
                          <DropdownMenuTrigger asChild>
                            <span className="inline-flex shrink-0">
                            <Button variant="ghost" size="icon" className="size-7 shrink-0 cursor-grab active:cursor-grabbing"
                              aria-label={`Ordenar rubro ${r.nombre}`}
                              aria-haspopup="menu" aria-expanded={menuRubro === r.id}
                              onPointerDown={(e) => e.stopPropagation()}
                              onClick={() => setMenuRubro(menuRubro === r.id ? null : r.id)}
                              title={orden.modo === "manual" ? "Arrastre para ordenar o pulse para ver opciones" : "Pulse para mover este rubro manualmente"}
                              draggable={orden.modo === "manual"}
                              onDragStart={(e) => { e.dataTransfer.setData("text/plain", r.id); e.dataTransfer.effectAllowed = "move"; setArrastrado(r.id); }}
                              onDragEnd={() => { setArrastrado(null); setDestinoArrastre(null); }}>
                              <GripVertical className="size-4" />
                            </Button>
                            </span>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="start">
                            <DropdownMenuItem disabled={indiceRubro === 0} onSelect={() => { const anterior = rubros[indiceRubro - 1]; if (anterior) cambiarPosicion(r.id, anterior.id); }}>Mover arriba</DropdownMenuItem>
                            <DropdownMenuItem disabled={indiceRubro === rubros.length - 1} onSelect={() => { const siguiente = rubros[indiceRubro + 1]; if (siguiente) cambiarPosicion(r.id, siguiente.id); }}>Mover abajo</DropdownMenuItem>
                            <DropdownMenuItem disabled={indiceRubro === 0} onSelect={() => { const primero = rubros[0]; if (primero) cambiarPosicion(r.id, primero.id); }}>Mover al inicio</DropdownMenuItem>
                            <DropdownMenuItem disabled={indiceRubro === rubros.length - 1} onSelect={() => { const ultimo = rubros[rubros.length - 1]; if (ultimo) cambiarPosicion(r.id, ultimo.id); }}>Mover al final</DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                        <span className="min-w-0 flex-1 text-left">
                          {variasCompanias ? (
                            <span className="mr-1.5 rounded border border-border px-1 font-mono text-[10px] text-muted-foreground">
                              {codigoCompania(r.companiaId)}
                            </span>
                          ) : null}
                          {r.nombre}
                          {r.moneda !== moneda ? (
                            <span className="ml-1.5 text-[10px] text-muted-foreground">({r.moneda})</span>
                          ) : null}
                        </span>
                        {puedeAjustar ? (
                          <span className="flex shrink-0">
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-6"
                              aria-label={`Editar rubro ${r.nombre}`}
                              onClick={() => setDialogoRubro({ rubro: r })}
                            >
                              <Pencil className="size-3.5" />
                            </Button>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="size-6 text-destructive"
                              aria-label={`Eliminar rubro ${r.nombre}`}
                              onClick={() => setPorEliminar(r)}
                            >
                              <Trash2 className="size-3.5" />
                            </Button>
                          </span>
                        ) : null}
                      </div>
                    </th>
                    {meses.map((m, i) => {
                      const estimado = estimados.has(claveEstimado(r.id, m));
                      const texto = formatearNumero(valores[i] ?? 0);
                      return (
                        <td
                          key={m}
                          className={cn(celda, puedeAjustar && "p-0", estimado && "text-muted-foreground italic")}
                          title={estimado ? "Estimado: repite el último monto presupuestado" : undefined}
                          data-estimado={estimado ? "si" : undefined}
                        >
                          {puedeAjustar ? (
                            <button
                              type="button"
                              className={cn(
                                "w-full cursor-pointer px-2.5 py-1.5 text-right hover:bg-accent focus-visible:bg-accent focus-visible:outline-hidden",
                                estimado && "italic",
                              )}
                              aria-label={`${r.nombre}, ${etiquetaMes(m)}: ${texto}${estimado ? " (estimado)" : ""}`}
                              onClick={() => setCeldaEditada({ rubro: r, periodo: m })}
                            >
                              {texto}
                            </button>
                          ) : (
                            texto
                          )}
                        </td>
                      );
                    })}
                    <td className={cn(celda, "border-l border-border font-semibold")}>{formatearNumero(suma(valores))}</td>
                  </tr>
                );
              })}
              {!rubros.length ? (
                <tr>
                  <td colSpan={meses.length + 2} className="px-3 py-10 text-center text-sm text-muted-foreground">
                    {gastos.cargando
                      ? "Cargando gastos…"
                      : puedeAjustar
                        ? "Aún no hay gastos registrados. Suba la plantilla de Excel o agregue un rubro."
                        : "Aún no hay gastos registrados."}
                  </td>
                </tr>
              ) : null}
            </tbody>
              <tfoot>
                <tr className="border-t border-border bg-muted font-medium">
                  <th scope="row" className={cn(fija, "bg-muted font-semibold")}>
                    <span className="block min-w-48">Total de gastos</span>
                  </th>
                  {gastosMes.map((g, i) => (
                    <td key={i} className={cn(celda, "font-semibold")}>
                      {formatearNumero(g)}
                    </td>
                  ))}
                  <td className={cn(celda, "border-l border-border font-semibold")}>{formatearNumero(totalGastos)}</td>
                </tr>
              </tfoot>
          </table>
        </div>
        {!gastosContraidos ? <p className="text-xs text-muted-foreground">El orden se recuerda por usuario. En modo Manual, arrastre los puntos junto al rubro o púlselos para moverlo.</p> : null}
        {hayEstimados && !gastosContraidos ? (
          <p className="text-xs text-muted-foreground" data-testid="nota-estimados">
            Los montos en cursiva son estimados: el mes aún no tiene presupuesto y repite el último monto del rubro
            hasta que se ajuste o se suba una plantilla que lo incluya.
          </p>
        ) : null}
      </section>

      <DialogoMontoGasto
        celda={celdaEditada}
        meses={meses}
        onCerrar={() => setCeldaEditada(null)}
        onGuardar={(rubro, periodos, monto) => gastos.ajustarMonto(rubro.id, periodos, monto)}
      />
      <DialogoRubroGasto
        abierto={dialogoRubro !== null}
        rubro={dialogoRubro?.rubro ?? null}
        companias={companias}
        companiaInicial={companiaInicial}
        onCerrar={() => setDialogoRubro(null)}
        onGuardar={({ companiaId, nombre, moneda: monedaRubro }) =>
          dialogoRubro?.rubro
            ? gastos.cambiarRubro(dialogoRubro.rubro.id, nombre, monedaRubro)
            : gastos.agregarRubro(companiaId, nombre, monedaRubro)
        }
      />
      <DialogoPlantillaGastos
        abierto={plantillaAbierta}
        companias={companias}
        companiaInicial={companiaInicial}
        onCerrar={() => setPlantillaAbierta(false)}
        onCargar={(companiaId, monedaArchivo, plantilla) => gastos.importar(companiaId, monedaArchivo, plantilla.rubros)}
      />
      <AlertDialog open={porEliminar !== null} onOpenChange={(a) => !a && setPorEliminar(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>¿Eliminar el rubro?</AlertDialogTitle>
            <AlertDialogDescription>
              Se eliminará «{porEliminar?.nombre}» con todos sus montos mensuales. Esta acción no se puede deshacer.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                const rubro = porEliminar;
                if (!rubro) return;
                void gastos.eliminarRubro(rubro.id).then((listo) => listo && toast.success("Rubro eliminado"));
              }}
            >
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

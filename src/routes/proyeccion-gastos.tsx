import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Download, Pencil, Plus, Trash2, TriangleAlert, Upload } from "lucide-react";
import { toast } from "sonner";
import { EncabezadoPagina } from "@/components/comunes/EncabezadoPagina";
import { TarjetaIndicador } from "@/components/comunes/TarjetaIndicador";
import {
  DialogoMontoGasto,
  DialogoPlantillaGastos,
  DialogoRubroGasto,
} from "@/components/proyeccion-gastos/DialogosGastos";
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
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { filtrarPorCompania, useApp } from "@/contexto/AppContexto";
import type { Moneda } from "@/data/tipos";
import { useProyeccionGastos } from "@/hooks/use-proyeccion-gastos";
import { calcularSaldosPorBanco, totalizarSaldos } from "@/lib/calculos";
import { formatearMoneda, formatearNumero } from "@/lib/formato";
import { useFiltroGuardado } from "@/lib/preferencias";
import {
  MESES_HORIZONTE,
  convertirMoneda,
  etiquetaMes,
  gastosPorMes,
  ingresosProyectados,
  mesesDesde,
  proyectarFlujo,
  type RubroGasto,
} from "@/lib/proyeccion-gastos";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/proyeccion-gastos")({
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
  valores: number[];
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
          <Monto valor={v} resaltar={variante === "saldo"} />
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
  const [monedaGuardada, setMoneda] = useFiltroGuardado<string>("proyeccionGastos", "moneda", "USD");
  const moneda: Moneda = monedaGuardada === "CRC" ? "CRC" : "USD";
  const puedeAjustar = esAdministrador || (puedeEditar && usuario.editarProyeccionGastos === true);

  const [celdaEditada, setCeldaEditada] = useState<{ rubro: RubroGasto; periodo: string } | null>(null);
  const [dialogoRubro, setDialogoRubro] = useState<{ rubro: RubroGasto | null } | null>(null);
  const [plantillaAbierta, setPlantillaAbierta] = useState(false);
  const [porEliminar, setPorEliminar] = useState<RubroGasto | null>(null);

  const meses = useMemo(() => mesesDesde(hoy.slice(0, 7), MESES_HORIZONTE), [hoy]);
  const rubros = useMemo(
    () => filtrarPorCompania(gastos.rubros, companiaActiva),
    [gastos.rubros, companiaActiva],
  );
  const variasCompanias = companiaActiva === "todas" && companias.length > 1;
  const companiaInicial = companiaActiva === "todas" ? (companias[0]?.id ?? "") : companiaActiva;
  const codigoCompania = (id: string) => companias.find((c) => c.id === id)?.codigo ?? "";

  const proyeccion = useMemo(() => {
    const bancosVisibles = filtrarPorCompania(bancos, companiaActiva).filter((b) => b.activo);
    const saldo = (m: Moneda) =>
      totalizarSaldos(calcularSaldosPorBanco(bancosVisibles, pagos, erogaciones, m, transferencias)).saldoNeto;
    const saldoBancos =
      convertirMoneda(saldo("USD"), "USD", moneda, tipoCambio) + convertirMoneda(saldo("CRC"), "CRC", moneda, tipoCambio);
    const gastosMes = gastosPorMes(rubros, meses, moneda, tipoCambio);
    const ingresos = ingresosProyectados({
      facturas: filtrarPorCompania(facturasCalculadas, companiaActiva),
      pedidos: filtrarPorCompania(pedidos, companiaActiva),
      contratos: filtrarPorCompania(contratos, companiaActiva),
      contratosMesPendientes: filtrarPorCompania(contratosDelMes, companiaActiva).filter(
        (c) => !c.yaDocumentado && !contratosMesPagados.has(`${c.contratoId}|${c.fecha}`),
      ),
      meses,
      moneda,
      tipoCambio,
    });
    return { saldoBancos, gastosMes, ingresos, flujo: proyectarFlujo(saldoBancos, meses, gastosMes, ingresos.total) };
  }, [
    bancos, pagos, erogaciones, transferencias, facturasCalculadas, pedidos, contratos, contratosDelMes,
    contratosMesPagados, companiaActiva, rubros, meses, moneda, tipoCambio,
  ]);

  const { saldoBancos, gastosMes, ingresos, flujo } = proyeccion;
  const suma = (valores: number[]) => valores.reduce((s, v) => s + v, 0);
  const totalGastos = suma(gastosMes);
  const totalIngresos = suma(ingresos.total);
  const posicionFinal = flujo.filas[flujo.filas.length - 1]?.posicion ?? saldoBancos;
  const sinTipoCambio = !(tipoCambio > 0);
  // Saldo con que inicia cada mes en la capa «solo bancos».
  const inicioSoloBancos = flujo.filas.map((f) => f.saldoSoloBancos + f.gastos);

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

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <TarjetaIndicador
          titulo={`Saldo en bancos (${moneda})`}
          valor={formatearMoneda(saldoBancos, moneda)}
          detalle={`Tipo de cambio ${formatearNumero(tipoCambio)}`}
          tono="primario"
        />
        <TarjetaIndicador
          titulo="Gastos a 12 meses"
          valor={formatearMoneda(totalGastos, moneda)}
          detalle={`${rubros.length} rubros presupuestados`}
        />
        <TarjetaIndicador
          titulo="Cobertura solo con bancos"
          valor={
            flujo.mesesCobertura === null
              ? "Más de 12 meses"
              : flujo.mesesCobertura === 1
                ? "1 mes"
                : `${flujo.mesesCobertura} meses`
          }
          detalle={
            flujo.mesesCobertura === null
              ? "El saldo actual cubre todo el horizonte"
              : `Sin ingresos, el saldo se agota en ${etiquetaMes(meses[flujo.mesesCobertura] ?? "")}`
          }
          tono={flujo.mesesCobertura === null ? "exito" : flujo.mesesCobertura < 3 ? "peligro" : "advertencia"}
        />
        <TarjetaIndicador
          titulo={`Posición a ${etiquetaMes(meses[meses.length - 1] ?? "")}`}
          valor={formatearMoneda(posicionFinal, moneda)}
          detalle={
            flujo.primerMesNegativo
              ? `Queda en negativo desde ${etiquetaMes(flujo.primerMesNegativo)}`
              : `Con ingresos proyectados por ${formatearMoneda(totalIngresos, moneda)}`
          }
          tono={posicionFinal < 0 || flujo.primerMesNegativo ? "peligro" : "exito"}
        />
      </div>

      <section className="space-y-2" aria-labelledby="titulo-posicion">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="titulo-posicion" className="text-base font-semibold">
            Posición proyectada
          </h2>
          <p className="text-xs text-muted-foreground">Montos en {moneda}. El mes en curso incluye lo vencido.</p>
        </div>
        <div className="overflow-x-auto rounded-lg border border-border bg-card">
          <table className="w-full border-collapse" data-testid="grid-posicion">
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
              <tr className="border-b border-border">
                <th colSpan={meses.length + 2} scope="colgroup" className="bg-card px-3 pt-3 pb-1 text-left text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                  1. Solo con el saldo en bancos
                </th>
              </tr>
              <FilaPosicion etiqueta="Saldo inicial en bancos" valores={inicioSoloBancos} />
              <FilaPosicion etiqueta="Gastos proyectados" valores={gastosMes.map((g) => -g)} total={-totalGastos} />
              <FilaPosicion etiqueta="Saldo sin ingresos" valores={flujo.filas.map((f) => f.saldoSoloBancos)} variante="saldo" />
              <tr className="border-b border-border">
                <th colSpan={meses.length + 2} scope="colgroup" className="bg-card px-3 pt-4 pb-1 text-left text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                  2. Con los ingresos proyectados
                </th>
              </tr>
              <FilaPosicion etiqueta="Facturas por cobrar" valores={ingresos.facturas} total={suma(ingresos.facturas)} variante="detalle" />
              <FilaPosicion etiqueta="Pedidos pendientes" valores={ingresos.pedidos} total={suma(ingresos.pedidos)} variante="detalle" />
              <FilaPosicion etiqueta="Contratos por facturar" valores={ingresos.contratos} total={suma(ingresos.contratos)} variante="detalle" />
              <FilaPosicion etiqueta="Ingresos proyectados" valores={ingresos.total} total={totalIngresos} />
              <FilaPosicion etiqueta="Gastos proyectados" valores={gastosMes.map((g) => -g)} total={-totalGastos} />
              <FilaPosicion etiqueta="Neto del mes" valores={flujo.filas.map((f) => f.neto)} total={totalIngresos - totalGastos} />
              <FilaPosicion etiqueta="Posición acumulada" valores={flujo.filas.map((f) => f.posicion)} variante="saldo" />
            </tbody>
          </table>
        </div>
      </section>

      <section className="space-y-2" aria-labelledby="titulo-gastos">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 id="titulo-gastos" className="text-base font-semibold">
              Gastos por rubro
            </h2>
            <p className="text-xs text-muted-foreground">
              Montos en {moneda}.{" "}
              {puedeAjustar
                ? "Seleccione un monto para ajustarlo."
                : "Solo los usuarios con el privilegio de ajuste pueden modificar los montos."}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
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
          <table className="w-full border-collapse" data-testid="grid-gastos">
            <thead>
              <tr className="border-b border-border bg-muted/50">
                <th scope="col" className={cn(fija, "bg-muted py-2 font-medium")}>
                  Rubro
                </th>
                {columnasMes}
                <th scope="col" className="border-l border-border px-2.5 py-2 text-right text-xs font-medium">
                  Total
                </th>
              </tr>
            </thead>
            <tbody>
              {rubros.map((r) => {
                const valores = meses.map((m) => convertirMoneda(r.montos[m] ?? 0, r.moneda, moneda, tipoCambio));
                return (
                  <tr key={r.id} className="border-b border-border last:border-0">
                    <th scope="row" className={cn(fija, "bg-card font-normal")}>
                      <div className="flex min-w-48 items-center justify-between gap-2">
                        <span>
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
                    {meses.map((m, i) => (
                      <td key={m} className={cn(celda, puedeAjustar && "p-0")}>
                        {puedeAjustar ? (
                          <button
                            type="button"
                            className="w-full cursor-pointer px-2.5 py-1.5 text-right hover:bg-accent focus-visible:bg-accent focus-visible:outline-hidden"
                            aria-label={`${r.nombre}, ${etiquetaMes(m)}: ${formatearNumero(valores[i] ?? 0)}`}
                            onClick={() => setCeldaEditada({ rubro: r, periodo: m })}
                          >
                            {formatearNumero(valores[i] ?? 0)}
                          </button>
                        ) : (
                          formatearNumero(valores[i] ?? 0)
                        )}
                      </td>
                    ))}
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
            {rubros.length ? (
              <tfoot>
                <tr className="border-t border-border bg-muted font-medium">
                  <th scope="row" className={cn(fija, "bg-muted font-semibold")}>
                    Total de gastos
                  </th>
                  {gastosMes.map((g, i) => (
                    <td key={i} className={cn(celda, "font-semibold")}>
                      {formatearNumero(g)}
                    </td>
                  ))}
                  <td className={cn(celda, "border-l border-border font-semibold")}>{formatearNumero(totalGastos)}</td>
                </tr>
              </tfoot>
            ) : null}
          </table>
        </div>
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

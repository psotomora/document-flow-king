import { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  LabelList,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { FiltroFechas } from "@/components/comunes/FiltroFechas";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type { Moneda } from "@/data/tipos";
import { rangoPeriodo, type PeriodoFecha } from "@/lib/filtros-fecha";
import { formatearFecha, formatearMoneda, formatearPorcentaje } from "@/lib/formato";
import {
  clientesConMasCobros,
  facturadoVsCobrado,
  rangoEfectivo,
  serieFlujo,
  type FacturaGrafico,
  type MovimientoGrafico,
  type PagoGrafico,
} from "@/lib/graficos-tablero";
import { useFiltroGuardado } from "@/lib/preferencias";

const AGRUPACIONES = { dia: "por día", semana: "por semana", mes: "por mes" } as const;
const estiloTooltip = {
  background: "var(--card)",
  border: "1px solid var(--border)",
  borderRadius: 8,
  fontSize: 12,
};
const ejes = { fontSize: 11, fill: "var(--muted-foreground)" };

/** Montos abreviados para que el eje no ocupe el ancho del gráfico. */
function compacto(valor: number, moneda: Moneda) {
  const abs = Math.abs(valor);
  const simbolo = moneda === "USD" ? "$" : "₡";
  const texto = abs >= 1_000_000 ? `${(abs / 1_000_000).toFixed(1)}M` : abs >= 1_000 ? `${(abs / 1_000).toFixed(abs >= 10_000 ? 0 : 1)}k` : abs.toFixed(0);
  return `${valor < 0 ? "-" : ""}${simbolo}${texto}`;
}

export function GraficosTablero({ pagos, erogaciones, facturas, moneda, hoy }: {
  pagos: PagoGrafico[];
  erogaciones: MovimientoGrafico[];
  facturas: FacturaGrafico[];
  moneda: Moneda;
  hoy: string;
}) {
  const [periodo, setPeriodo] = useFiltroGuardado<PeriodoFecha>("tablero", "graficosPeriodo", "mes");
  const [desde, setDesde] = useFiltroGuardado("tablero", "graficosDesde", "");
  const [hasta, setHasta] = useFiltroGuardado("tablero", "graficosHasta", "");
  const [vista, setVista] = useFiltroGuardado<"cobranza" | "clientes">("tablero", "graficosVista", "cobranza");

  const rango = useMemo(() => {
    const base = rangoPeriodo(periodo, hoy, desde, hasta);
    return rangoEfectivo(base.desde, base.hasta, hoy, [
      ...pagos.map((p) => p.fecha),
      ...erogaciones.map((e) => e.fecha),
      ...facturas.map((f) => f.fechaEmision),
    ]);
  }, [periodo, desde, hasta, hoy, pagos, erogaciones, facturas]);

  const flujo = useMemo(
    () => serieFlujo(pagos, erogaciones, moneda, rango.desde, rango.hasta),
    [pagos, erogaciones, moneda, rango],
  );
  const cobranza = useMemo(
    () => facturadoVsCobrado(facturas, pagos, moneda, rango.desde, rango.hasta),
    [facturas, pagos, moneda, rango],
  );
  const clientes = useMemo(
    () => clientesConMasCobros(facturas, pagos, moneda, rango.desde, rango.hasta),
    [facturas, pagos, moneda, rango],
  );

  const totalIngresos = flujo.puntos.reduce((s, p) => s + p.ingresos, 0);
  const totalErogaciones = flujo.puntos.reduce((s, p) => s + p.erogaciones, 0);
  const neto = totalIngresos - totalErogaciones;
  const sinFlujo = totalIngresos === 0 && totalErogaciones === 0;
  const barrasCobranza = [
    { nombre: "Facturado", monto: cobranza.facturado, color: "var(--primary)" },
    { nombre: "Cobrado", monto: cobranza.cobrado, color: "var(--exito)" },
  ];
  const fmt = (v: number) => formatearMoneda(v, moneda);

  return (
    <section aria-labelledby="graficos-tablero-titulo" className="rounded-lg border border-border bg-card p-4">
      <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-0">
          <h2 id="graficos-tablero-titulo" className="text-sm font-medium">Movimiento del periodo ({moneda})</h2>
          <p className="text-xs text-muted-foreground" data-testid="graficos-rango">
            Del {formatearFecha(rango.desde)} al {formatearFecha(rango.hasta)}
          </p>
        </div>
        <FiltroFechas
          id="graficos-tablero"
          periodo={periodo}
          onPeriodoCambio={setPeriodo}
          desde={desde}
          hasta={hasta}
          onDesdeCambio={setDesde}
          onHastaCambio={setHasta}
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="min-w-0 rounded-md border border-border p-3">
          <p className="text-sm font-medium">Ingresos y erogaciones {AGRUPACIONES[flujo.agrupacion]}</p>
          <dl className="mt-2 mb-3 grid grid-cols-3 gap-2 text-xs">
            <div className="min-w-0">
              <dt className="text-muted-foreground">Ingresos</dt>
              <dd className="truncate font-medium text-exito" data-testid="graficos-ingresos">{fmt(totalIngresos)}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-muted-foreground">Erogaciones</dt>
              <dd className="truncate font-medium text-destructive" data-testid="graficos-erogaciones">{fmt(totalErogaciones)}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-muted-foreground">Flujo neto</dt>
              <dd className={`truncate font-medium ${neto < 0 ? "text-destructive" : "text-foreground"}`} data-testid="graficos-neto">{fmt(neto)}</dd>
            </div>
          </dl>
          {sinFlujo ? (
            <p className="flex h-64 items-center justify-center text-center text-sm text-muted-foreground">
              No hay ingresos ni erogaciones en {moneda} para este periodo.
            </p>
          ) : (
            <div className="relative h-64 w-full min-w-0" role="img" aria-label={`Ingresos ${fmt(totalIngresos)}, erogaciones ${fmt(totalErogaciones)} y flujo neto ${fmt(neto)} del periodo`}>
              <div className="absolute inset-0"><ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={flujo.puntos} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="etiqueta" tick={ejes} minTickGap={16} />
                  <YAxis tick={ejes} width={56} tickFormatter={(v: number) => compacto(v, moneda)} />
                  <Tooltip formatter={(v: number) => fmt(v)} contentStyle={estiloTooltip} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <ReferenceLine y={0} stroke="var(--border)" />
                  <Bar isAnimationActive={false} dataKey="ingresos" name="Ingresos" fill="var(--exito)" radius={[3, 3, 0, 0]} />
                  <Bar isAnimationActive={false} dataKey="erogaciones" name="Erogaciones" fill="var(--destructive)" radius={[3, 3, 0, 0]} />
                  <Line isAnimationActive={false} dataKey="neto" name="Flujo neto" type="linear" stroke="var(--primary)" strokeWidth={2} dot={flujo.puntos.length <= 31} />
                </ComposedChart>
              </ResponsiveContainer></div>
            </div>
          )}
        </div>

        <div className="min-w-0 rounded-md border border-border p-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-medium">
              {vista === "cobranza" ? "Facturado contra cobrado" : "Clientes con más cobros"}
            </p>
            <Tabs value={vista} onValueChange={(v) => setVista(v === "clientes" ? "clientes" : "cobranza")}>
              <TabsList>
                <TabsTrigger value="cobranza">Facturado vs. cobrado</TabsTrigger>
                <TabsTrigger value="clientes">Top 5 clientes</TabsTrigger>
              </TabsList>
            </Tabs>
          </div>

          {vista === "cobranza" ? (
            <>
              <p className="mt-2 mb-3 text-xs text-muted-foreground" data-testid="graficos-cobranza">
                {cobranza.facturado > 0
                  ? `Se cobró el ${formatearPorcentaje(cobranza.porcentaje)} de lo facturado en el periodo.`
                  : cobranza.cobrado > 0
                    ? "Hubo cobros, pero no se emitieron facturas en el periodo."
                    : "Sin facturas emitidas ni cobros en el periodo."}
              </p>
              <div className="relative h-64 w-full min-w-0" role="img" aria-label={`Facturado ${fmt(cobranza.facturado)} y cobrado ${fmt(cobranza.cobrado)}`}>
                <div className="absolute inset-0"><ResponsiveContainer width="100%" height="100%">
                  <BarChart data={barrasCobranza} margin={{ top: 20, right: 8, bottom: 0, left: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                    <XAxis dataKey="nombre" tick={ejes} />
                    <YAxis tick={ejes} width={56} tickFormatter={(v: number) => compacto(v, moneda)} />
                    <Tooltip formatter={(v: number) => fmt(v)} contentStyle={estiloTooltip} cursor={{ fill: "var(--muted)" }} />
                    <Bar isAnimationActive={false} dataKey="monto" name="Monto" radius={[4, 4, 0, 0]} maxBarSize={96}>
                      {barrasCobranza.map((b) => <Cell key={b.nombre} fill={b.color} />)}
                      <LabelList dataKey="monto" position="top" formatter={(v: number) => fmt(v)} style={{ fontSize: 11, fill: "var(--foreground)" }} />
                    </Bar>
                  </BarChart>
                </ResponsiveContainer></div>
              </div>
            </>
          ) : clientes.length === 0 ? (
            <p className="flex h-72 items-center justify-center text-center text-sm text-muted-foreground">
              No hay cobros de facturas en {moneda} para este periodo.
            </p>
          ) : (
            <ol className="mt-4 space-y-3" data-testid="graficos-clientes">
              {clientes.map((c) => (
                <li key={c.cliente} className="min-w-0">
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3 text-sm">
                    <span className="truncate" title={c.cliente}>{c.cliente}</span>
                    <span className="shrink-0 font-medium tabular-nums">
                      {fmt(c.monto)} <span className="text-xs font-normal text-muted-foreground">({formatearPorcentaje(c.porcentaje)})</span>
                    </span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(c.porcentaje, 1)}%` }} />
                  </div>
                </li>
              ))}
              <li className="pt-1 text-xs text-muted-foreground">Porcentaje sobre el total cobrado a facturas en el periodo.</li>
            </ol>
          )}
        </div>
      </div>
    </section>
  );
}

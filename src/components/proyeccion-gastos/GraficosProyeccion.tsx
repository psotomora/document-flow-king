import { ChevronDown, ChevronUp } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Button } from "@/components/ui/button";
import type { Moneda } from "@/data/tipos";
import { formatearMoneda, formatearPorcentaje } from "@/lib/formato";
import type { PuntoCobertura, PuntoProyeccion } from "@/lib/graficos-proyeccion";
import type { EscenarioFlujo } from "@/lib/proyeccion-gastos";

const estiloTooltip = { background: "var(--card)", border: "1px solid var(--border)", borderRadius: 8, fontSize: 12 };
const ejes = { fontSize: 11, fill: "var(--muted-foreground)" };

/** Montos abreviados para que el eje no ocupe el ancho del gráfico. */
function compacto(valor: number, moneda: Moneda) {
  const abs = Math.abs(valor);
  const simbolo = moneda === "USD" ? "$" : "₡";
  const texto = abs >= 1_000_000 ? `${(abs / 1_000_000).toFixed(1)}M` : abs >= 1_000 ? `${(abs / 1_000).toFixed(abs >= 10_000 ? 0 : 1)}k` : abs.toFixed(0);
  return `${valor < 0 ? "-" : ""}${simbolo}${texto}`;
}

/** Solo dibuja: los valores llegan ya calculados por la pantalla, iguales a los de sus tablas. */
export function GraficosProyeccion({ puntos, cobertura, escenario, moneda, periodo, contraida, onContraidaCambio }: {
  puntos: PuntoProyeccion[];
  cobertura: PuntoCobertura[];
  /** Solo bancos: sin barras de ingresos; la línea y la cobertura parten del saldo en bancos. */
  escenario: EscenarioFlujo;
  moneda: Moneda;
  /** Texto del rango de meses visible, el mismo del selector. */
  periodo: string;
  contraida: boolean;
  onContraidaCambio: (contraida: boolean) => void;
}) {
  const fmt = (v: number) => formatearMoneda(v, moneda);
  const sinDatos = puntos.every((p) => !p.ingresos && !p.gastos);
  const conCobertura = cobertura.filter((p) => p.cobertura !== null);
  const agotado = conCobertura.find((p) => (p.cobertura ?? 0) < 100);
  const cubiertos = agotado ? conCobertura.indexOf(agotado) : conCobertura.length;
  const hayNegativos = puntos.some((p) => (p.posicion ?? 0) < 0);
  const soloBancos = escenario === "bancos";
  const tituloFlujo = soloBancos ? "Gastos y saldo sin ingresos por mes" : "Ingresos, gastos y posición acumulada por mes";
  const mesCorto = (v: string) => v.replace(/ \d\d(\d\d)$/, " $1");

  return (
    <section aria-labelledby="titulo-graficos" className="rounded-lg border border-border bg-card p-4" data-testid="tarjeta-graficos">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 id="titulo-graficos" className="text-base font-semibold">Gráficos</h2>
          <Button variant="ghost" size="icon" className="size-8 shrink-0"
            aria-label={`${contraida ? "Expandir" : "Contraer"} Gráficos`}
            aria-expanded={!contraida} aria-controls="contenido-graficos"
            onClick={() => onContraidaCambio(!contraida)}>
            {contraida ? <ChevronDown className="size-4" /> : <ChevronUp className="size-4" />}
          </Button>
        </div>
        <p className="text-xs text-muted-foreground" data-testid="graficos-periodo">{periodo} · Montos en {moneda}</p>
      </div>

      <div id="contenido-graficos" hidden={contraida} className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="min-w-0 rounded-md border border-border p-3">
          <p className="mb-3 text-sm font-medium" data-testid="graficos-titulo-flujo">{tituloFlujo}</p>
          {contraida ? null : sinDatos ? (
            <p className="flex h-64 items-center justify-center text-center text-sm text-muted-foreground">
              No hay ingresos ni gastos proyectados en estos meses.
            </p>
          ) : (
            <div className="relative h-64 w-full min-w-0" role="img" data-testid="grafico-flujo" aria-label={`${tituloFlujo}, ${periodo}`}>
              <div className="absolute inset-0"><ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={puntos} margin={{ top: 8, right: 0, bottom: 0, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="etiqueta" tick={ejes} minTickGap={4} tickFormatter={mesCorto} />
                  <YAxis yAxisId="mes" tick={ejes} width={52} tickFormatter={(v: number) => compacto(v, moneda)} />
                  <YAxis yAxisId="saldo" orientation="right" tick={{ ...ejes, fill: "var(--primary)" }} width={52}
                    tickFormatter={(v: number) => compacto(v, moneda)} />
                  <Tooltip formatter={(v: number) => fmt(v)} contentStyle={estiloTooltip} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  {hayNegativos && <ReferenceLine yAxisId="saldo" y={0} stroke="var(--primary)" strokeDasharray="4 4" />}
                  {soloBancos ? null : (
                    <Bar yAxisId="mes" isAnimationActive={false} dataKey="ingresos" name="Ingresos" fill="var(--exito)" radius={[3, 3, 0, 0]} />
                  )}
                  <Bar yAxisId="mes" isAnimationActive={false} dataKey="gastos" name="Gastos" fill="var(--destructive)" radius={[3, 3, 0, 0]} />
                  <Line yAxisId="saldo" isAnimationActive={false} dataKey="posicion" name={soloBancos ? "Saldo sin ingresos" : "Posición acumulada"} type="linear" stroke="var(--primary)" strokeWidth={2} dot />
                </ComposedChart>
              </ResponsiveContainer></div>
            </div>
          )}
        </div>

        <div className="min-w-0 rounded-md border border-border p-3">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
            <p className="text-sm font-medium">Cobertura de gastos por mes</p>
            {conCobertura.length > 0 && (
              <p className="text-xs text-muted-foreground" data-testid="graficos-cobertura-resumen">
                {agotado
                  ? `Alcanza para ${cubiertos} de ${conCobertura.length} meses · se agota en ${mesCorto(agotado.etiqueta)}`
                  : `Alcanza para los ${conCobertura.length} meses`}
              </p>
            )}
          </div>
          {contraida ? null : conCobertura.length === 0 ? (
            <p className="flex h-64 items-center justify-center text-center text-sm text-muted-foreground">
              {soloBancos ? "No hay gastos proyectados en estos meses." : "No hay gastos con ingresos proyectados en estos meses."}
            </p>
          ) : (
            <div className="relative h-64 w-full min-w-0" role="img" data-testid="grafico-cobertura"
              aria-label={`Porcentaje de los gastos de cada mes que alcanza a pagar ${soloBancos ? "el saldo en bancos" : "el saldo en bancos más los ingresos proyectados"}, ${periodo}`}>
              <div className="absolute inset-0"><ResponsiveContainer width="100%" height="100%">
                <BarChart data={cobertura} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="etiqueta" tick={ejes} minTickGap={4} tickFormatter={mesCorto} />
                  <YAxis tick={ejes} width={56} tickFormatter={(v: number) => `${Math.round(v)} %`}
                    domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} />
                  <Tooltip formatter={(v: number) => formatearPorcentaje(v)} contentStyle={estiloTooltip} />
                  <Bar isAnimationActive={false} dataKey="cobertura" name="Cobertura" radius={[3, 3, 0, 0]}>
                    {cobertura.map((p) => (
                      <Cell key={p.periodo} fill={(p.cobertura ?? 0) >= 100 ? "var(--exito)" : "var(--destructive)"} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer></div>
            </div>
          )}
          <p className="mt-2 text-xs text-muted-foreground">
            {soloBancos
              ? "El saldo en bancos se aplica a los gastos mes a mes, sin contar ingresos, y el sobrante pasa al siguiente. Bajo 100 %, ese mes ya no alcanza."
              : "El saldo en bancos más los ingresos proyectados se aplican a los gastos mes a mes y el sobrante pasa al siguiente. Bajo 100 %, ese mes ya no alcanza."}
          </p>
        </div>
      </div>
    </section>
  );
}

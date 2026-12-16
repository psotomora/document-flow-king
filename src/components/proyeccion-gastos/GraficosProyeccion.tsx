import { ChevronDown, ChevronUp } from "lucide-react";
import {
  Bar,
  CartesianGrid,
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
import type { PuntoProyeccion, RubroConGasto } from "@/lib/graficos-proyeccion";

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
export function GraficosProyeccion({ puntos, rubros, moneda, periodo, contraida, onContraidaCambio }: {
  puntos: PuntoProyeccion[];
  rubros: RubroConGasto[];
  moneda: Moneda;
  /** Texto del rango de meses visible, el mismo del selector. */
  periodo: string;
  contraida: boolean;
  onContraidaCambio: (contraida: boolean) => void;
}) {
  const fmt = (v: number) => formatearMoneda(v, moneda);
  const sinDatos = puntos.every((p) => !p.ingresos && !p.gastos);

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

      <div id="contenido-graficos" hidden={contraida} className="mt-4 grid gap-4 lg:grid-cols-[3fr_2fr]">
        <div className="min-w-0 rounded-md border border-border p-3">
          <p className="mb-3 text-sm font-medium">Ingresos, gastos y posición acumulada por mes</p>
          {contraida ? null : sinDatos ? (
            <p className="flex h-64 items-center justify-center text-center text-sm text-muted-foreground">
              No hay ingresos ni gastos proyectados en estos meses.
            </p>
          ) : (
            <div className="relative h-64 w-full min-w-0" role="img" aria-label={`Ingresos, gastos y posición acumulada por mes, ${periodo}`}>
              <div className="absolute inset-0"><ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={puntos} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="etiqueta" tick={ejes} minTickGap={4} tickFormatter={(v: string) => v.replace(/ \d\d(\d\d)$/, " $1")} />
                  <YAxis tick={ejes} width={56} tickFormatter={(v: number) => compacto(v, moneda)} />
                  <Tooltip formatter={(v: number) => fmt(v)} contentStyle={estiloTooltip} />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  <ReferenceLine y={0} stroke="var(--border)" />
                  <Bar isAnimationActive={false} dataKey="ingresos" name="Ingresos" fill="var(--exito)" radius={[3, 3, 0, 0]} />
                  <Bar isAnimationActive={false} dataKey="gastos" name="Gastos" fill="var(--destructive)" radius={[3, 3, 0, 0]} />
                  <Line isAnimationActive={false} dataKey="posicion" name="Posición acumulada" type="linear" stroke="var(--primary)" strokeWidth={2} dot />
                </ComposedChart>
              </ResponsiveContainer></div>
            </div>
          )}
        </div>

        <div className="min-w-0 rounded-md border border-border p-3">
          <p className="text-sm font-medium">Rubros con mayor gasto</p>
          {rubros.length === 0 ? (
            <p className="flex h-64 items-center justify-center text-center text-sm text-muted-foreground">
              No hay gastos presupuestados en estos meses.
            </p>
          ) : (
            <ol className="mt-4 space-y-3" data-testid="graficos-rubros">
              {rubros.map((r) => (
                <li key={r.id} className="min-w-0">
                  <div className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-3 text-sm">
                    <span className="truncate" title={r.nombre}>{r.nombre}</span>
                    <span className="shrink-0 font-medium tabular-nums">
                      {fmt(r.monto)} <span className="text-xs font-normal text-muted-foreground">({formatearPorcentaje(r.porcentaje)})</span>
                    </span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(r.porcentaje, 1)}%` }} />
                  </div>
                </li>
              ))}
              <li className="pt-1 text-xs text-muted-foreground">Porcentaje sobre el gasto total de los meses visibles.</li>
            </ol>
          )}
        </div>
      </div>
    </section>
  );
}

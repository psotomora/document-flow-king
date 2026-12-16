import type { Moneda } from "../data/tipos";
import { convertirMoneda, etiquetaMes, type RubroGasto } from "./proyeccion-gastos";

export interface PuntoProyeccion {
  periodo: string;
  etiqueta: string;
  /** null: mes ya transcurrido, sin proyección. */
  ingresos: number | null;
  gastos: number;
  posicion: number | null;
}
export interface RubroConGasto { id: string; nombre: string; monto: number; porcentaje: number }

/** Un punto por mes visible, con los mismos valores que muestran las tablas de la pantalla. */
export function puntosProyeccion(
  meses: readonly string[],
  ingresos: readonly (number | null)[],
  gastos: readonly number[],
  posicion: readonly (number | null)[],
): PuntoProyeccion[] {
  return meses.map((periodo, i) => ({
    periodo,
    etiqueta: etiquetaMes(periodo),
    ingresos: ingresos[i] ?? null,
    gastos: gastos[i] ?? 0,
    posicion: posicion[i] ?? null,
  }));
}

/** Rubros con mayor gasto en los meses visibles; el porcentaje es sobre el gasto total de esos meses. */
export function rubrosConMasGasto(
  rubros: readonly RubroGasto[],
  meses: readonly string[],
  moneda: Moneda,
  tipoCambio: number,
  cantidad = 5,
): RubroConGasto[] {
  const totales = rubros.map((r) => ({
    id: r.id,
    nombre: r.nombre,
    monto: meses.reduce((s, m) => s + convertirMoneda(r.montos[m] ?? 0, r.moneda, moneda, tipoCambio), 0),
  }));
  const total = totales.reduce((s, r) => s + r.monto, 0);
  return totales
    .filter((r) => r.monto > 0.009)
    .sort((a, b) => b.monto - a.monto || a.nombre.localeCompare(b.nombre, "es"))
    .slice(0, cantidad)
    .map((r) => ({ ...r, porcentaje: total > 0 ? (r.monto / total) * 100 : 0 }));
}

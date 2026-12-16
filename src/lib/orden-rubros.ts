import type { RubroGasto } from "./proyeccion-gastos";

export interface OrdenRubros { modo: "manual" | "alfabetico"; ids: string[] }

/** Los rubros nuevos conservan el orden de carga, después de los ya ordenados. */
export function ordenarRubros(rubros: readonly RubroGasto[], orden: OrdenRubros): RubroGasto[] {
  const posiciones = new Map(orden.ids.map((id, i) => [id, i]));
  return [...rubros].sort((a, b) => orden.modo === "alfabetico"
    ? a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base", numeric: true }) || a.orden - b.orden
    : (posiciones.get(a.id) ?? Infinity) - (posiciones.get(b.id) ?? Infinity) || a.orden - b.orden);
}

/** Inserta el origen en la posición del destino sin perder rubros de compañías ocultas. */
export function moverRubro(ids: readonly string[], origen: string, destino: string): string[] {
  const desde = ids.indexOf(origen);
  const hasta = ids.indexOf(destino);
  if (desde < 0 || hasta < 0 || desde === hasta) return [...ids];
  const resultado = ids.filter((id) => id !== origen);
  resultado.splice(hasta, 0, origen);
  return resultado;
}
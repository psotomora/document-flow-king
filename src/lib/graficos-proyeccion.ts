import { etiquetaMes } from "./proyeccion-gastos";

export interface PuntoProyeccion {
  periodo: string;
  etiqueta: string;
  /** null: mes ya transcurrido, sin proyección. */
  ingresos: number | null;
  gastos: number;
  posicion: number | null;
}
export interface PuntoCobertura {
  periodo: string;
  etiqueta: string;
  /** Porcentaje de los gastos del mes que alcanza a pagar el disponible acumulado; null si el mes ya transcurrió o no tiene gastos. */
  cobertura: number | null;
}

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

/** Cobertura en cascada: el disponible (saldo más los ingresos del escenario) paga los gastos mes a mes
 *  y el sobrante pasa al siguiente. 100 % mientras alcanza, la parte cubierta en el mes en que se agota
 *  y 0 % después. Se deriva de la posición al cierre, así coincide con la tabla. */
export function coberturaEnCascada(puntos: readonly PuntoProyeccion[]): PuntoCobertura[] {
  return puntos.map((p) => ({
    periodo: p.periodo,
    etiqueta: p.etiqueta,
    cobertura:
      p.posicion === null || !(p.gastos > 0.009)
        ? null
        : Math.round(Math.min(1, Math.max(0, (p.posicion + p.gastos) / p.gastos)) * 1000) / 10,
  }));
}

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
  /** Ingresos del mes como porcentaje de sus gastos; null si el mes ya transcurrió o no tiene gastos. */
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

/** Cobertura mensual: qué porcentaje de los gastos del mes cubren sus ingresos proyectados. */
export function coberturaDeGastos(puntos: readonly PuntoProyeccion[]): PuntoCobertura[] {
  return puntos.map((p) => ({
    periodo: p.periodo,
    etiqueta: p.etiqueta,
    cobertura: p.ingresos === null || !(p.gastos > 0.009) ? null : (p.ingresos / p.gastos) * 100,
  }));
}

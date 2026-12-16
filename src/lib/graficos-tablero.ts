import { addDays, addMonths, differenceInCalendarDays, format, parseISO, startOfWeek } from "date-fns";
import type { Moneda } from "@/data/tipos";

/** Movimiento mínimo que necesitan los gráficos del tablero. */
export interface MovimientoGrafico { fecha: string; moneda: Moneda; monto: number }
export interface PagoGrafico extends MovimientoGrafico { facturaId: string }
export interface FacturaGrafico { id: string; cliente: string; fechaEmision: string; moneda: Moneda; monto: number }

export type Agrupacion = "dia" | "semana" | "mes";
export interface PuntoFlujo { clave: string; etiqueta: string; ingresos: number; erogaciones: number; neto: number }
export interface ClienteCobrado { cliente: string; monto: number; porcentaje: number }

const MESES = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const dia = (fecha: string) => fecha.slice(0, 10);
const enRango = (fecha: string, desde: string, hasta: string) => dia(fecha) >= desde && dia(fecha) <= hasta;

/**
 * Completa un rango abierto: sin inicio usa el primer movimiento y sin fin usa hoy,
 * para que «Rango de fechas» sin límites muestre todo lo registrado.
 */
export function rangoEfectivo(desde: string, hasta: string, hoy: string, fechas: string[]) {
  const fin = dia(hasta || hoy);
  const previas = fechas.map(dia).filter((f) => f && f <= fin).sort();
  const inicio = dia(desde || previas[0] || fin);
  return inicio <= fin ? { desde: inicio, hasta: fin } : { desde: fin, hasta: inicio };
}

/** Días hasta un mes, semanas hasta cuatro meses y meses en rangos mayores. */
export function agrupacionDeRango(desde: string, hasta: string): Agrupacion {
  const dias = differenceInCalendarDays(parseISO(hasta), parseISO(desde)) + 1;
  return dias <= 31 ? "dia" : dias <= 124 ? "semana" : "mes";
}

function claveDe(fecha: string, agrupacion: Agrupacion, desde: string) {
  const d = dia(fecha);
  if (agrupacion === "dia") return d;
  if (agrupacion === "mes") return d.slice(0, 7);
  const lunes = format(startOfWeek(parseISO(d), { weekStartsOn: 1 }), "yyyy-MM-dd");
  return lunes < desde ? desde : lunes;
}

function etiquetaDe(clave: string, agrupacion: Agrupacion) {
  if (agrupacion === "mes") return `${MESES[Number(clave.slice(5, 7)) - 1] ?? ""} ${clave.slice(2, 4)}`;
  return `${clave.slice(8, 10)}/${clave.slice(5, 7)}`;
}

/** Ingresos, erogaciones y flujo neto por tramo del rango; incluye tramos sin movimientos. */
export function serieFlujo(
  ingresos: MovimientoGrafico[],
  erogaciones: MovimientoGrafico[],
  moneda: Moneda,
  desde: string,
  hasta: string,
): { agrupacion: Agrupacion; puntos: PuntoFlujo[] } {
  const agrupacion = agrupacionDeRango(desde, hasta);
  const mapa = new Map<string, PuntoFlujo>();
  const fin = parseISO(hasta);
  for (let cursor = parseISO(desde); cursor <= fin; ) {
    const clave = claveDe(format(cursor, "yyyy-MM-dd"), agrupacion, desde);
    if (!mapa.has(clave)) mapa.set(clave, { clave, etiqueta: etiquetaDe(clave, agrupacion), ingresos: 0, erogaciones: 0, neto: 0 });
    cursor = agrupacion === "mes"
      ? addMonths(parseISO(`${format(cursor, "yyyy-MM")}-01`), 1)
      : addDays(cursor, 1);
  }
  const sumar = (lista: MovimientoGrafico[], campo: "ingresos" | "erogaciones") => {
    for (const m of lista) {
      if (m.moneda !== moneda || !enRango(m.fecha, desde, hasta)) continue;
      const punto = mapa.get(claveDe(m.fecha, agrupacion, desde));
      if (punto) punto[campo] += m.monto;
    }
  };
  sumar(ingresos, "ingresos");
  sumar(erogaciones, "erogaciones");
  const puntos = [...mapa.values()];
  for (const p of puntos) p.neto = p.ingresos - p.erogaciones;
  return { agrupacion, puntos };
}

/** Facturado por fecha de emisión contra lo cobrado a facturas en el mismo rango. */
export function facturadoVsCobrado(
  facturas: FacturaGrafico[],
  pagos: PagoGrafico[],
  moneda: Moneda,
  desde: string,
  hasta: string,
) {
  const facturado = facturas
    .filter((f) => f.moneda === moneda && enRango(f.fechaEmision, desde, hasta))
    .reduce((s, f) => s + f.monto, 0);
  const cobrado = pagos
    .filter((p) => p.facturaId && p.moneda === moneda && enRango(p.fecha, desde, hasta))
    .reduce((s, p) => s + p.monto, 0);
  return { facturado, cobrado, porcentaje: facturado > 0 ? (cobrado / facturado) * 100 : 0 };
}

/** Clientes con más cobros del rango; el porcentaje es sobre todo lo cobrado a facturas. */
export function clientesConMasCobros(
  facturas: FacturaGrafico[],
  pagos: PagoGrafico[],
  moneda: Moneda,
  desde: string,
  hasta: string,
  cantidad = 5,
): ClienteCobrado[] {
  const clientes = new Map(facturas.map((f) => [f.id, f.cliente]));
  const totales = new Map<string, number>();
  let total = 0;
  for (const p of pagos) {
    if (!p.facturaId || p.moneda !== moneda || !enRango(p.fecha, desde, hasta)) continue;
    const cliente = clientes.get(p.facturaId) ?? "Otros clientes";
    totales.set(cliente, (totales.get(cliente) ?? 0) + p.monto);
    total += p.monto;
  }
  return [...totales.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "es"))
    .slice(0, cantidad)
    .map(([cliente, monto]) => ({ cliente, monto, porcentaje: total > 0 ? (monto / total) * 100 : 0 }));
}

import type { Contrato, Moneda, Pedido } from "@/data/tipos";
import type { FacturaCalculada } from "@/lib/calculos";
import { MESES_POR_PERIODICIDAD, sumarMeses, type ContratoDelMes } from "@/lib/contratos";

/** Rubro de gasto con sus montos mensuales, indexados por periodo YYYY-MM. */
export interface RubroGasto {
  id: string;
  companiaId: string;
  nombre: string;
  /** Moneda en la que se registran los montos del rubro. */
  moneda: Moneda;
  orden: number;
  montos: Record<string, number>;
}

/** Meses que cubre la proyección, contando el mes en curso. */
export const MESES_HORIZONTE = 12;
export const MAX_NOMBRE_RUBRO = 150;
export const MAX_MONTO_GASTO = 9_999_999_999.99;

const NOMBRES_MES = ["Ene", "Feb", "Mar", "Abr", "May", "Jun", "Jul", "Ago", "Sep", "Oct", "Nov", "Dic"];

export function esPeriodo(valor: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(valor);
}

/** Lista de periodos YYYY-MM consecutivos a partir del indicado. */
export function mesesDesde(inicio: string, cantidad: number): string[] {
  const [a, m] = inicio.split("-").map(Number);
  const meses: string[] = [];
  for (let i = 0; i < cantidad; i++) {
    const fecha = new Date(Date.UTC(a ?? 1970, (m ?? 1) - 1 + i, 1));
    meses.push(`${fecha.getUTCFullYear()}-${String(fecha.getUTCMonth() + 1).padStart(2, "0")}`);
  }
  return meses;
}

/** Periodo que queda al sumar (o restar) meses al indicado. */
export function desplazarPeriodo(periodo: string, cantidad: number): string {
  const [a, m] = periodo.split("-").map(Number);
  const fecha = new Date(Date.UTC(a ?? 1970, (m ?? 1) - 1 + cantidad, 1));
  return `${fecha.getUTCFullYear()}-${String(fecha.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** Meses que la ventana puede retroceder o avanzar respecto al mes en curso. */
export const MAX_MESES_ATRAS = 36;
export const MAX_MESES_ADELANTE = 48;

/**
 * Primer mes de la ventana visible. La URL tiene prioridad sobre la preferencia por usuario.
 * Sin un inicio elegido ni recordado es el mes en curso, de modo que
 * la proyección rueda sola al cambiar de mes; un inicio elegido se acota al rango permitido.
 */
export function inicioDeVentana(mesActual: string, desde: string | undefined, recordado = ""): string {
  const elegido = desde ?? recordado;
  if (!elegido || !esPeriodo(elegido)) return mesActual;
  const minimo = desplazarPeriodo(mesActual, -MAX_MESES_ATRAS);
  const maximo = desplazarPeriodo(mesActual, MAX_MESES_ADELANTE);
  return elegido < minimo ? minimo : elegido > maximo ? maximo : elegido;
}

/**
 * Meses que la proyección debe calcular para mostrar la ventana: siempre parte del mes en
 * curso (el saldo en bancos es el de hoy) y llega al final de la ventana o del horizonte.
 */
export function mesesDeCalculo(mesActual: string, ventana: readonly string[]): string[] {
  const fin = ventana[ventana.length - 1] ?? mesActual;
  const meses = mesesDesde(mesActual, MESES_HORIZONTE);
  let ultimo = meses[meses.length - 1] ?? mesActual;
  // Tope defensivo: la ventana ya viene acotada por inicioDeVentana.
  for (let i = 0; i < 240 && ultimo < fin; i++) {
    ultimo = desplazarPeriodo(ultimo, 1);
    meses.push(ultimo);
  }
  return meses;
}

/**
 * Meses nuevos al rodar: un mes posterior al último presupuestado de un rubro repite ese
 * último monto, como estimado, hasta que se ajuste o se suba otra plantilla. Los meses
 * anteriores o intermedios sin monto quedan en cero.
 */
export function completarMesesNuevos(
  rubros: readonly RubroGasto[],
  meses: readonly string[],
): { rubros: RubroGasto[]; estimados: Set<string> } {
  const estimados = new Set<string>();
  const completos = rubros.map((r) => {
    const ultimo = Object.keys(r.montos).filter(esPeriodo).sort().pop();
    const monto = ultimo ? (r.montos[ultimo] ?? 0) : 0;
    if (!ultimo || !(monto > 0)) return r;
    const montos = { ...r.montos };
    for (const mes of meses) {
      if (mes <= ultimo) continue;
      montos[mes] = monto;
      estimados.add(claveEstimado(r.id, mes));
    }
    return { ...r, montos };
  });
  return { rubros: completos, estimados };
}

export function claveEstimado(rubroId: string, periodo: string): string {
  return `${rubroId}|${periodo}`;
}

export function etiquetaMes(periodo: string): string {
  const [a, m] = periodo.split("-");
  return `${NOMBRES_MES[Number(m) - 1] ?? m} ${a ?? ""}`.trim();
}

export function redondear(valor: number): number {
  return Math.round((valor + Number.EPSILON) * 100) / 100;
}

/** Sin tipo de cambio válido no se inventa un equivalente: el monto en otra moneda vale 0. */
export function convertirMoneda(monto: number, de: Moneda, a: Moneda, tipoCambio: number): number {
  if (de === a) return monto;
  if (!Number.isFinite(tipoCambio) || tipoCambio <= 0) return 0;
  return de === "USD" ? monto * tipoCambio : monto / tipoCambio;
}

/** Total de gastos por mes, convertido a la moneda de presentación. */
export function gastosPorMes(
  rubros: readonly RubroGasto[],
  meses: readonly string[],
  moneda: Moneda,
  tipoCambio: number,
): number[] {
  return meses.map((mes) =>
    rubros.reduce((s, r) => s + convertirMoneda(r.montos[mes] ?? 0, r.moneda, moneda, tipoCambio), 0),
  );
}

/**
 * Periodos que recibe un ajuste: solo el mes editado, o ese mes y los siguientes
 * hasta el final del horizonte visible. Nunca toca meses anteriores.
 */
export function periodosDeAjuste(
  periodo: string,
  alcance: "mes" | "siguientes",
  meses: readonly string[],
): string[] {
  if (alcance === "mes") return [periodo];
  const posteriores = meses.filter((m) => m >= periodo);
  return posteriores.length ? posteriores : [periodo];
}

export function validarMontoGasto(monto: number): string | null {
  if (!Number.isFinite(monto)) return "Indique un monto válido.";
  if (monto < 0) return "El monto no puede ser negativo.";
  if (monto > MAX_MONTO_GASTO) return "El monto excede el máximo permitido.";
  return null;
}

export function validarNombreRubro(nombre: string): string | null {
  const limpio = nombre.trim();
  if (!limpio) return "Indique el nombre del rubro.";
  if (limpio.length > MAX_NOMBRE_RUBRO) return `El nombre no puede exceder ${MAX_NOMBRE_RUBRO} caracteres.`;
  return null;
}

export interface IngresosProyectados {
  facturas: number[];
  pedidos: number[];
  contratos: number[];
  total: number[];
}

/**
 * Ingresos esperados por mes con lo que el sistema ya conoce:
 * - Facturas con saldo, en el mes de su vencimiento (las vencidas, en el mes en curso).
 * - Pedidos pendientes, en el mes de su fecha más plazo (los atrasados, en el mes en curso).
 * - Contratos: el mes en curso usa los pendientes de facturar ya depurados (sin doble conteo
 *   con pedidos o facturas); los meses siguientes repiten cada contrato activo según su periodicidad.
 * Lo que cae después del horizonte no se incluye.
 */
export function ingresosProyectados(datos: {
  facturas: readonly FacturaCalculada[];
  pedidos: readonly Pedido[];
  contratos: readonly Contrato[];
  /** Contratos del mes en curso aún sin documento ni marca de pagado. */
  contratosMesPendientes: readonly Pick<ContratoDelMes, "moneda" | "monto">[];
  meses: readonly string[];
  moneda: Moneda;
  tipoCambio: number;
}): IngresosProyectados {
  const { meses, moneda, tipoCambio } = datos;
  const primero = meses[0] ?? "";
  const ultimo = meses[meses.length - 1] ?? "";
  const indice = new Map(meses.map((m, i) => [m, i]));
  const vacio = () => meses.map(() => 0);
  const facturas = vacio();
  const pedidos = vacio();
  const contratos = vacio();
  const sumar = (destino: number[], periodo: string, monto: number, de: Moneda) => {
    const mes = periodo < primero ? primero : periodo;
    const i = indice.get(mes);
    if (i === undefined) return;
    destino[i] = (destino[i] ?? 0) + convertirMoneda(monto, de, moneda, tipoCambio);
  };

  for (const f of datos.facturas) {
    if (f.saldoPendiente <= 0.009) continue;
    sumar(facturas, f.fechaVencimiento.slice(0, 7), f.saldoPendiente, f.moneda);
  }
  for (const p of datos.pedidos) {
    if (p.estado !== "Pendiente") continue;
    const fecha = new Date(`${p.fechaCreacion.slice(0, 10)}T00:00:00Z`);
    if (Number.isNaN(fecha.getTime())) continue;
    fecha.setUTCDate(fecha.getUTCDate() + (p.plazoDias || 0));
    sumar(pedidos, fecha.toISOString().slice(0, 7), p.monto, p.moneda);
  }
  for (const c of datos.contratosMesPendientes) sumar(contratos, primero, c.monto, c.moneda);
  for (const c of datos.contratos) {
    if (c.estado !== "Activo") continue;
    const paso = MESES_POR_PERIODICIDAD[c.periodicidad] ?? 1;
    let fecha = c.proximaFacturacion.slice(0, 10);
    // Tope defensivo: un contrato mensual atrasado varios años no bloquea el cálculo.
    for (let vueltas = 0; vueltas < 600 && fecha.slice(0, 7) <= ultimo; vueltas++) {
      const periodo = fecha.slice(0, 7);
      if (periodo > primero) sumar(contratos, periodo, c.monto, c.moneda);
      fecha = sumarMeses(fecha, paso);
    }
  }
  const total = meses.map((_, i) => (facturas[i] ?? 0) + (pedidos[i] ?? 0) + (contratos[i] ?? 0));
  return { facturas, pedidos, contratos, total };
}

export interface FilaFlujo {
  periodo: string;
  gastos: number;
  ingresos: number;
  /** Ingresos menos gastos del mes. */
  neto: number;
  /** Capa 1: saldo de bancos menos gastos acumulados, sin contar ingresos. */
  saldoSoloBancos: number;
  /** Capa 2: saldo de bancos más ingresos menos gastos, acumulado. */
  posicion: number;
}

export interface FlujoProyectado {
  filas: FilaFlujo[];
  /** Meses completos que el saldo de bancos cubre los gastos; null si cubre todo el horizonte. */
  mesesCobertura: number | null;
  /** Primer mes en que la posición con ingresos queda negativa. */
  primerMesNegativo: string | null;
}

/** Primero gastos contra bancos; luego la misma proyección sumando los ingresos esperados. */
export function proyectarFlujo(
  saldoBancos: number,
  meses: readonly string[],
  gastos: readonly number[],
  ingresos: readonly number[],
): FlujoProyectado {
  let soloBancos = saldoBancos;
  let posicion = saldoBancos;
  const filas = meses.map((periodo, i) => {
    const g = gastos[i] ?? 0;
    const ing = ingresos[i] ?? 0;
    soloBancos -= g;
    posicion += ing - g;
    return { periodo, gastos: g, ingresos: ing, neto: ing - g, saldoSoloBancos: soloBancos, posicion };
  });
  const sinFondos = filas.findIndex((f) => f.saldoSoloBancos < -0.009);
  return {
    filas,
    mesesCobertura: sinFondos === -1 ? null : sinFondos,
    primerMesNegativo: filas.find((f) => f.posicion < -0.009)?.periodo ?? null,
  };
}

/** Escenario de la proyección: solo el saldo en bancos, o sumando los ingresos proyectados. */
export type EscenarioFlujo = "bancos" | "ingresos";

export function leerEscenario(valor: unknown): EscenarioFlujo {
  return valor === "bancos" ? "bancos" : "ingresos";
}

/** Saldo al cierre del mes según el escenario activo. */
export function saldoSegunEscenario(fila: FilaFlujo, escenario: EscenarioFlujo): number {
  return escenario === "bancos" ? fila.saldoSoloBancos : fila.posicion;
}

/** Primer mes en que el saldo del escenario queda en negativo. */
export function primerMesNegativoDe(flujo: FlujoProyectado, escenario: EscenarioFlujo): string | null {
  return flujo.filas.find((f) => saldoSegunEscenario(f, escenario) < -0.009)?.periodo ?? null;
}

/** Meses completos que el escenario cubre antes de quedar en negativo; null si cubre todo el horizonte. */
export function mesesCubiertosDe(flujo: FlujoProyectado, escenario: EscenarioFlujo): number | null {
  const i = flujo.filas.findIndex((f) => saldoSegunEscenario(f, escenario) < -0.009);
  return i === -1 ? null : i;
}

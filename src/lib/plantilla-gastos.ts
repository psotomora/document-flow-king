import { esPeriodo, redondear, validarNombreRubro, MAX_MONTO_GASTO } from "@/lib/proyeccion-gastos";

export interface RubroPlantilla {
  nombre: string;
  montos: Record<string, number>;
}

export interface PlantillaGastos {
  meses: string[];
  rubros: RubroPlantilla[];
  avisos: string[];
}

const MESES_TEXTO: Record<string, number> = {
  ene: 1, feb: 2, mar: 3, abr: 4, may: 5, jun: 6, jul: 7, ago: 8, sep: 9, set: 9, oct: 10, nov: 11, dic: 12,
  jan: 1, apr: 4, aug: 8, dec: 12,
};

const periodo = (anio: number, mes: number) => `${anio}-${String(mes).padStart(2, "0")}`;

/**
 * Interpreta el encabezado de una columna como un mes. Solo importan año y mes:
 * la plantilla de origen trae días distintos (1, 4, 5, 6, 7) en cada columna.
 */
export function periodoDeEncabezado(celda: unknown): string | null {
  if (celda instanceof Date && !Number.isNaN(celda.getTime()))
    return periodo(celda.getUTCFullYear(), celda.getUTCMonth() + 1);
  if (typeof celda === "number" && Number.isFinite(celda)) {
    // Número de serie de Excel (días desde 1899-12-30); se acota a fechas razonables.
    if (celda < 30000 || celda > 80000) return null;
    const fecha = new Date(Date.UTC(1899, 11, 30) + Math.floor(celda) * 86400000);
    return periodo(fecha.getUTCFullYear(), fecha.getUTCMonth() + 1);
  }
  if (typeof celda !== "string") return null;
  const texto = celda.trim().toLowerCase();
  if (esPeriodo(texto)) return texto;
  let m = /^(\d{4})-(\d{1,2})-\d{1,2}/.exec(texto);
  if (m) return Number(m[2]) >= 1 && Number(m[2]) <= 12 ? periodo(Number(m[1]), Number(m[2])) : null;
  m = /^(\d{1,2})[/-](\d{4})$/.exec(texto);
  if (m) return Number(m[1]) >= 1 && Number(m[1]) <= 12 ? periodo(Number(m[2]), Number(m[1])) : null;
  m = /^([a-zñ]{3})[a-zñ]*\.?[\s/-]+(\d{2}|\d{4})$/.exec(texto);
  if (m) {
    const mes = MESES_TEXTO[m[1] ?? ""];
    const anio = Number(m[2]);
    return mes ? periodo(anio < 100 ? 2000 + anio : anio, mes) : null;
  }
  return null;
}

/**
 * Lee la hoja de gastos: primera columna con el rubro y una columna por mes.
 * Se omiten filas sin nombre (totales), filas de título sin montos y celdas no numéricas.
 */
export function leerPlantillaGastos(filas: readonly (readonly unknown[])[]): PlantillaGastos {
  const avisos: string[] = [];
  let filaEncabezado = -1;
  let columnas: { indice: number; periodo: string }[] = [];
  for (let i = 0; i < Math.min(filas.length, 20); i++) {
    const encontradas = (filas[i] ?? [])
      .map((celda, indice) => ({ indice, periodo: indice === 0 ? null : periodoDeEncabezado(celda) }))
      .filter((c): c is { indice: number; periodo: string } => c.periodo !== null);
    if (encontradas.length) {
      filaEncabezado = i;
      columnas = encontradas;
      break;
    }
  }
  if (filaEncabezado === -1)
    return { meses: [], rubros: [], avisos: ["No se encontró una fila de encabezado con los meses. La primera columna debe ser el concepto y las siguientes, un mes cada una."] };

  const vistos = new Set<string>();
  columnas = columnas.filter((c) => {
    if (vistos.has(c.periodo)) {
      avisos.push(`El mes ${c.periodo} aparece más de una vez; se usa la primera columna.`);
      return false;
    }
    vistos.add(c.periodo);
    return true;
  });

  const porNombre = new Map<string, RubroPlantilla>();
  let sinMontos = 0;
  for (let i = filaEncabezado + 1; i < filas.length; i++) {
    const fila = filas[i] ?? [];
    const nombre = typeof fila[0] === "string" ? fila[0].trim().replace(/\s+/g, " ") : "";
    if (!nombre) continue;
    const errorNombre = validarNombreRubro(nombre);
    if (errorNombre) {
      avisos.push(`Fila ${i + 1}: ${errorNombre}`);
      continue;
    }
    const montos: Record<string, number> = {};
    for (const c of columnas) {
      const celda = fila[c.indice];
      if (celda === null || celda === undefined || celda === "") continue;
      const valor = typeof celda === "number" ? celda : Number(String(celda).replace(/,/g, ""));
      if (!Number.isFinite(valor) || valor < 0 || valor > MAX_MONTO_GASTO) {
        avisos.push(`Fila ${i + 1} (${nombre}), ${c.periodo}: se omitió un monto no válido.`);
        continue;
      }
      montos[c.periodo] = redondear(valor);
    }
    if (!Object.keys(montos).length) {
      sinMontos++;
      continue;
    }
    // Una celda vacía en un rubro con montos es un mes sin gasto: se guarda en cero para que
    // el mes no se confunda con uno aún no presupuestado (que repetiría el último monto).
    for (const c of columnas) {
      const celda = fila[c.indice];
      if (celda === null || celda === undefined || celda === "") montos[c.periodo] = 0;
    }
    const clave = nombre.toUpperCase();
    if (porNombre.has(clave)) avisos.push(`El rubro «${nombre}» está repetido; se usa la última fila.`);
    porNombre.set(clave, { nombre, montos });
  }
  if (sinMontos) avisos.push(`Se omitieron ${sinMontos} fila(s) de título sin montos.`);
  return { meses: columnas.map((c) => c.periodo).sort(), rubros: [...porNombre.values()], avisos };
}

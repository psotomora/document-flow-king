import { test } from "node:test";
import { strict as assert } from "node:assert";
import type { Contrato, Pedido } from "../data/tipos";
import type { FacturaCalculada } from "./calculos";
import {
  convertirMoneda,
  gastosPorMes,
  ingresosProyectados,
  mesesDesde,
  periodosDeAjuste,
  proyectarFlujo,
  validarMontoGasto,
  type RubroGasto,
} from "./proyeccion-gastos";
import { leerPlantillaGastos, periodoDeEncabezado } from "./plantilla-gastos";

const meses = mesesDesde("2026-12", 12);

test("el horizonte cubre doce meses desde el mes en curso y cruza de año", () => {
  assert.equal(meses.length, 12);
  assert.equal(meses[0], "2026-12");
  assert.equal(meses[1], "2027-01");
  assert.equal(meses[11], "2027-11");
});

test("un ajuste aplica solo al mes o a ese mes y los siguientes, nunca a los anteriores", () => {
  assert.deepEqual(periodosDeAjuste("2027-03", "mes", meses), ["2027-03"]);
  const siguientes = periodosDeAjuste("2027-03", "siguientes", meses);
  assert.equal(siguientes[0], "2027-03");
  assert.equal(siguientes[siguientes.length - 1], "2027-11");
  assert.equal(siguientes.length, 9);
  assert.ok(!siguientes.includes("2027-02"));
});

test("los montos negativos o no numéricos se rechazan y el cero se acepta", () => {
  assert.equal(validarMontoGasto(0), null);
  assert.equal(validarMontoGasto(1309.92), null);
  assert.notEqual(validarMontoGasto(-1), null);
  assert.notEqual(validarMontoGasto(Number.NaN), null);
});

test("los gastos se suman por mes en la moneda elegida con el tipo de cambio", () => {
  const rubros: RubroGasto[] = [
    { id: "1", companiaId: "tx", nombre: "AZURE", moneda: "USD", orden: 1, montos: { "2026-12": 1850, "2027-01": 1850 } },
    { id: "2", companiaId: "tx", nombre: "ALQUILER", moneda: "CRC", orden: 2, montos: { "2026-12": 50000 } },
  ];
  assert.deepEqual(gastosPorMes(rubros, ["2026-12", "2027-01"], "USD", 500), [1950, 1850]);
  assert.deepEqual(gastosPorMes(rubros, ["2026-12", "2027-01"], "CRC", 500), [975000, 925000]);
  assert.equal(convertirMoneda(100, "USD", "CRC", 0), 0);
});

test("primero gastos contra bancos y luego la posición con ingresos", () => {
  const flujo = proyectarFlujo(1000, ["2026-12", "2027-01", "2027-02"], [400, 400, 400], [0, 900, 0]);
  assert.deepEqual(flujo.filas.map((f) => f.saldoSoloBancos), [600, 200, -200]);
  assert.deepEqual(flujo.filas.map((f) => f.neto), [-400, 500, -400]);
  assert.deepEqual(flujo.filas.map((f) => f.posicion), [600, 1100, 700]);
  assert.equal(flujo.mesesCobertura, 2);
  assert.equal(flujo.primerMesNegativo, null);
  assert.equal(proyectarFlujo(5000, ["2026-12"], [400], [0]).mesesCobertura, null);
  assert.equal(proyectarFlujo(100, ["2026-12", "2027-01"], [400, 0], [0, 0]).primerMesNegativo, "2026-12");
});

const factura = (vence: string, saldo: number, moneda: "USD" | "CRC" = "USD") =>
  ({ fechaVencimiento: vence, saldoPendiente: saldo, moneda }) as FacturaCalculada;
const contrato = (proxima: string, periodicidad: Contrato["periodicidad"], monto: number, estado: Contrato["estado"] = "Activo") =>
  ({ proximaFacturacion: proxima, periodicidad, monto, moneda: "USD", estado }) as Contrato;

test("los ingresos salen del sistema: facturas por vencimiento, pedidos y contratos por periodicidad", () => {
  const r = ingresosProyectados({
    facturas: [factura("2026-10-15", 100), factura("2027-01-20", 250), factura("2027-01-05", 0), factura("2028-06-01", 999), factura("2027-02-01", 5000, "CRC")],
    pedidos: [
      { fechaCreacion: "2026-12-20", plazoDias: 30, monto: 300, moneda: "USD", estado: "Pendiente" } as Pedido,
      { fechaCreacion: "2026-12-20", plazoDias: 30, monto: 700, moneda: "USD", estado: "Facturado" } as Pedido,
    ],
    contratos: [contrato("2026-12-10", "Mensual", 50), contrato("2027-02-01", "Trimestral", 90), contrato("2027-01-01", "Mensual", 1000, "Cancelado")],
    contratosMesPendientes: [{ moneda: "USD", monto: 50 }],
    meses,
    moneda: "USD",
    tipoCambio: 500,
  });
  // Vencida → mes en curso; pagada y fuera de horizonte no cuentan; CRC se convierte.
  assert.equal(r.facturas[0], 100);
  assert.equal(r.facturas[1], 250);
  assert.equal(r.facturas[2], 10);
  assert.equal(r.facturas.reduce((s, v) => s + v, 0), 360);
  assert.equal(r.pedidos[1], 300);
  assert.equal(r.pedidos.reduce((s, v) => s + v, 0), 300);
  // Mes en curso: solo el pendiente depurado (sin duplicar el contrato mensual).
  assert.equal(r.contratos[0], 50);
  assert.equal(r.contratos[1], 50);
  assert.equal(r.contratos[2], 140); // mensual + trimestral de febrero
  assert.equal(r.contratos[5], 140); // trimestral repite en mayo
  assert.equal(r.total[1], 600);
});

test("la plantilla de Excel se lee por año y mes, omite totales y títulos", () => {
  // 46327 = 2026-11-01; 46449 = 2027-03-03 (la hoja real trae días distintos por columna).
  assert.equal(periodoDeEncabezado(46327), "2026-11");
  assert.equal(periodoDeEncabezado(46449), "2027-03");
  assert.equal(periodoDeEncabezado("2027-01"), "2027-01");
  assert.equal(periodoDeEncabezado("ene-27"), "2027-01");
  assert.equal(periodoDeEncabezado("Concepto"), null);
  const p = leerPlantillaGastos([
    ["Concepto", 46327, 46357, "2027-01"],
    ["ALQUILER DE OFICINAS", 44.09, 44.09, 44.09],
    ["SERVICIOS PROFESIONALES", null, null, null],
    ["REGALIAS", 0, 221.894, null],
    [null, 23022.92, 35370.17, 23526.67],
    ["MALO", -5, "abc", 10],
  ]);
  assert.deepEqual(p.meses, ["2026-11", "2026-12", "2027-01"]);
  assert.deepEqual(p.rubros.map((r) => r.nombre), ["ALQUILER DE OFICINAS", "REGALIAS", "MALO"]);
  assert.deepEqual(p.rubros[1]?.montos, { "2026-11": 0, "2026-12": 221.89 });
  assert.deepEqual(p.rubros[2]?.montos, { "2027-01": 10 });
  assert.ok(p.avisos.some((a) => a.includes("título")));
  assert.equal(leerPlantillaGastos([["a", "b"]]).rubros.length, 0);
});

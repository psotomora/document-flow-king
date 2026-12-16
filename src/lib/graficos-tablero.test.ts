import { test } from "node:test";
import { strict as assert } from "node:assert";
import { agrupacionDeRango, clientesConMasCobros, facturadoVsCobrado, rangoEfectivo, serieFlujo } from "./graficos-tablero";

const pagos = [
  { facturaId: "f1", fecha: "2026-12-01", moneda: "USD" as const, monto: 100 },
  { facturaId: "f2", fecha: "2026-12-03T10:00:00", moneda: "USD" as const, monto: 300 },
  { facturaId: "", fecha: "2026-12-03", moneda: "USD" as const, monto: 50 },
  { facturaId: "f1", fecha: "2026-12-03", moneda: "CRC" as const, monto: 9999 },
  { facturaId: "f1", fecha: "2026-11-30", moneda: "USD" as const, monto: 777 },
];
const erogaciones = [{ fecha: "2026-12-03", moneda: "USD" as const, monto: 120 }];
const facturas = [
  { id: "f1", cliente: "Alfa", fechaEmision: "2026-12-02", moneda: "USD" as const, monto: 1000 },
  { id: "f2", cliente: "Beta", fechaEmision: "2026-11-15", moneda: "USD" as const, monto: 500 },
];

test("agrupa por día con ambos extremos incluidos y deja en cero los días sin movimientos", () => {
  const { agrupacion, puntos } = serieFlujo(pagos, erogaciones, "USD", "2026-12-01", "2026-12-03");
  assert.equal(agrupacion, "dia");
  assert.deepEqual(puntos.map((p) => [p.etiqueta, p.ingresos, p.erogaciones, p.neto]), [
    ["01/12", 100, 0, 100], ["02/12", 0, 0, 0], ["03/12", 350, 120, 230],
  ]);
});
test("usa semanas hasta cuatro meses y meses en rangos mayores sin perder montos", () => {
  assert.equal(agrupacionDeRango("2026-11-17", "2026-12-16"), "dia");
  assert.equal(agrupacionDeRango("2026-10-01", "2026-12-16"), "semana");
  assert.equal(agrupacionDeRango("2026-01-01", "2026-12-16"), "mes");
  const anual = serieFlujo(pagos, erogaciones, "USD", "2026-01-01", "2026-12-16");
  assert.equal(anual.puntos.length, 12);
  assert.equal(anual.puntos.at(-1)?.etiqueta, "dic 26");
  assert.equal(anual.puntos.reduce((s, p) => s + p.ingresos, 0), 1227);
  const semanal = serieFlujo(pagos, erogaciones, "USD", "2026-10-01", "2026-12-16");
  assert.equal(semanal.puntos[0]?.clave, "2026-10-01");
  assert.equal(semanal.puntos.reduce((s, p) => s + p.ingresos, 0), 1227);
});
test("compara lo facturado con lo cobrado a facturas, sin depósitos ni otra moneda", () => {
  assert.deepEqual(facturadoVsCobrado(facturas, pagos, "USD", "2026-12-01", "2026-12-03"), { facturado: 1000, cobrado: 400, porcentaje: 40 });
});
test("ordena los clientes por cobro y calcula su concentración", () => {
  assert.deepEqual(clientesConMasCobros(facturas, pagos, "USD", "2026-12-01", "2026-12-03"), [
    { cliente: "Beta", monto: 300, porcentaje: 75 }, { cliente: "Alfa", monto: 100, porcentaje: 25 },
  ]);
  assert.equal(clientesConMasCobros(facturas, pagos, "USD", "2026-12-01", "2026-12-03", 1).length, 1);
});
test("completa un rango abierto con el primer movimiento y hoy", () => {
  assert.deepEqual(rangoEfectivo("", "", "2026-12-16", ["2026-11-30", "2027-01-01"]), { desde: "2026-11-30", hasta: "2026-12-16" });
  assert.deepEqual(rangoEfectivo("2026-12-10", "2026-12-01", "2026-12-16", []), { desde: "2026-12-01", hasta: "2026-12-10" });
});

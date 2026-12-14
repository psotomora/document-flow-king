import { test } from "node:test";
import { strict as assert } from "node:assert";
import type { Banco, Transferencia } from "../data/tipos";
import { movimientosTransferencias } from "./movimientos-transferencias";
import { filtrarTiposMovimiento, hallazgosMovimiento } from "./movimientos-hallazgos";
import { fechaEnPeriodo } from "./filtros-fecha";

const bancos: Banco[] = [
  { id: "b1", nombre: "Origen", companiaId: "c1", saldoInicialUSD: 0, saldoInicialCRC: 0, activo: true },
  { id: "b2", nombre: "Destino", companiaId: "c2", saldoInicialUSD: 0, saldoInicialCRC: 0, activo: true },
];
const transferencia: Transferencia = { id: "t1", fecha: "2026-12-14", referencia: "TR-1", companiaOrigenId: "c1", companiaDestinoId: "c2", cuentaOrigenId: "b1", cuentaDestinoId: "b2", moneda: "USD", monto: 100 };

test("transferencia histórica produce débito y crédito sin cambiar moneda ni monto", () => {
  const filas = movimientosTransferencias([transferencia], bancos, "todas");
  assert.deepEqual(filas.map((f) => [f.tipo, f.bancoId, f.moneda, f.monto]), [["Débito", "b1", "USD", -100], ["Crédito", "b2", "USD", 100]]);
  assert.equal(new Set(filas.map((f) => f.id)).size, 2);
  assert.equal(filas.reduce((s, f) => s + f.monto, 0), 0);
});
test("USD a CRC acredita el importe convertido y mantiene el débito USD", () => {
  const filas = movimientosTransferencias([{ ...transferencia, monedaDestino: "CRC", tipoCambioReferencia: 515.25 }], bancos, "todas");
  assert.deepEqual(filas.map((f) => [f.moneda, f.monto]), [["USD", -100], ["CRC", 51525]]);
});
test("CRC a USD acredita el importe dividido redondeado a centavos", () => {
  const filas = movimientosTransferencias([{ ...transferencia, moneda: "CRC", monto: 1000, monedaDestino: "USD", tipoCambioReferencia: 515.25 }], bancos, "todas");
  assert.deepEqual(filas.map((f) => [f.moneda, f.monto]), [["CRC", -1000], ["USD", 1.94]]);
});
test("misma cuenta con distinta moneda conserva ambos movimientos", () => {
  const filas = movimientosTransferencias([{ ...transferencia, cuentaDestinoId: "b1", companiaDestinoId: "c1", monedaDestino: "CRC", tipoCambioReferencia: 500 }], bancos, "c1");
  assert.equal(filas.length, 2);
  assert.deepEqual(filas.map((f) => f.monto), [-100, 50000]);
});
test("compañía filtra cada lado independientemente en transferencias entre compañías", () => {
  assert.deepEqual(movimientosTransferencias([transferencia], bancos, "c1").map((f) => f.tipo), ["Débito"]);
  assert.deepEqual(movimientosTransferencias([transferencia], bancos, "c2").map((f) => f.tipo), ["Crédito"]);
  assert.equal(movimientosTransferencias([transferencia], bancos, "c3").length, 0);
  assert.equal(movimientosTransferencias([transferencia], [bancos[0]!], "todas").length, 1);
});
test("banco, moneda, tipo y fechas permiten filtrar los lados sin duplicarlos", () => {
  const filas = movimientosTransferencias([{ ...transferencia, monedaDestino: "CRC", tipoCambioReferencia: 500 }], bancos, "todas");
  assert.equal(filas.filter((f) => f.bancoId === "b2").length, 1);
  assert.equal(filas.filter((f) => f.moneda === "CRC")[0]?.monto, 50000);
  assert.equal(filtrarTiposMovimiento(filas, ["Débito"])[0]?.monto, -100);
  assert.equal(filtrarTiposMovimiento(filas, []).length, 0);
  assert.equal(filas.filter((f) => fechaEnPeriodo(f.fecha, "rango", "2026-12-14", "2026-12-14", "2026-12-14")).length, 2);
  assert.equal(filas.filter((f) => fechaEnPeriodo(f.fecha, "rango", "2026-12-14", "2026-12-15", "2026-12-16")).length, 0);
});
test("referencia y comentarios se conservan en ambos lados", () => {
  const filas = movimientosTransferencias([{ ...transferencia, comentarios: "Reserva" }], bancos, "todas");
  assert.deepEqual(filas.map((f) => f.referencia), ["TR-1", "TR-1"]);
  assert.deepEqual(filas.map((f) => f.detalle), ["Transferencia a Destino · Reserva", "Transferencia desde Origen · Reserva"]);
});
test("transferencias no sugieren facturas o pagos aunque coincidan monto e identificador", () => {
  const filas = movimientosTransferencias([transferencia], bancos, "todas");
  const pago = { id: "t1", facturaId: "", bancoId: "b2", fecha: "2026-12-14", moneda: "USD" as const, monto: 100, referencia: "TR-1", metodo: "Depósito" };
  assert.deepEqual(hallazgosMovimiento(filas[1]!, [], [pago], []), []);
  assert.equal(hallazgosMovimiento({ ...filas[1]!, transferenciaId: "" }, [], [pago], []).length, 1);
});
import { test } from "node:test";
import { strict as assert } from "node:assert";
import type { Factura, Pago } from "../data/tipos";
import type { ContratoDelMes } from "./contratos";
import {
  calcularFacturas,
  calcularSaldoProyectado,
  contratosPendientesEnUsd,
  indicadoresPorMoneda,
  equivalenteEnColones,
} from "./calculos";

test("total proyectado en CRC multiplica el total USD por el tipo de cambio de referencia", () => {
  assert.equal(equivalenteEnColones(100, 515.25), 51525);
  assert.equal(equivalenteEnColones(100, 520), 52000);
  assert.equal(equivalenteEnColones(-100, 515.25), -51525);
  assert.equal(equivalenteEnColones(0, 515.25), 0);
});

test("sin tipo de cambio válido el equivalente CRC no está disponible", () => {
  for (const tipoCambio of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
    assert.equal(equivalenteEnColones(100, tipoCambio), null);
  }
});

const contrato: ContratoDelMes = {
  contratoId: "c1",
  companiaId: "ax",
  numero: "CON-001",
  cliente: "Cliente",
  periodicidad: "Mensual",
  fecha: "2026-11-15",
  moneda: "USD",
  monto: 1000,
  fechaCreacion: "2026-01-10",
  yaDocumentado: false,
};

const factura: Factura = {
  id: "f1", companiaId: "ax", numero: "FAC-001", cliente: "Cliente",
  fechaEmision: "2026-10-21", plazoDias: 30, moneda: "USD", monto: 10000,
  saldoErp: 10000, cobrada: true,
};

test("el consolidado suma los mismos 19000 USD aunque 10000 estén marcados como cobrados", () => {
  const facturas = calcularFacturas([
    factura,
    { ...factura, id: "f2", numero: "FAC-002", monto: 9000, saldoErp: 9000, cobrada: false },
  ], [], "2026-10-21");
  const proyectado = calcularSaldoProyectado([], [], facturas, [], 500);
  assert.equal(indicadoresPorMoneda(facturas, "USD").saldoPorCobrar, 19000);
  assert.equal(proyectado.porCobrarUSD, 19000);
  assert.equal(proyectado.saldoProyectadoTotalUSD, 19000);
});

test("un saldo cero o negativo no aporta al proyectado, independientemente de Cobrada", () => {
  const pago: Pago = {
    id: "p1", facturaId: "f2", fecha: "2026-10-21", bancoId: "b1",
    monto: 11000, moneda: "USD", metodo: "Transferencia",
  };
  const facturas = calcularFacturas([
    { ...factura, saldoErp: 0 },
    { ...factura, id: "f2", cobrada: false },
  ], [pago], "2026-10-21");
  assert.equal(facturas[1]?.saldoPendiente, -1000);
  assert.equal(calcularSaldoProyectado([], [], facturas, [], 500).porCobrarUSD, 0);
});

test("el consolidado conserva el saldo ERP menos pagos locales y convierte colones una sola vez", () => {
  const pago: Pago = {
    id: "p1", facturaId: "f1", fecha: "2026-10-21", bancoId: "b1",
    monto: 2000, moneda: "USD", metodo: "Transferencia",
  };
  const facturas = calcularFacturas([
    { ...factura, monto: 20000 },
    { ...factura, id: "f2", moneda: "CRC", monto: 600000, saldoErp: 500000 },
  ], [pago], "2026-10-21");
  const proyectado = calcularSaldoProyectado([], [], facturas, [], 500);
  assert.equal(proyectado.porCobrarUSD, 8000);
  assert.equal(proyectado.porCobrarCRC, 500000);
  assert.equal(proyectado.consolidadoUSD, 9000);
});
test("la primera tarjeta del Tablero y el Consolidado suman los contratos pendientes del mes una sola vez", () => {
  const contratos: ContratoDelMes[] = [
    contrato,
    { ...contrato, contratoId: "c2", moneda: "CRC", monto: 500000 },
    { ...contrato, contratoId: "c3", yaDocumentado: true },
    { ...contrato, contratoId: "c4", fecha: "2026-11-20" },
  ];
  const pagados = new Set(["c4|2026-11-20"]);
  const pendientes = contratosPendientesEnUsd(contratos, pagados, 500);
  assert.equal(pendientes.cantidad, 2);
  assert.equal(pendientes.usd, 2000);
  const facturas = calcularFacturas([factura], [], "2026-11-10");
  const proyectado = calcularSaldoProyectado([], [], facturas, [], 500, pendientes.usd);
  assert.equal(proyectado.saldoProyectadoTotalUSD, 12000);
});

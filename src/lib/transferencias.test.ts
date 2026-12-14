import { test } from "node:test";
import { strict as assert } from "node:assert";
import type { Banco, Transferencia } from "../data/tipos";
import { calcularSaldosPorBanco } from "./calculos";
import {
  calcularMontoDestino,
  validarConversionTransferencia,
} from "./transferencias";

const base: Transferencia = {
  id: "t1",
  fecha: "2026-12-14",
  referencia: "TRF-001",
  companiaOrigenId: "1",
  cuentaOrigenId: "bac",
  companiaDestinoId: "1",
  cuentaDestinoId: "bac",
  moneda: "USD",
  monedaDestino: "CRC",
  monto: 100,
  tipoCambioReferencia: 515.25,
};

test("permite la misma cuenta únicamente cuando cambia la moneda", () => {
  assert.equal(validarConversionTransferencia(base), null);
  assert.ok(validarConversionTransferencia({ ...base, monedaDestino: "USD" }));
});

test("exige un tipo de cambio positivo para cualquier conversión", () => {
  assert.ok(validarConversionTransferencia({ ...base, tipoCambioReferencia: null }));
  assert.ok(validarConversionTransferencia({ ...base, tipoCambioReferencia: 0 }));
  assert.equal(validarConversionTransferencia({ ...base, tipoCambioReferencia: 515.25 }), null);
});

test("USD a CRC multiplica y CRC a USD divide por el tipo de cambio", () => {
  assert.equal(calcularMontoDestino(base), 51525);
  assert.equal(calcularMontoDestino({
    ...base,
    moneda: "CRC",
    monedaDestino: "USD",
    monto: 51525,
  }), 100);
});

test("las transferencias entre monedas conservan el comportamiento en cuentas distintas", () => {
  const transferencia = { ...base, cuentaDestinoId: "otra" };
  assert.equal(validarConversionTransferencia(transferencia), null);
  assert.equal(calcularMontoDestino(transferencia), 51525);
});

test("una conversión dentro de la misma cuenta rebaja USD y abona CRC", () => {
  const banco: Banco = {
    id: "bac",
    nombre: "BAC",
    companiaId: "1",
    saldoInicialUSD: 1000,
    saldoInicialCRC: 0,
    activo: true,
  };
  const usd = calcularSaldosPorBanco([banco], [], [], "USD", [base])[0];
  const crc = calcularSaldosPorBanco([banco], [], [], "CRC", [base])[0];
  assert.equal(usd?.transferencias, -100);
  assert.equal(usd?.saldoNeto, 900);
  assert.equal(crc?.transferencias, 51525);
  assert.equal(crc?.saldoNeto, 51525);
});

test("las transferencias históricas sin moneda destino conservan el mismo monto", () => {
  const historica: Transferencia = { ...base, cuentaDestinoId: "otra" };
  delete historica.monedaDestino;
  delete historica.tipoCambioReferencia;
  assert.equal(calcularMontoDestino(historica), 100);
  assert.equal(validarConversionTransferencia(historica), null);
});

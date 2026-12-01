import { test } from "node:test";
import { strict as assert } from "node:assert";
import type { Banco, Erogacion, Pago } from "../data/tipos";
import { saldosBancosVisibles, tarjetasSaldoBanco } from "./saldos-bancos-visibles";

const banco = (id: string, nombre: string, usd: number, crc: number): Banco => ({
  id,
  nombre,
  companiaId: "ax",
  saldoInicialUSD: usd,
  saldoInicialCRC: crc,
  activo: true,
});

const pago = (id: string, bancoId: string, monto: number, moneda: "USD" | "CRC"): Pago => ({
  id,
  facturaId: "f1",
  fecha: "2026-11-10",
  bancoId,
  monto,
  moneda,
  metodo: "Transferencia",
});

const erogacion = (id: string, bancoId: string, monto: number, moneda: "USD" | "CRC"): Erogacion => ({
  id,
  companiaId: "ax",
  bancoId,
  numeroTransferencia: "T-1",
  proveedor: "Proveedor",
  fecha: "2026-11-12",
  moneda,
  monto,
});

test("omite las cuentas sin movimientos y con saldo 0", () => {
  const bancos = [banco("b1", "BAC USD", 0, 0), banco("b2", "BAC con saldo", 500, 0)];
  const saldos = saldosBancosVisibles(bancos, [], []);
  assert.equal(saldos.length, 1);
  assert.equal(saldos[0]?.bancoId, "b2");
  assert.equal(saldos[0]?.moneda, "USD");
  assert.equal(saldos[0]?.saldoNeto, 500);
});

test("omite la moneda cuyo saldo neto queda en 0 aunque hubo movimientos", () => {
  const bancos = [banco("b1", "BAC", 100, 0)];
  const saldos = saldosBancosVisibles(bancos, [], [erogacion("e1", "b1", 100, "USD")]);
  assert.equal(saldos.length, 0);
});

test("muestra ambas monedas cuando las dos tienen saldo", () => {
  const bancos = [banco("b1", "BAC", 100, 50000)];
  const saldos = saldosBancosVisibles(bancos, [pago("p1", "b1", 250, "CRC")], []);
  assert.deepEqual(
    saldos.map((s) => [s.moneda, s.saldoNeto]),
    [
      ["USD", 100],
      ["CRC", 50250],
    ],
  );
});

test("agrupa las monedas de una misma cuenta en una sola tarjeta", () => {
  const bancos = [banco("b1", "BAC", 100, 200), banco("b2", "Scotiabank", 0, 0)];
  const tarjetas = tarjetasSaldoBanco(saldosBancosVisibles(bancos, [], []));
  assert.equal(tarjetas.length, 1);
  assert.equal(tarjetas[0]?.bancoId, "b1");
  assert.deepEqual(
    tarjetas[0]?.monedas.map((m) => m.moneda),
    ["USD", "CRC"],
  );
});

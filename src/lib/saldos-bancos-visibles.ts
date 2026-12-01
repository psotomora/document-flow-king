import type { Banco, Erogacion, Moneda, Pago, Transferencia } from "@/data/tipos";
import { calcularSaldosPorBanco } from "@/lib/calculos";

const MONEDAS: Moneda[] = ["USD", "CRC"];

/** Saldo de una cuenta bancaria en una moneda, listo para mostrarse. */
export interface SaldoBancoVisible {
  bancoId: string;
  nombre: string;
  moneda: Moneda;
  saldoNeto: number;
  pagosRecibidos: number;
  erogaciones: number;
  transferencias: number;
}

/**
 * Saldos por banco que conviene mostrar: se omiten las cuentas cuyo saldo neto
 * es 0, para que la pantalla no se llene de tarjetas sin información.
 */
export function saldosBancosVisibles(
  bancos: Banco[],
  pagos: Pago[],
  erogaciones: Erogacion[],
  transferencias: Transferencia[] = [],
): SaldoBancoVisible[] {
  const porMoneda = new Map<Moneda, ReturnType<typeof calcularSaldosPorBanco>>(
    MONEDAS.map((m) => [m, calcularSaldosPorBanco(bancos, pagos, erogaciones, m, transferencias)]),
  );

  const visibles: SaldoBancoVisible[] = [];
  for (const banco of bancos) {
    for (const moneda of MONEDAS) {
      const saldo = porMoneda.get(moneda)?.find((s) => s.bancoId === banco.id);
      if (!saldo || saldo.saldoNeto === 0) continue;
      visibles.push({
        bancoId: banco.id,
        nombre: banco.nombre,
        moneda,
        saldoNeto: saldo.saldoNeto,
        pagosRecibidos: saldo.pagosRecibidos,
        erogaciones: saldo.erogaciones,
        transferencias: saldo.transferencias,
      });
    }
  }
  return visibles;
}

/** Una tarjeta por cuenta bancaria, con las monedas que sí tienen saldo. */
export interface TarjetaSaldoBanco {
  bancoId: string;
  nombre: string;
  monedas: SaldoBancoVisible[];
}

/** Agrupa los saldos visibles por cuenta, conservando el orden de los bancos. */
export function tarjetasSaldoBanco(saldos: SaldoBancoVisible[]): TarjetaSaldoBanco[] {
  const tarjetas: TarjetaSaldoBanco[] = [];
  for (const saldo of saldos) {
    const previa = tarjetas.find((t) => t.bancoId === saldo.bancoId);
    if (previa) previa.monedas.push(saldo);
    else tarjetas.push({ bancoId: saldo.bancoId, nombre: saldo.nombre, monedas: [saldo] });
  }
  return tarjetas;
}

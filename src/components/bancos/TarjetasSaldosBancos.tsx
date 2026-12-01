import { useMemo } from "react";
import { filtrarPorCompania, useApp } from "@/contexto/AppContexto";
import type { Moneda } from "@/data/tipos";
import { calcularSaldosPorBanco } from "@/lib/calculos";
import { formatearMoneda } from "@/lib/formato";

const MONEDAS: Moneda[] = ["USD", "CRC"];

/** Saldo disponible por cuenta bancaria activa, con el mismo cálculo de la pantalla Bancos. */
export function TarjetasSaldosBancos() {
  const { bancos, pagos, erogaciones, transferencias, companiaActiva } = useApp();
  const visibles = filtrarPorCompania(bancos, companiaActiva).filter((b) => b.activo);

  const saldos = useMemo(
    () => ({
      USD: calcularSaldosPorBanco(visibles, pagos, erogaciones, "USD", transferencias),
      CRC: calcularSaldosPorBanco(visibles, pagos, erogaciones, "CRC", transferencias),
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [bancos, pagos, erogaciones, transferencias, companiaActiva],
  );

  if (visibles.length === 0) return null;

  return (
    <section aria-label="Saldos por banco" className="space-y-2">
      <h2 className="text-sm font-semibold text-foreground">Saldos por banco</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {visibles.map((b) => (
          <div key={b.id} className="min-w-0 rounded-lg border border-border bg-card p-4">
            <p className="truncate text-xs font-medium tracking-wide text-muted-foreground uppercase" title={b.nombre}>
              {b.nombre}
            </p>
            <div className="mt-2 space-y-2">
              {MONEDAS.map((m) => {
                const s = saldos[m].find((x) => x.bancoId === b.id);
                if (!s) return null;
                const sinMovimiento =
                  s.saldoInicial === 0 && s.pagosRecibidos === 0 && s.erogaciones === 0 && s.transferencias === 0;
                if (sinMovimiento) return null;
                return (
                  <div key={m}>
                    <p className="font-mono text-lg font-semibold tabular-nums">{formatearMoneda(s.saldoNeto, m)}</p>
                    <p className="text-xs text-muted-foreground">
                      Créditos {formatearMoneda(s.pagosRecibidos, m)} · Débitos {formatearMoneda(s.erogaciones, m)}
                      {s.transferencias !== 0 ? ` · Transf. ${formatearMoneda(s.transferencias, m)}` : ""}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

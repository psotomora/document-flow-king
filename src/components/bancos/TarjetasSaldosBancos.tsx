import { useMemo } from "react";
import { filtrarPorCompania, useApp } from "@/contexto/AppContexto";
import { saldosBancosVisibles, tarjetasSaldoBanco } from "@/lib/saldos-bancos-visibles";
import { formatearMoneda } from "@/lib/formato";

/** Saldo disponible por cuenta bancaria activa; se omiten las cuentas con saldo 0. */
export function TarjetasSaldosBancos() {
  const { bancos, pagos, erogaciones, transferencias, companiaActiva } = useApp();

  const tarjetas = useMemo(() => {
    const visibles = filtrarPorCompania(bancos, companiaActiva).filter((b) => b.activo);
    return tarjetasSaldoBanco(saldosBancosVisibles(visibles, pagos, erogaciones, transferencias));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bancos, pagos, erogaciones, transferencias, companiaActiva]);

  if (tarjetas.length === 0) return null;

  return (
    <section aria-label="Saldos por banco" className="space-y-1.5">
      <h2 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Saldos por banco</h2>
      <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {tarjetas.map((t) => (
          <div key={t.bancoId} className="min-w-0 rounded-md border border-border bg-card px-2.5 py-1.5">
            <p className="truncate text-[11px] font-medium uppercase tracking-wide text-muted-foreground" title={t.nombre}>
              {t.nombre}
            </p>
            <div className="mt-0.5 space-y-0.5">
              {t.monedas.map((s) => {
                const detalle = [
                  `Créd. ${formatearMoneda(s.pagosRecibidos, s.moneda)}`,
                  `Déb. ${formatearMoneda(s.erogaciones, s.moneda)}`,
                  s.transferencias !== 0 ? `Transf. ${formatearMoneda(s.transferencias, s.moneda)}` : "",
                ]
                  .filter(Boolean)
                  .join(" · ");
                return (
                  <div key={s.moneda} className="min-w-0">
                    <p className="font-mono text-sm font-semibold tabular-nums">
                      {formatearMoneda(s.saldoNeto, s.moneda)}
                    </p>
                    <p className="truncate text-[11px] text-muted-foreground" title={detalle}>
                      {detalle}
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

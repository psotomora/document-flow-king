import type { Banco, Transferencia } from "../data/tipos";
import type { MovimientoParaHallazgos } from "./movimientos-hallazgos";
import { calcularMontoDestino, monedaDestinoTransferencia } from "./transferencias";

/** Cada lado pertenece a su propia compañía; el filtro se aplica después de desdoblar. */
export function movimientosTransferencias(
  transferencias: readonly Transferencia[],
  bancos: readonly Banco[],
  companiaActiva: string,
): (MovimientoParaHallazgos & { id: string; detalle: string })[] {
  const nombre = (id: string) => bancos.find((b) => b.id === id)?.nombre ?? "Cuenta bancaria";
  return transferencias.flatMap((t) => {
    const comun = { registroId: t.id, fecha: t.fecha, referencia: t.referencia, transferenciaId: t.id };
    const comentario = t.comentarios ? ` · ${t.comentarios}` : "";
    return [
      { ...comun, id: `t-${t.id}-origen`, companiaId: t.companiaOrigenId, bancoId: t.cuentaOrigenId,
        moneda: t.moneda, tipo: "Débito" as const, monto: -t.monto,
        detalle: `Transferencia a ${nombre(t.cuentaDestinoId)}${comentario}` },
      { ...comun, id: `t-${t.id}-destino`, companiaId: t.companiaDestinoId, bancoId: t.cuentaDestinoId,
        moneda: monedaDestinoTransferencia(t), tipo: "Crédito" as const, monto: calcularMontoDestino(t),
        detalle: `Transferencia desde ${nombre(t.cuentaOrigenId)}${comentario}` },
    ].filter((f) => (companiaActiva === "todas" || f.companiaId === companiaActiva) &&
      bancos.some((b) => b.id === f.bancoId && b.companiaId === f.companiaId));
  });
}
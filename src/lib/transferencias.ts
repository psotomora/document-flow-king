import type { Moneda, Transferencia } from "@/data/tipos";

type ConversionTransferencia = Pick<
  Transferencia,
  "moneda" | "monedaDestino" | "monto" | "tipoCambioReferencia"
>;

export function monedaDestinoTransferencia(
  transferencia: Pick<Transferencia, "moneda" | "monedaDestino">,
): Moneda {
  return transferencia.monedaDestino ?? transferencia.moneda;
}

export function requiereTipoCambio(
  transferencia: Pick<Transferencia, "moneda" | "monedaDestino">,
): boolean {
  return monedaDestinoTransferencia(transferencia) !== transferencia.moneda;
}

/** Convierte el débito de origen al abono de destino, redondeado a centavos. */
export function calcularMontoDestino(transferencia: ConversionTransferencia): number {
  if (!requiereTipoCambio(transferencia)) return transferencia.monto;
  const tipoCambio = transferencia.tipoCambioReferencia;
  if (tipoCambio === null || tipoCambio === undefined || !Number.isFinite(tipoCambio) || tipoCambio <= 0) {
    return 0;
  }
  const convertido = transferencia.moneda === "USD"
    ? transferencia.monto * tipoCambio
    : transferencia.monto / tipoCambio;
  return Math.round((convertido + Number.EPSILON) * 100) / 100;
}

export function validarConversionTransferencia(
  transferencia: Pick<
    Transferencia,
    "cuentaOrigenId" | "cuentaDestinoId" | "moneda" | "monedaDestino" | "tipoCambioReferencia"
  >,
): string | null {
  const conversion = requiereTipoCambio(transferencia);
  if (transferencia.cuentaOrigenId === transferencia.cuentaDestinoId && !conversion) {
    return "La cuenta de destino debe ser distinta a la de origen, salvo que la transferencia convierta a otra moneda.";
  }
  if (conversion) {
    const tipoCambio = transferencia.tipoCambioReferencia;
    if (tipoCambio === null || tipoCambio === undefined || !Number.isFinite(tipoCambio) || tipoCambio <= 0) {
      return "Indique un tipo de cambio de referencia mayor que cero para convertir entre monedas.";
    }
  }
  return null;
}

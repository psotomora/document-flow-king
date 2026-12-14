/** Capacidad de flujo.Pago.Referencia (NVARCHAR): unidades UTF-16, igual que SQL y .NET. */
export const MAX_REFERENCIA_PAGO = 80;

export function validarReferenciaPago(referencia?: string | null): string | null {
  return (referencia?.length ?? 0) > MAX_REFERENCIA_PAGO
    ? `La referencia no puede exceder ${MAX_REFERENCIA_PAGO} caracteres.`
    : null;
}
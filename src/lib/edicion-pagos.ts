import type { Pago, Usuario } from "@/data/tipos";

/** Edición independiente de crear/eliminar; el perfil administrador no la concede automáticamente. */
export function puedeEditarPagosRecibidos(usuario: Pick<Usuario, "editarPagosRecibidos" | "superAdministrador" | "activo">): boolean {
  return usuario.activo !== false && (usuario.superAdministrador === true || usuario.editarPagosRecibidos === true);
}

/** No acepta facturaId ni aplicaFactura: una edición no reclasifica un recibo. */
export type CambiosPagoRecibido = Pick<Pago, "fecha" | "bancoId" | "monto" | "moneda" | "tipoCambioOperacion" | "metodo" | "referencia">;

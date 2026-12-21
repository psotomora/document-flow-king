import { test } from "node:test";
import { strict as assert } from "node:assert";
import { puedeEditarPagosRecibidos } from "./edicion-pagos";

test("Superadmin siempre puede editar pagos recibidos aunque el interruptor esté apagado", () => {
  assert.equal(puedeEditarPagosRecibidos({ superAdministrador: true, editarPagosRecibidos: false, activo: true }), true);
});
test("el privilegio asignado permite editar y retirarlo vuelve a bloquear", () => {
  assert.equal(puedeEditarPagosRecibidos({ editarPagosRecibidos: true }), true);
  assert.equal(puedeEditarPagosRecibidos({ editarPagosRecibidos: false }), false);
});
test("sin privilegio no se concede edición implícita", () => {
  assert.equal(puedeEditarPagosRecibidos({}), false);
});
test("un usuario inactivo no puede editar pagos ni aunque sea Superadmin", () => {
  assert.equal(puedeEditarPagosRecibidos({ superAdministrador: true, editarPagosRecibidos: true, activo: false }), false);
});

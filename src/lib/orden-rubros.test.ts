import { test } from "node:test";
import { strict as assert } from "node:assert";
import { moverRubro, ordenarRubros } from "./orden-rubros";
import type { RubroGasto } from "./proyeccion-gastos";

const rubros: RubroGasto[] = ["Planilla", "Água", "Alquiler"].map((nombre, orden) => ({
  id: String(orden), nombre, orden, companiaId: "1", moneda: "USD", montos: { "2026-12": 100 },
}));
test("ordena alfabéticamente en español sin modificar montos ni el origen", () => {
  assert.deepEqual(ordenarRubros(rubros, { modo: "alfabetico", ids: [] }).map(r => r.nombre), ["Água", "Alquiler", "Planilla"]);
  assert.equal(rubros[0]?.nombre, "Planilla");
  assert.equal(ordenarRubros(rubros, { modo: "alfabetico", ids: [] })[0]?.montos["2026-12"], 100);
});
test("restaura el orden manual y agrega rubros nuevos sin perderlos", () => {
  assert.deepEqual(ordenarRubros(rubros, { modo: "manual", ids: ["2", "0", "eliminado"] }).map(r => r.id), ["2", "0", "1"]);
});
test("mueve hacia arriba y abajo conservando compañías no visibles", () => {
  assert.deepEqual(moverRubro(["0", "oculto", "1", "2"], "2", "0"), ["2", "0", "oculto", "1"]);
  assert.deepEqual(moverRubro(["0", "oculto", "1", "2"], "0", "2"), ["oculto", "1", "2", "0"]);
  assert.deepEqual(moverRubro(["0", "1"], "inexistente", "1"), ["0", "1"]);
});
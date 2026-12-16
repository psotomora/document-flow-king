import { test } from "node:test";
import { strict as assert } from "node:assert";
import { puntosProyeccion, rubrosConMasGasto } from "./graficos-proyeccion";
import type { RubroGasto } from "./proyeccion-gastos";

const rubro = (id: string, nombre: string, moneda: "USD" | "CRC", montos: Record<string, number>): RubroGasto => ({
  id, companiaId: "c1", nombre, moneda, orden: 0, montos,
});

test("genera un punto por mes visible y deja sin proyección los meses transcurridos", () => {
    const puntos = puntosProyeccion(["2026-11", "2026-12"], [null, 500], [100, 200], [null, 1300]);
    assert.deepEqual(puntos, [
      { periodo: "2026-11", etiqueta: "Nov 2026", ingresos: null, gastos: 100, posicion: null },
      { periodo: "2026-12", etiqueta: "Dic 2026", ingresos: 500, gastos: 200, posicion: 1300 },
    ]);
  });

test("ordena los rubros por gasto de los meses visibles, convierte moneda y limita a cinco", () => {
    const rubros = [
      rubro("1", "Planillas", "USD", { "2026-12": 600, "2027-01": 600, "2027-06": 9000 }),
      rubro("2", "Alquiler", "CRC", { "2026-12": 150000 }),
      rubro("3", "Sin gasto", "USD", {}),
      ...["a", "b", "c", "d"].map((n, i) => rubro(`x${i}`, n, "USD", { "2026-12": 10 + i })),
    ];
    const top = rubrosConMasGasto(rubros, ["2026-12", "2027-01"], "USD", 500);
    assert.deepEqual(top.map((r) => r.nombre), ["Planillas", "Alquiler", "d", "c", "b"]);
    assert.equal(top[0]?.monto, 1200);
    assert.equal(top[1]?.monto, 300);
    // Total visible: 1200 + 300 + 10 + 11 + 12 + 13 = 1546
    assert.ok(Math.abs((top[0]?.porcentaje ?? 0) - (1200 / 1546) * 100) < 1e-6);
  });

test("no devuelve rubros cuando no hay gastos en los meses visibles", () => {
    assert.deepEqual(rubrosConMasGasto([rubro("1", "Planillas", "USD", { "2025-01": 50 })], ["2026-12"], "USD", 500), []);
  });

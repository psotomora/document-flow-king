import { test } from "node:test";
import { strict as assert } from "node:assert";
import { coberturaEnCascada, puntosProyeccion } from "./graficos-proyeccion";

test("genera un punto por mes visible y deja sin proyección los meses transcurridos", () => {
    const puntos = puntosProyeccion(["2026-11", "2026-12"], [null, 500], [100, 200], [null, 1300]);
    assert.deepEqual(puntos, [
      { periodo: "2026-11", etiqueta: "Nov 2026", ingresos: null, gastos: 100, posicion: null },
      { periodo: "2026-12", etiqueta: "Dic 2026", ingresos: 500, gastos: 200, posicion: 1300 },
    ]);
  });

test("la cobertura aplica el disponible mes a mes hasta agotarlo", () => {
  // Saldo inicial 1000 sin ingresos y gastos de 400: cubre dos meses, la mitad del tercero y nada del cuarto.
  const puntos = puntosProyeccion(["2026-12", "2027-01", "2027-02", "2027-03"], [0, 0, 0, 0], [400, 400, 400, 400], [600, 200, -200, -600]);
  assert.deepEqual(coberturaEnCascada(puntos).map((p) => p.cobertura), [100, 100, 50, 0]);
});

test("los ingresos de un mes posterior vuelven a cubrir solo lo que sobra tras el faltante", () => {
  // Saldo 100; gastos 200 cada mes; el segundo mes ingresan 250: posición -100 y luego -50.
  const puntos = puntosProyeccion(["2026-12", "2027-01"], [0, 250], [200, 200], [-100, -50]);
  assert.deepEqual(coberturaEnCascada(puntos).map((p) => p.cobertura), [50, 75]);
});

test("deja sin cobertura los meses transcurridos y los que no tienen gastos", () => {
  const puntos = puntosProyeccion(["2026-11", "2026-12"], [null, 500], [100, 0], [null, 1300]);
  assert.deepEqual(coberturaEnCascada(puntos).map((p) => p.cobertura), [null, null]);
});

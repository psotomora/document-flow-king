import { test } from "node:test";
import { strict as assert } from "node:assert";
import { coberturaConSaldo, coberturaDeGastos, puntosProyeccion } from "./graficos-proyeccion";

test("genera un punto por mes visible y deja sin proyección los meses transcurridos", () => {
    const puntos = puntosProyeccion(["2026-11", "2026-12"], [null, 500], [100, 200], [null, 1300]);
    assert.deepEqual(puntos, [
      { periodo: "2026-11", etiqueta: "Nov 2026", ingresos: null, gastos: 100, posicion: null },
      { periodo: "2026-12", etiqueta: "Dic 2026", ingresos: 500, gastos: 200, posicion: 1300 },
    ]);
  });

test("calcula la cobertura como ingresos sobre gastos de cada mes", () => {
    const puntos = puntosProyeccion(["2026-12", "2027-01", "2027-02"], [500, 150, 0], [200, 600, 100], [1300, 850, 750]);
    assert.deepEqual(coberturaDeGastos(puntos).map((p) => p.cobertura), [250, 25, 0]);
    assert.equal(coberturaDeGastos(puntos)[0]?.etiqueta, "Dic 2026");
  });

test("deja sin cobertura los meses transcurridos y los que no tienen gastos", () => {
    const puntos = puntosProyeccion(["2026-11", "2026-12"], [null, 500], [100, 0], [null, 1300]);
    assert.deepEqual(coberturaDeGastos(puntos).map((p) => p.cobertura), [null, null]);
  });

test("en solo bancos la cobertura es el saldo inicial del mes sobre sus gastos", () => {
  const puntos = puntosProyeccion(["2026-11", "2026-12", "2027-01", "2027-02"], [null, 0, 0, 0], [100, 400, 400, 400], [null, 600, 200, -200]);
  assert.deepEqual(coberturaConSaldo(puntos, [null, 1000, 600, 200]).map((p) => p.cobertura), [null, 250, 150, 50]);
  assert.equal(coberturaConSaldo(puntos, [null, -50, 0, 0])[1]?.cobertura, 0);
});

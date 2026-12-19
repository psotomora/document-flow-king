import { test } from "node:test";
import assert from "node:assert/strict";
import {
  aplicarVariablesPlantilla,
  ASUNTO_ESTADO_DEFECTO,
  CUERPO_ESTADO_DEFECTO,
  validarPlantillaEstado,
} from "./plantilla-estado-cuenta";

const datos = {
  cliente: "Comercial La Esquina",
  contacto: "Ana Solís",
  compania: "Compañía Uno",
  fecha: "14/12/2026",
};

test("la plantilla predeterminada conserva el asunto y saludo del estado de cuenta", () => {
  assert.equal(
    aplicarVariablesPlantilla(ASUNTO_ESTADO_DEFECTO, datos),
    "Estado de cuenta · Comercial La Esquina",
  );
  assert.match(aplicarVariablesPlantilla(CUERPO_ESTADO_DEFECTO, datos), /Estimado\(a\) Ana Solís:/);
  assert.match(aplicarVariablesPlantilla(CUERPO_ESTADO_DEFECTO, datos), /al 14\/12\/2026/);
});

test("sustituye todas las variables sin distinguir mayúsculas y conserva texto libre", () => {
  const resultado = aplicarVariablesPlantilla(
    "{{COMPANIA}} · {{cliente}} · {{contacto}} · {{fecha}} · texto",
    datos,
  );
  assert.equal(resultado, "Compañía Uno · Comercial La Esquina · Ana Solís · 14/12/2026 · texto");
});

test("exige asunto y mensaje antes de guardar", () => {
  assert.equal(
    validarPlantillaEstado("", CUERPO_ESTADO_DEFECTO),
    "Indique el asunto de la plantilla.",
  );
  assert.equal(
    validarPlantillaEstado(ASUNTO_ESTADO_DEFECTO, " "),
    "Indique el mensaje de la plantilla.",
  );
  assert.equal(validarPlantillaEstado(ASUNTO_ESTADO_DEFECTO, CUERPO_ESTADO_DEFECTO), null);
});

test("admite exactamente 4000 caracteres y rechaza el exceso", () => {
  assert.equal(validarPlantillaEstado(ASUNTO_ESTADO_DEFECTO, "a".repeat(4000)), null);
  assert.equal(validarPlantillaEstado(ASUNTO_ESTADO_DEFECTO, "a".repeat(4001)),
    "El mensaje no puede exceder 4000 caracteres.");
});

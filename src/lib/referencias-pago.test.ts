import { test } from "node:test";
import assert from "node:assert/strict";
import { MAX_REFERENCIA_PAGO, validarReferenciaPago } from "./referencias-pago";

test("la referencia del depósito admite exactamente 80 caracteres sin recortarlos", () => {
  assert.equal(MAX_REFERENCIA_PAGO, 80);
  assert.equal(validarReferenciaPago("R".repeat(80)), null);
});

test("rechaza una referencia de 81 caracteres antes de guardar", () => {
  assert.equal(validarReferenciaPago("R".repeat(81)), "La referencia no puede exceder 80 caracteres.");
});

test("la referencia sigue siendo opcional", () => {
  for (const referencia of [undefined, null, ""]) assert.equal(validarReferenciaPago(referencia), null);
});

test("cuenta caracteres Unicode igual que NVARCHAR y .NET", () => {
  assert.equal(validarReferenciaPago("😀".repeat(40)), null);
  assert.notEqual(validarReferenciaPago("😀".repeat(41)), null);
});
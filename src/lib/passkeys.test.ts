import { test } from "node:test";
import assert from "node:assert/strict";
import {
  errorPasskey,
  nombrePasskeySugerido,
  PASSKEY_CANCELADA,
  PASSKEY_SIN_SOPORTE,
  PASSKEY_YA_REGISTRADA,
} from "./passkeys";

test("traduce la cancelación del dispositivo sin ocultar errores de la API", () => {
  assert.equal(errorPasskey({ name: "NotAllowedError" }).message, PASSKEY_CANCELADA);
  assert.equal(errorPasskey({ name: "AbortError" }).message, PASSKEY_CANCELADA);
  const api = new Error("La empresa no tiene Passkeys habilitado");
  assert.equal(errorPasskey(api), api);
});

test("explica una llave duplicada y un navegador incompatible", () => {
  assert.equal(errorPasskey({ name: "InvalidStateError" }).message, PASSKEY_YA_REGISTRADA);
  assert.equal(errorPasskey({ name: "SecurityError" }).message, PASSKEY_SIN_SOPORTE);
  assert.equal(errorPasskey({ name: "NotSupportedError" }).message, PASSKEY_SIN_SOPORTE);
});

test("sugiere nombres reconocibles sin guardar datos del dispositivo", () => {
  assert.equal(nombrePasskeySugerido("Mozilla iPhone"), "Llave de iPhone");
  assert.equal(nombrePasskeySugerido("Mozilla Windows"), "Llave de Windows");
  assert.equal(nombrePasskeySugerido("Otro"), "Llave de Dispositivo");
});

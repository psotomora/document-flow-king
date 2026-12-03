import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const sql = readFileSync("database/31_passkeys.sql", "utf8");
const api = readFileSync("api/FlujoEfectivo.Api/Endpoints/PasskeyEndpoints.cs", "utf8");
const migraciones = readFileSync("api/FlujoEfectivo.Api/Datos/MigracionesEsquema.cs", "utf8");
const programa = readFileSync("api/FlujoEfectivo.Api/Program.cs", "utf8");
const registros = readFileSync("api/FlujoEfectivo.Api/Endpoints/RegistrosEndpoints.cs", "utf8");

test("Passkeys inicia deshabilitado y el script 31 es transaccional e idempotente", () => {
  assert.match(sql, /BEGIN TRANSACTION/);
  assert.match(sql, /ROLLBACK TRANSACTION/);
  assert.match(sql, /IF OBJECT_ID\('flujo\.Passkey'/);
  assert.match(sql, /IF OBJECT_ID\('flujo\.PasskeyDesafio'/);
  assert.match(sql, /'passkeysHabilitadas', '0'/);
  assert.doesNotMatch(sql, /^\s*(?:DROP TABLE|TRUNCATE|DELETE|UPDATE)\b/im);
});

test("las llaves pertenecen al usuario y una credencial no puede compartirse", () => {
  assert.match(sql, /FK_Passkey_Usuario[\s\S]+ON DELETE CASCADE/);
  assert.match(sql, /UQ_Passkey_Credencial UNIQUE/);
  assert.match(api, /WHERE PasskeyId = @id AND UsuarioId = @usuarioId/);
  assert.match(api, /WHERE k\.CredencialId = @credencialId AND k\.RpId = @rpId/);
});

test("los desafíos vencen, son de un solo uso y quedan ligados a usuario, tipo y dominio", () => {
  assert.match(api, /DELETE FROM flujo\.PasskeyDesafio\s+OUTPUT DELETED\.Opciones/);
  assert.match(api, /Vence >= SYSUTCDATETIME\(\)/);
  assert.match(api, /Tipo = @tipo AND RpId = @rpId/);
  assert.match(api, /UsuarioId IS NULL\) OR UsuarioId = @usuarioId/);
  assert.match(api, /MinutosDesafio = 5/);
});

test("el ingreso con Passkey conserva licencia, usuario activo, contador y sesión única", () => {
  assert.match(api, /!llave\.Activo/);
  assert.match(api, /Saas\.BloqueoIngreso/);
  assert.match(api, /SesionUnica\.Abrir/);
  assert.match(api, /codigo = "sesion_activa"/);
  assert.match(api, /SET Contador = @contador, UltimoUso/);
  assert.match(api, /MakeAssertionAsync/);
});

test("solo administradores cambian el interruptor y la API valida sus valores", () => {
  assert.match(registros, /if \(!PasskeyEndpoints\.PuedeConfigurar\(ctx\.User\)\) return SinPermiso\(\)/);
  assert.match(registros, /clave == PasskeyEndpoints\.Parametro && valor is not \("0" or "1"\)/);
  assert.match(api, /PuedeConfigurar\(ClaimsPrincipal usuario\) => usuario\.EsAdministrador\(\)/);
});

test("las migraciones se serializan, se registran y un fallo impide iniciar", () => {
  assert.match(migraciones, /sp_getapplock/);
  assert.match(migraciones, /sp_releaseapplock/);
  assert.match(migraciones, /VersionEsquema/);
  assert.match(migraciones, /La API no iniciará/);
  assert.match(programa, /MigracionesEsquema\.Aplicar/);
  assert.match(programa, /api\.MapPasskeys\(\)/);
  assert.match(programa, /AddRateLimiter/);
  assert.match(api, /RequireRateLimiting\("passkeys"\)/);
});

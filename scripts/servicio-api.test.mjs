import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const instalar = readFileSync(new URL("./windows/instalar-servicio-api.ps1", import.meta.url), "utf8");
const actualizar = readFileSync(new URL("./windows/actualizar-servicio-api.ps1", import.meta.url), "utf8");

test("la instalación usa Kestrel local, producción y arranque automático", () => {
  assert.match(instalar, /ASPNETCORE_ENVIRONMENT=Production/);
  assert.match(instalar, /ASPNETCORE_URLS=http:\/\/127\.0\.0\.1:\$Puerto/);
  assert.match(instalar, /Start SERVICE_AUTO_START/);
  assert.match(instalar, /Probar-Salud/);
});

test("la migración detiene IIS sin eliminarlo y restaura el sitio si falla", () => {
  assert.match(instalar, /Stop-Website/);
  assert.match(instalar, /Stop-WebAppPool/);
  assert.match(instalar, /Start-Website/);
  assert.match(instalar, /Start-WebAppPool/);
  assert.doesNotMatch(instalar, /Remove-Website|Remove-WebAppPool/);
});

test("la actualización detiene, copia sin borrar configuración y siempre inicia", () => {
  const detener = actualizar.indexOf("stop $NombreServicio");
  const copiar = actualizar.indexOf("robocopy.exe");
  const iniciar = actualizar.indexOf("start $NombreServicio");
  assert.ok(detener >= 0 && detener < copiar && copiar < iniciar);
  assert.match(actualizar, /\/XF "appsettings\*\.json" "web\.config"/);
  assert.match(actualizar, /\} finally \{/);
  assert.doesNotMatch(actualizar, /\/MIR/);
});

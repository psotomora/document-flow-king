# API .NET 8 + SQL Server — Guía de instalación

La aplicación web (React) se conecta a una API REST hecha en ASP.NET Core 8
que lee y escribe directamente en SQL Server (local o remoto).

```
Navegador ──▶ IIS (proxy /api) ──▶ API .NET 8 (servicio NSSM, puerto local 5080) ──▶ SQL Server
```

## 1. Base de datos

Ejecute los scripts en este orden desde SQL Server Management Studio:

1. `database/01_esquema.sql` — crea la base `FlujoEfectivo`, tablas y vistas.
2. `database/02_datos_iniciales.sql` — monedas, perfiles, compañías y bancos.
3. `database/03_datos_demo.sql` — *opcional*, datos de prueba.
4. `database/04_seguridad.sql` — usuarios de acceso.
5. `database/05_parametros.sql` — actualización persistente del tipo de cambio.
6. `database/06_parametros_generales.sql` — tabla `flujo.Parametro` (clave/valor) para parámetros generales como "Usar datos de pedidos de fuente externa" (`pedidosFuenteExterna`), "Usar datos de facturas de fuente externa" (`facturasFuenteExterna`) y su subparámetro compartido "Fuente de pedidos" (`pedidosFuenteOrigen`, por defecto `SoftlandERP`). Incluye también la tabla `flujo.FuenteExterna` con las credenciales de SoftlandERP (clave cifrada con AES a partir de `Jwt:Llave`). La API la crea automáticamente al iniciar si falta.

Usuarios creados (cambie las contraseñas después del primer ingreso):

| Usuario    | Contraseña     | Perfil        |
| ---------- | -------------- | ------------- |
| `admin`    | `Admin123*`    | Administrador |
| `registro` | `Registro123*` | Registro      |
| `consulta` | `Consulta123*` | Consulta      |

## 2. Configurar la API

Edite `api/FlujoEfectivo.Api/appsettings.json`:

- `ConnectionStrings:FlujoEfectivo`
  - Windows local: `Server=localhost;Database=FlujoEfectivo;Trusted_Connection=True;TrustServerCertificate=True;`
  - Servidor remoto con usuario SQL: `Server=10.0.0.5,1433;Database=FlujoEfectivo;User Id=flujo_app;Password=****;Encrypt=True;TrustServerCertificate=True;`
- `Jwt:Llave` — cadena secreta propia de **al menos 32 caracteres**.
- `Cors:Origenes` — la URL exacta del sitio web, por ejemplo `https://flujo.miempresa.com`.

## 3. Compilar y publicar la API

En el servidor (o en su equipo con .NET 8 SDK):

```bash
cd api/FlujoEfectivo.Api
dotnet restore
dotnet publish -c Release -o C:\inetpub\FlujoEfectivoApi
```

Para producción, siga `docs/DESPLIEGUE-IIS.md`: la API se ejecuta como servicio
`FlujoEfectivoApi` con NSSM en `http://127.0.0.1:5080` e IIS conserva el proxy
`/api`. Los scripts incluidos en `npm run package:api` instalan el servicio y
actualizan los archivos conservando `appsettings.Production.json`.

Verifique con `https://suservidor/api/salud` → debe responder `{"estado":"ok"}`.
Esta comprobación también valida que SQL Server sea accesible y que la estructura
de la base esté actualizada. Desde el script 31, las actualizaciones se incrustan en
la DLL y la API aplica únicamente las pendientes al iniciar, registrándolas en
`flujo.VersionEsquema`; un fallo impide el arranque y queda en los registros del servicio.
El usuario SQL requiere `CREATE TABLE`, `ALTER` sobre el esquema `flujo`, lectura, escritura
y ejecución. En actualizaciones normales no es necesario ejecutar SQL manualmente.

## 4. Conectar el sitio web

Antes de compilar el frontend, cree un archivo `.env` en la raíz del proyecto:

```
VITE_API_URL=https://suservidor/api
```

Luego `npm install` y `npm run build`. También puede indicarse la URL desde la
pantalla de inicio de sesión (opción **Configurar servidor**), útil para pruebas.

Si no se configura ninguna URL, la aplicación arranca en **modo demostración**
con datos en memoria.

## 5. Endpoints principales

| Método | Ruta                        | Descripción                              |
| ------ | --------------------------- | ---------------------------------------- |
| POST   | `/api/auth/login`           | Inicio de sesión, devuelve el token JWT   |
| POST   | `/api/auth/cambiar-contrasena` | Cambio de contraseña                  |
| GET    | `/api/estado`               | Carga completa de datos de la aplicación  |
| POST   | `/api/facturas`             | Registrar factura                         |
| DELETE | `/api/facturas/{id}`        | Eliminar factura y sus pagos              |
| POST   | `/api/pagos`                | Registrar pago (permite moneda cruzada)   |
| POST   | `/api/erogaciones`          | Registrar erogación (puede referenciar un documento por pagar) |
| POST/PUT/DELETE | `/api/documentos-pagar` | Documentos por pagar locales (eliminar: solo administrador) |
| POST/PUT/DELETE | `/api/contratos`   | Gestión de contratos                      |
| POST/PUT/DELETE | `/api/pedidos`     | Gestión de pedidos                        |
| POST/PUT | `/api/bancos`             | Catálogo de cuentas (solo administrador)  |
| POST   | `/api/tipos-cambio`         | Registro del tipo de cambio               |
| POST   | `/api/importacion/lote`     | Carga inicial desde Excel                 |

Todas las operaciones quedan registradas en `flujo.Bitacora` con usuario,
fecha, módulo y valores anterior/nuevo.

### Documentos por pagar

- Script: `database/09_documentos_por_pagar.sql` crea `flujo.DocumentoPorPagar`
  y agrega `DocumentoPorPagarId` / `DocumentoPagoNumero` a `flujo.Erogacion`.
  La API aplica la misma migración automáticamente al iniciar.
- Parámetro `documentosPagoFuenteExterna` (solo administrador). Cuando está en
  `1`, `/api/estado` lee los documentos desde la conexión externa configurada
  para pedidos y facturas, consultando `DOCUMENTOS_CP` con
  `SALDO > 0`, `FECHA_ANUL IS NULL` y `ISNULL(ANULADO,'N') <> 'S'`; el nombre
  del proveedor se resuelve contra `PROVEEDOR` cuando la tabla existe.
- Con fuente externa los documentos son de solo lectura: no se crean, editan
  ni eliminan, y nunca se escribe en la base del ERP.
- Con datos locales, al registrar una erogación enlazada se descuenta su monto
  del saldo del documento.

## 6. Seguridad

- Contraseñas con PBKDF2-SHA256, 120 000 iteraciones y sal por usuario.
- Tokens JWT firmados con HMAC-SHA256, vigencia configurable (8 horas por defecto).
- Los perfiles se validan en el servidor: `consulta` no puede escribir y solo
  `administrador` modifica catálogos y tipo de cambio.
- Publique la API y el sitio bajo HTTPS con certificado válido.

## Integración con SoftlandERP

Cuando `pedidosFuenteExterna = 1` y `pedidosFuenteOrigen = SoftlandERP`, `GET /api/estado` devuelve los pedidos leídos de `[esquema].PEDIDO` (solo `ESTADO = 'N'`) en lugar de `flujo.Pedido`. Equivalencias de campos:

| Aplicación      | SoftlandERP                                   |
|-----------------|-----------------------------------------------|
| Numero          | PEDIDO.PEDIDO                                 |
| Cliente         | PEDIDO.NOMBRE_CLIENTE (o CLIENTE)             |
| FechaCreacion   | PEDIDO.FECHA_PEDIDO                           |
| PlazoDias       | CONDICION_PAGO.DIAS_NETO (según CONDICION_PAGO) |
| Moneda          | PEDIDO.MONEDA_PEDIDO: `D` → USD, otro → CRC   |
| Monto           | PEDIDO.TOTAL_A_FACTURAR                       |
| Estado          | PEDIDO.ESTADO: `N` Pendiente, `F` Facturado, `C` Anulado |
| Notas           | PEDIDO.ORDEN_COMPRA                           |
| Líneas          | PEDIDO_LINEA (ARTICULO, DESCRIPCION, CANTIDAD_PEDIDA, PRECIO_UNITARIO, MONTO_DESCUENTO, FECHA_ENTREGA) |

Endpoints (solo administrador salvo el detalle de líneas):

- `GET /api/fuentes-externas/softland` — configuración actual (sin la clave).
- `PUT /api/fuentes-externas/softland` — guarda servidor, base, esquema, usuario, clave, compañía local y cifrado; queda en bitácora.
- `POST /api/fuentes-externas/softland/probar` — prueba la conexión y verifica las tablas.
- `GET /api/pedidos/sl:{PEDIDO}/lineas` — líneas del pedido.
- `PUT /api/pedidos/sl:{PEDIDO}` con `{ "estado": "Facturado" }` — actualiza `PEDIDO.ESTADO` y `PEDIDO_LINEA.ESTADO` de `N` a `F` en Softland y registra el cambio en la bitácora local.

El usuario SQL de Softland necesita `SELECT` sobre PEDIDO, PEDIDO_LINEA y CONDICION_PAGO, y `UPDATE` sobre PEDIDO y PEDIDO_LINEA.

### Facturas desde SoftlandERP

Cuando `facturasFuenteExterna = 1` y `pedidosFuenteOrigen = SoftlandERP`, `GET /api/estado` devuelve las facturas leídas de `[esquema].FACTURA` (solo `TIPO_DOCUMENTO = 'F'` y `ANULADA <> 'S'`) en lugar de `flujo.Factura`, usando las mismas credenciales de `flujo.FuenteExterna`. Equivalencias de campos:

| Interno (`FacturaDto`) | SoftlandERP `FACTURA` |
| --- | --- |
| `id` | `"sl:" + FACTURA` |
| `numero` | `FACTURA` |
| `cliente` | `NOMBRE_CLIENTE` (o `CLIENTE` si viene vacío) |
| `fechaEmision` | `FECHA` |
| `plazoDias` | `CONDICION_PAGO.DIAS_NETO` (0 si no existe la tabla) |
| `moneda` | `MONEDA_FACTURA`: `D` → USD, otro → CRC |
| `monto` | `TOTAL_FACTURA` |
| `notas` | `PEDIDO`, `ORDEN_COMPRA` y marca "Cobrada en ERP" si `COBRADA = 'S'` |
| `origen` | `SoftlandERP` |
| `lineas` | `COUNT(FACTURA_LINEA)` |

`GET /api/facturas/{id}/lineas` devuelve `FACTURA_LINEA` (`LINEA`, `ARTICULO`, `DESCRIPCION`, `CANTIDAD`, `PRECIO_UNITARIO`, `DESC_TOT_LINEA + DESC_TOT_GENERAL`, `TOTAL_IMPUESTO1 + TOTAL_IMPUESTO2`, `PRECIO_TOTAL`, `BODEGA`, `PEDIDO`). Las facturas de SoftlandERP no se crean, editan ni eliminan desde la aplicación; el usuario SQL solo necesita permiso de lectura sobre `FACTURA` y `FACTURA_LINEA`.

### Saldo pendiente desde cuentas por cobrar (DOCUMENTOS_CC)

El indicador `FACTURA.COBRADA` solo distingue cobrada / no cobrada. El saldo real
proviene del módulo de cuentas por cobrar, por lo que las facturas se cruzan con
`DOCUMENTOS_CC`:

```sql
FROM [esquema].[FACTURA] f
LEFT JOIN [esquema].[DOCUMENTOS_CC] cc
       ON cc.DOCUMENTO = f.FACTURA AND cc.TIPO = 'FAC'
WHERE f.TIPO_DOCUMENTO = 'F' AND ISNULL(f.ANULADA, 'N') <> 'S'
```

| Campo de la aplicación | Campo en DOCUMENTOS_CC |
| --- | --- |
| `saldoErp` | `SALDO` (saldo en la moneda del documento) |
| `fechaVence` | `FECHA_VENCE` |
| `cobrada` | `SALDO <= 0` o `FECHA_ANUL IS NOT NULL` |

Una factura se considera pendiente de pago cuando su documento de cuentas por
cobrar no está anulado (`FECHA_ANUL IS NULL`) y su `SALDO` es mayor que cero.
Cuando la factura aún no existe en `DOCUMENTOS_CC` se usa el total de la factura
como saldo pendiente. Si el esquema no tiene la tabla `DOCUMENTOS_CC`, se
mantiene el comportamiento anterior basado en `FACTURA.COBRADA`.
El tipo de documento usado en cuentas por cobrar es `FAC` (`Softland.TipoDocCxc`).
El usuario SQL requiere permiso de lectura sobre `DOCUMENTOS_CC`.

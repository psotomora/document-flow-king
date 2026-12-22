/** Control de versiones de la aplicación. Actualizar en cada entrega. */
export const APP_VERSION = "2.3.8";
export const APP_FECHA_VERSION = "2026-12-22";
export const APP_NOMBRE = "Aplix Cash Flow Insights";


export interface EntradaVersion {
  version: string;
  fecha: string;
  cambios: string[];
}

/** Historial de versiones mostrado en el pie del menú lateral. */
export const HISTORIAL_VERSIONES: EntradaVersion[] = [
  { version: "2.3.8", fecha: "2026-12-22", cambios: ["Erogaciones: filtro por Banco, recordado por usuario, aplicado a la lista, totales y exportación Excel. Actualizar solo la aplicación web; sin API, SQL ni agente."] },
  { version: "2.3.7", fecha: "2026-12-21", cambios: ["Privilegio Editar pagos recibidos después de Ajustar proyección de gastos; Superadmin siempre lo tiene y administradores pueden habilitarlo. Edición auditada de pagos y depósitos existentes. Actualizar web y API 2.0.7; SQL 34 automático, sin agente."] },
  { version: "2.3.6", fecha: "2026-12-19", cambios: ["Documentos por pagar: interruptor Pagado sin movimiento para cambiar el estado sin pedir datos ni registrar erogaciones; Marcar pagado conserva su función actual. Los pagos vinculados se modifican desde su diálogo. Actualizar web y API 2.0.6; sin SQL ni agente."] },
  { version: "2.3.5", fecha: "2026-12-19", cambios: ["Pie del panel izquierdo: muestra únicamente la versión web y la versión real de la API conectada, sin fecha. Solo aplicación web."] },
  { version: "2.3.4", fecha: "2026-12-19", cambios: ["API 2.0.5: en modo agente, dos códigos de proveedor con el mismo nombre y el mismo número de documento ya no hacen que se rechace toda la sincronización de documentos por pagar. Actualizar API; web opcional. Sin SQL ni agente."] },
  { version: "2.3.3", fecha: "2026-12-19", cambios: ["Documentos por pagar (Softland): se muestran los documentos con saldo de proveedores inactivos o ausentes del catálogo, la fecha vacía 1980-01-01 no cuenta como anulación, se combinan todas las compañías en modo agente y dos proveedores con el mismo consecutivo ya no se confunden. Actualizar API 2.0.4 y Agente 1.38.78; web opcional. Sin SQL."] },
  { version: "2.3.2", fecha: "2026-12-19", cambios: ["Estados de cuenta: mensaje sugerido de Parámetros editable hasta 4000 caracteres, sin duplicar la plantilla; campo Copia (CC) con múltiples correos separados por coma. Actualizar web y API 2.0.3; sin SQL ni agente."] },
  { version: "2.3.1", fecha: "2026-12-16", cambios: ["Proyección de gastos: la cobertura por mes aplica el disponible (solo bancos o bancos más ingresos proyectados) a los gastos mes a mes hasta agotarlo; la tarjeta de cobertura sigue el escenario elegido y el gráfico de ingresos y gastos usa una escala propia para el saldo. Solo web."] },
  { version: "2.3.0", fecha: "2026-12-16", cambios: ["Proyección de gastos: nueva tarjeta Saldo proyectado (bancos + facturas por cobrar + pedidos pendientes + contratos del mes, igual al Tablero) y selector de escenario «Solo bancos» / «Con ingresos proyectados», recordado por usuario; ajusta la tarjeta de posición, los gráficos y la tabla. Solo web."] },
  { version: "2.2.2", fecha: "2026-12-16", cambios: ["Proyección de gastos: el gráfico de rubros con mayor gasto se reemplaza por Cobertura de gastos por mes (ingresos como porcentaje de los gastos, con línea de 100 %); ambos gráficos ocupan la misma medida dentro de la tarjeta. Solo web."] },
  { version: "2.2.1", fecha: "2026-12-16", cambios: ["Los gráficos pasan del Tablero a Proyección de gastos: tarjeta contraíble bajo los indicadores con ingresos, gastos y posición acumulada por mes, y los cinco rubros con mayor gasto. Siguen el selector de meses y la moneda de la pantalla; el Tablero vuelve a su diseño anterior. Solo web."] },
  { version: "2.2.0", fecha: "2026-12-16", cambios: ["Tablero: nueva tarjeta «Movimiento del periodo» bajo los indicadores, con ingresos, erogaciones y flujo neto, y a la par facturado contra cobrado o los cinco clientes con más cobros. Sigue el selector de fechas, la moneda y la compañía; el periodo se recuerda por usuario. Solo web."] },
  { version: "2.1.7", fecha: "2026-12-16", cambios: ["Proyección de gastos: recordar por usuario el mes seleccionado al navegar y volver a ingresar; Hoy restaura la ventana móvil. Solo web, sin API, SQL ni agente."] },
  { version: "2.1.6", fecha: "2026-12-16", cambios: ["API 2.0.2: Súper Administradores pueden ingresar simultáneamente desde varios equipos con contraseña o Passkey; los demás usuarios conservan sesión única. Actualizar solo API; web opcional para mostrar historial, sin SQL ni agente."] },
  { version: "2.1.5", fecha: "2026-12-16", cambios: ["Gastos por rubro: nombres alineados a la izquierda junto a los puntos, conservando los botones de edición. Solo web."] },
  { version: "2.1.4", fecha: "2026-12-16", cambios: ["API 2.0.1: validación de empresa comparte la transacción al ajustar montos, editar o eliminar rubros, evitando el error ExecuteScalar. Actualizar API; web opcional para mostrar versión. Sin SQL ni agente."] },
  { version: "2.1.3", fecha: "2026-12-16", cambios: ["Proyección de gastos: contraer y expandir Posición proyectada y Gastos por rubro, conservando encabezados y saldos/totales; preferencias independientes por usuario. Solo web."] },
  { version: "2.1.2", fecha: "2026-12-16", cambios: ["Gastos por rubro: orden alfabético o manual con puntos para arrastrar y opciones de movimiento; recordado por usuario. Solo web."] },
  { version: "2.1.1", fecha: "2026-12-16", cambios: ["Subir plantilla de gastos: selector de Excel en español, con nombre del archivo y opción de arrastrarlo. Solo web."] },
  { version: "2.1.0", fecha: "2026-12-15", cambios: [
    "Proyección de gastos como flujo móvil: la ventana de 12 meses rueda sola con el mes en curso y se puede mover con Mes anterior, Mes siguiente y Hoy. Al adelantarla, el saldo inicial es la posición proyectada desde hoy; los meses ya transcurridos muestran solo el presupuesto.",
    "Los meses que aún no tienen presupuesto repiten el último monto de cada rubro, en cursiva como estimados. Al subir la plantilla, las celdas vacías de un rubro se guardan en cero. Solo web.",
  ] },
  { version: "2.0.0", fecha: "2026-12-15", cambios: [
    "Nueva pantalla Proyección → Proyección de gastos: posición de los próximos 12 meses, primero gastos contra el saldo en bancos y luego sumando los ingresos que el sistema ya registra (facturas por cobrar, pedidos pendientes y contratos).",
    "Gastos por rubro y mes: carga desde plantilla de Excel, alta de rubros y ajuste de montos preguntando si aplica solo al mes o también a los siguientes. Selector USD/CRC recordado por usuario.",
    "Nuevo privilegio por usuario «Ajustar proyección de gastos». Actualizar web y API 2.0.0; SQL 33 se aplica automáticamente al iniciar la API. Sin cambios en el agente.",
  ] },
  { version: "1.38.106", fecha: "2026-12-14", cambios: ["Parámetros: la pestaña General pasa al inicio y se abre por defecto. Solo web."] },
  { version: "1.38.105", fecha: "2026-12-14", cambios: ["SQL 32 usa SQL dinámico para las columnas nuevas, de modo que la API 1.38.95 lo aplica sola al arrancar sin el error «Invalid column name MonedaDestino». Solo API."] },
  { version: "1.38.104", fecha: "2026-12-14", cambios: ["Parámetros se reorganiza en Conexión, Seguridad, Integración, Notificaciones y General; se retira Carga inicial y la bitácora duplicada. Notificaciones agrega plantilla por empresa para estados de cuenta, aplicada por la API 1.38.94. Actualizar web y API, sin SQL ni agente."] },
  { version: "1.38.103", fecha: "2026-12-14", cambios: ["Saldo proyectado: tarjeta de total en CRC junto al total USD, convertida con el último tipo de cambio de referencia registrado. Solo web."] },
  { version: "1.38.102", fecha: "2026-12-14", cambios: ["Movimientos bancarios incluye el débito de origen y crédito de destino de las transferencias, con conversión y filtros por cada cuenta. Solo web; sin API, agente ni SQL."] },
  { version: "1.38.101", fecha: "2026-12-14", cambios: ["Depósitos y pagos: referencia limitada a 80 caracteres con contador; la API 1.38.93 rechaza excesos con un mensaje claro antes de guardar. Actualizar web y API, sin SQL ni agente."] },
  { version: "1.38.100", fecha: "2026-12-14", cambios: ["Transferencias entre bancos: permiten la misma cuenta al convertir USD ↔ CRC, exigen tipo de cambio de referencia y abonan el monto convertido. Actualizar web y API 1.38.92; SQL 32 se aplica automáticamente al iniciar la API."] },
  { version: "1.38.99", fecha: "2026-12-04", cambios: ["Passkeys: las nuevas llaves se identifican en el dispositivo como «correo · Cash Flow» y «nombre · Cash Flow»; las existentes no cambian. Solo API 1.38.91."] },
  { version: "1.38.98", fecha: "2026-12-03", cambios: ["Passkeys: el registro y el ingreso con llave de acceso guardan correctamente el contador en SQL Server, igual que en CRM+. Solo API 1.38.90."] },
  { version: "1.38.97", fecha: "2026-12-03", cambios: ["Parámetros → Seguridad: Passkeys por empresa, activación solo para Administradores/Súper Administradores, registro por dispositivo e ingreso sin contraseña. API 1.38.89 aplica automáticamente SQL 31 y las futuras actualizaciones numeradas al iniciar."] },
  { version: "1.38.96", fecha: "2026-12-01", cambios: ["Saldos por banco: tarjetas más compactas y las cuentas con saldo 0 dejan de mostrarse. Solo web."] },
  { version: "1.38.95", fecha: "2026-12-01", cambios: ["Despliegue: scripts para instalar y actualizar la API como servicio NSSM en el puerto local 5080, conservando IIS como proxy y la configuración productiva. API 1.38.88."] },
  { version: "1.38.94", fecha: "2026-11-30", cambios: ["Pagos recibidos: botón Depósito para acreditar una cuenta sin factura. Pagos recibidos y Erogaciones muestran tarjetas de saldo por banco. API 1.38.87."] },
  { version: "1.38.93", fecha: "2026-11-30", cambios: ["Pagos recibidos: el registro de pagos de facturas Softland busca primero en la réplica del agente y luego en las conexiones directas 1 y 2. API 1.38.86."] },
  { version: "1.38.92", fecha: "2026-11-21", cambios: ["Movimientos registrados: filtro múltiple de Tipo y coincidencias de documentos de proveedores y pagos recibidos, distinguiendo vínculos existentes de sugerencias. Solo web."] },
  { version: "1.38.91", fecha: "2026-11-21", cambios: ["Movimientos bancarios: los filtros de banco, moneda y fechas se trasladan dentro de la tarjeta Movimientos registrados. Solo web."] },
  { version: "1.38.90", fecha: "2026-11-21", cambios: ["Información → Movimientos bancarios: movimientos por banco y fechas, y las cargas de estado de cuenta para conciliar cobros y erogaciones en tarjetas contraíbles. Solo web."] },
  { version: "1.38.89", fecha: "2026-11-12", cambios: ["API 1.38.85: corrige compilación y auditoría del pago; protege la eliminación de erogaciones vinculadas desde el endpoint correcto. Solo actualizar API; sin SQL nuevo."] },
  { version: "1.38.88", fecha: "2026-11-12", cambios: ["Documentos por pagar: pago con cuenta bancaria y transferencia; erogación vinculada y reversión conjunta. Actualizar web, API 1.38.84 y SQL 30."] },
  {
    version: "1.38.87",
    fecha: "2026-11-11",
    cambios: ["Softland: facturas por cobrar y documentos por pagar incluyen únicamente clientes y proveedores con ACTIVO = S en su compañía (API 1.38.83, Agente 1.38.77)."],
  },
  {
    version: "1.38.86",
    fecha: "2026-11-11",
    cambios: ["Contratos: hallazgos de pagos recibidos del mes para marcar pagado y previsión de facturación del próximo mes por recurrencia."],
  },
  {
    version: "1.38.85",
    fecha: "2026-11-11",
    cambios: ["Corrige la compilación del agente local (configuración Softland solo en la API)."],
  },
  {
    version: "1.38.84",
    fecha: "2026-11-10",
    cambios: ["Facturas por cobrar y documentos por pagar excluyen clientes y proveedores inactivos en Softland (API 1.38.81, Agente 1.38.75)."],
  },
  {
    version: "1.38.83",
    fecha: "2026-11-10",
    cambios: ["Tablero: la primera tarjeta muestra el Saldo proyectado (USD) con el mismo monto de «Saldo proyectado consolidado»."],
  },
  {
    version: "1.38.82",
    fecha: "2026-11-07",
    cambios: ["Conciliaciones: el aviso «Ref. en uso» compara por la raíz de la referencia, así una referencia del extracto reconoce también los registros guardados con sufijo (-2, -3…)."],
  },
  {
    version: "1.38.81",
    fecha: "2026-11-07",
    cambios: ["Erogaciones: un número de transferencia repetido por el banco ya no bloquea; se advierte y se ofrece guardarlo con sufijo (-2, -3…) o con la misma referencia."],
  },
  {
    version: "1.38.80",
    fecha: "2026-11-07",
    cambios: ["Pagos recibidos: «Enviar informe» por correo con la tabla visible (filtros y columnas en pantalla) en HTML, varios destinatarios separados por coma y comentarios al final."],
  },
  {
    version: "1.38.79",
    fecha: "2026-11-06",
    cambios: ["Facturas por cobrar: marca «Saldada / N/C (Cash Flow)» con fecha y nota para notas de crédito aún no aplicadas en el ERP; la factura sale de pendientes, Tablero y proyecciones sin escribir en el ERP."],
  },
  {
    version: "1.38.78",
    fecha: "2026-11-04",
    cambios: ["Conciliaciones: aviso «Ref. en uso» cuando la referencia ya está registrada; al registrar sin documento se sugiere el banco seleccionado y, si la referencia existe, se ofrece «Omitir»."],
  },
  {
    version: "1.38.77",
    fecha: "2026-11-04",
    cambios: ["Documentos por pagar: marca «Pagado (Cash Flow)» con fecha y nota, guardada solo en Cash Flow sin escribir en el ERP; el documento sale de pendientes y de los saldos."],
  },
  {
    version: "1.38.76",
    fecha: "2026-11-04",
    cambios: ["Conciliación: el aviso de movimiento previo solo considera registros del mismo mes del estado de cuenta y no repite un mismo registro en el tooltip."],
  },
  {
    version: "1.38.75",
    fecha: "2026-11-04",
    cambios: ["API y agente derivan sus versiones internas de la versión de su proyecto, para coincidir con sus ZIP y evitar números desactualizados."],
  },
  {
    version: "1.38.73",
    fecha: "2026-11-04",
    cambios: ["Los grupos del menú lateral se pueden colapsar; la primera vez aparecen colapsados y se recuerda la preferencia de cada usuario por grupo."],
  },
  {
    version: "1.38.71",
    fecha: "2026-11-04",
    cambios: ["Homologación con NotifyHub y e-Invoice: Licencia tiene su propia pantalla en el menú (el estado del pie del menú la abre) y «Cerrar sesión» pasa al pie del menú lateral."],
  },
  {
    version: "1.38.70",
    fecha: "2026-11-04",
    cambios: ["Sesión única: si un usuario intenta ingresar con credenciales que ya están en uso, se muestra un aviso y no se permite el ingreso; la sesión se libera al salir o tras 3 minutos sin actividad."],
  },
  {
    version: "1.38.69",
    fecha: "2026-11-04",
    cambios: ["Empresas define las compañías contratadas por cada cliente; Catálogos muestra el cupo y la API impide crear compañías por encima del límite."],
  },
  {
    version: "1.38.68",
    fecha: "2026-11-04",
    cambios: ["Los ZIP de API y agente usan la versión propia de su proyecto .NET, independientemente de la versión web."],
  },
  {
    version: "1.38.67",
    fecha: "2026-11-04",
    cambios: ["Catálogos muestra y copia el ID de compañía; Agente local genera JSON con todas las compañías de la empresa y esquemas Softland confirmables, sin incluir credenciales."],
  },
  {
    version: "1.38.66",
    fecha: "2026-11-04",
    cambios: ["Parámetros oculta las dos conexiones directas a Softland para empresas cliente, conservando la configuración del agente y las conexiones de la instalación principal."],
  },
  {
    version: "1.38.65",
    fecha: "2026-11-04",
    cambios: ["La barra superior y Parámetros comparten el estado y la última verificación del agente; actualizar en Parámetros refresca también la barra, sin falsos fallos por consultas independientes."],
  },
  {
    version: "1.38.64",
    fecha: "2026-11-04",
    cambios: ["Catálogos permite crear y editar compañías, asignadas automáticamente a la empresa del usuario, sin usar SQL Server."],
  },
  {
    version: "1.38.63",
    fecha: "2026-11-04",
    cambios: ["La barra superior muestra el estado del agente de la empresa aunque sus compañías aún no tengan modo de conexión asociado."],
  },
  {
    version: "1.38.62",
    fecha: "2026-11-04",
    cambios: ["Agente local: la compañía se selecciona automáticamente y el aviso rojo explica si la empresa no tiene compañías o si falta asociar la seleccionada."],
  },
  {
    version: "1.38.61",
    fecha: "2026-11-04",
    cambios: ["Corrección de las operaciones de bitácora al generar tokens y administrar empresas; el token y su auditoría se guardan juntos para conservar el anterior si falla el registro."],
  },
  {
    version: "1.38.60",
    fecha: "2026-11-04",
    cambios: ["Fase 5 (paso 3): las empresas secundarias ya pueden ingresar; parámetros, correo, conexión a Softland, agente, sincronización, histórico de contratos y bitácora quedan separados por empresa. Licencia y tipo de cambio los administra la instalación principal."],
  },
  {
    version: "1.38.59",
    fecha: "2026-11-04",
    cambios: ["La leyenda del Modo Agente incorpora las verificaciones de lectura de documentos por compañía, sin quedarse en el diagnóstico general anterior ni ocultar fallos."],
  },
  {
    version: "1.38.58",
    fecha: "2026-11-04",
    cambios: ["Corrección de la transacción al recibir documentos del agente. La barra superior muestra Modo Agente o Conexión directa, estado por compañía y última verificación de conexión cuando es agente."],
  },
  {
    version: "1.38.57",
    fecha: "2026-11-03",
    cambios: ["Agente: facturas con varios movimientos en cuentas por cobrar ya no se duplican, documentos por pagar de proveedores distintos con el mismo número se aceptan y la consola muestra el motivo exacto si la nube rechaza un envío."],
  },
  {
    version: "1.38.56",
    fecha: "2026-11-03",
    cambios: ["Fase 5 (paso 2a): cada compañía pertenece a una empresa; la API solo entrega y acepta datos de las compañías y bancos de la empresa del usuario."],
  },
  {
    version: "1.38.55",
    fecha: "2026-11-03",
    cambios: ["Parámetros: el token del agente solo lo genera el Súper Administrador; los demás administradores ven el estado y el diagnóstico."],
  },
  {
    version: "1.38.54",
    fecha: "2026-11-03",
    cambios: ["Usuarios: casilla «Súper Administrador de Aplix» visible para el Súper Administrador, para asignar o retirar el permiso sin SQL."],
  },
  {
    version: "1.38.53",
    fecha: "2026-11-03",
    cambios: ["Fase 5 (paso 1): pantalla Empresas para el Súper Administrador con cupo de usuarios, vencimiento, suspensión, token del agente y primer administrador; cupo de licencias visible en Usuarios."],
  },
  {
    version: "1.38.52",
    fecha: "2026-11-03",
    cambios: ["El selector global de compañía se oculta con una sola compañía; con varias conserva la selección por usuario, sin aplicar filtros ocultos."],
  },
  {
    version: "1.38.51",
    fecha: "2026-11-03",
    cambios: ["Fase 3: Documentos por pagar también se replican por el agente en las compañías en modo Agente, con la misma consulta de DOCUMENTOS_CP."],
  },
  {
    version: "1.38.50",
    fecha: "2026-11-03",
    cambios: ["Fase 3: Facturas y Contratos también se replican por el agente en las compañías en modo Agente, con detalle; leyenda de sincronización en Contratos."],
  },
  {
    version: "1.38.49",
    fecha: "2026-11-03",
    cambios: ["npm run package:agente genera un ZIP limpio: ejecutable único, appsettings.json, scripts instalar/desinstalar servicio, prueba en consola y LEAME, igual que los demás agentes de Aplix Apps."],
  },
  {
    version: "1.38.48",
    fecha: "2026-11-03",
    cambios: ["Fase 3 piloto: conexión de Pedidos por compañía, réplica por agente periódica y bajo demanda; leyenda de Softland verde tras éxito y roja desde cinco minutos sin verificación."],
  },
  {
    version: "1.38.47",
    fecha: "2026-11-03",
    cambios: ["Parámetros: la tarjeta «Agente local» se muestra debajo de la tarjeta de Licencia."],
  },
  {
    version: "1.38.46",
    fecha: "2026-11-03",
    cambios: ["npm run package:agente compila el agente local autocontenido para Windows y crea un ZIP versionado listo para copiar al servidor del cliente, sin credenciales ni configuraciones privadas."],
  },
  {
    version: "1.38.45",
    fecha: "2026-11-03",
    cambios: ["Agente local: se agrega la referencia de cliente HTTP que faltaba para compilarlo con dotnet publish."],
  },
  {
    version: "1.38.44",
    fecha: "2026-11-03",
    cambios: ["Fase 2 SaaS: nuevo agente local que reporta su latido y la conexión con Softland por HTTPS saliente; Parámetros muestra su estado y permite generar el token del agente."],
  },
  {
    version: "1.38.43",
    fecha: "2026-11-03",
    cambios: ["npm run package:api compila la API en Release y crea un ZIP versionado para IIS, sin configuraciones privadas ni scripts SQL; se conserva la API 1.38.41."],
  },
  {
    version: "1.38.42",
    fecha: "2026-11-03",
    cambios: ["Conciliación incluye facturas pagadas al activar la casilla, con lista ampliada al contenido; Facturas por cobrar permite abrir el registro de pago con la factura seleccionada."],
  },
  {
    version: "1.38.41",
    fecha: "2026-11-02",
    cambios: ["Fase 1 SaaS: Pedidos pendientes, Facturas por cobrar y Documentos por pagar muestran al inicio la última sincronización con el ERP y el botón Sincronizar ahora; nuevo script SQL 18 y endpoints de sincronización en la API."],
  },
  {
    version: "1.38.40",
    fecha: "2026-11-02",
    cambios: ["Conciliación de pagos recibidos y emitidos: no se sugieren documentos emitidos después de la fecha del movimiento y se prioriza el más cercano; el selector muestra la fecha de emisión."],
  },
  {
    version: "1.38.39",
    fecha: "2026-11-02",
    cambios: ["npm run package:node compila y crea un ZIP versionado de la aplicación web para IIS, con servidor Node, archivos públicos e íconos; sin API ni SQL."],
  },
  {
    version: "1.38.38",
    fecha: "2026-10-26",
    cambios: ["Ingreso en móvil igual a NotifyHub: se oculta el panel azul y se muestra arriba la marca compacta con la versión."],
  },
  {
    version: "1.38.37",
    fecha: "2026-10-24",
    cambios: ["El archivo de estilos se versiona automáticamente (?v=), de modo que cada publicación obliga al navegador a descargar el diseño nuevo sin Ctrl+F5."],
  },
  {
    version: "1.38.36",
    fecha: "2026-10-24",
    cambios: ["npm run dev levanta juntas la aplicación web y la API local; nuevos atajos build:api y build:all."],
  },
  {
    version: "1.38.35",
    fecha: "2026-10-24",
    cambios: ["La conexión automática a /api funciona también en desarrollo; se retiran del ingreso el editor de servidor y el logo encima de la tarjeta, conservando el panel azul."],
  },
  {
    version: "1.38.32",
    fecha: "2026-10-24",
    cambios: ["La aplicación publicada conecta automáticamente con /api del mismo dominio, sin guardar la dirección en el navegador ni pedirla al usuario. Configuración técnica visible solo en desarrollo."],
  },
  {
    version: "1.38.31",
    fecha: "2026-10-24",
    cambios: ["Corregidas las direcciones del isotipo blanco del ingreso para que cargue también en IIS sin cambiar el diseño."],
  },
  {
    version: "1.38.28",
    fecha: "2026-10-24",
    cambios: ["Panel azul del ingreso con la marca y versión de la aplicación arriba a la izquierda, isotipo y textos centrados, aro decorativo y bajada con los puntos fuertes al pie."],
  },
  {
    version: "1.38.27",
    fecha: "2026-10-24",
    cambios: ["Ingreso con panel azul, isotipo blanco con halo e identidad Aplix Apps / Suite de Productividad."],
  },
  {
    version: "1.38.26",
    fecha: "2026-10-22",
    cambios: ["Todas las tablas permiten escoger las columnas visibles y su orden con el botón Columnas; la selección se recuerda por usuario."],
  },
  {
    version: "1.38.25",
    fecha: "2026-10-21",
    cambios: ["Menú reorganizado: Tablero como opción independiente; Operación reúne pedidos, contratos, facturas, pagos, documentos por pagar y erogaciones; Proyección conserva la proyección de cobros; Información reúne saldo por banco, saldo consolidado y reporte de documentos; Carga inicial se movió a una tarjeta al final de Parámetros."],
  },
  {
    version: "1.38.24",
    fecha: "2026-10-21",
    cambios: ["La ventana de estados de cuenta se amplía según su contenido; los nombres largos se muestran completos en varias líneas cuando alcanzan el ancho de pantalla."],
  },
  {
    version: "1.38.23",
    fecha: "2026-10-21",
    cambios: ["Saldo consolidado suma el mismo saldo pendiente de Facturas por cobrar, sin excluir facturas por la marca Cobrada del ERP; los saldos cero o negativos no aportan al proyectado."],
  },
  {
    version: "1.38.22",
    fecha: "2026-10-21",
    cambios: ["Comparativo anual: un rango de fechas incompleto se completa con 1 de enero a hoy, para no comparar el mismo periodo dos veces."],
  },
  {
    version: "1.38.21",
    fecha: "2026-10-20",
    cambios: ["Los filtros de fecha de todas las pantallas incluyen la opción «Al día de hoy», que abarca desde el 1 de enero del año en curso hasta la fecha actual."],
  },
  {
    version: "1.38.19",
    fecha: "2026-10-20",
    cambios: ["Las ventanas emergentes ya no se desbordan con nombres de cliente largos (p. ej. Envío de estados de cuenta)."],
  },
  {
    version: "1.38.18",
    fecha: "2026-10-20",
    cambios: ["Los diálogos de líneas de pedidos, facturas y contratos permiten cambiar su tamaño y muestran la descripción completa al señalarla."],
  },
  {
    version: "1.38.17",
    fecha: "2026-10-18",
    cambios: ["Íconos de Safari: archivo favicon.ico alternativo con varios tamaños, favicon PNG opaco y enlaces que conservan la subcarpeta de publicación; se mantiene el ícono de inicio iOS."],
  },
  {
    version: "1.38.16",
    fecha: "2026-10-17",
    cambios: ["Recuperación de contraseña: si falla el envío del correo, se conserva la contraseña actual; la temporal se guarda únicamente después de un envío exitoso."],
  },
  {
    version: "1.38.15",
    fecha: "2026-10-17",
    cambios: ["Contratos del mes: las facturas equivalentes por compañía, cliente, moneda e importe del mes excluyen el contrato de los totales pendientes, aunque no lleven su número.", "Tablero, Saldo consolidado, sugerencias de factura e histórico usan la misma coincidencia, sin reutilizar una factura para varios contratos."],
  },
  {
    version: "1.38.14",
    fecha: "2026-10-17",
    cambios: ["Todos los filtros de listas y reportes se recuerdan por usuario al navegar y volver a ingresar, incluyendo fechas, búsquedas, estados, moneda, banco y compañía.", "Guardado inmediato de filtros de Contratos del mes y preferencias separadas por usuario en demostración."],
  },
  {
    version: "1.38.13",
    fecha: "2026-10-17",
    cambios: ["Pagos recibidos: la tarjeta de Conciliar estado de cuenta se muestra arriba, antes del listado de pagos."],
  },
  {
    version: "1.38.12",
    fecha: "2026-10-17",
    cambios: ["Filtros de fecha uniformes: Hoy, Última semana (7 días), Último mes (30 días) y Rango de fechas en todas las pantallas con filtros temporales, incluido el comparativo anual.", "Calendarios para elegir el inicio y fin del rango; ambos días se incluyen completos."],
  },
  {
    version: "1.38.11",
    fecha: "2026-10-16",
    cambios: [
      "Erogaciones: el número de transferencia ya no se rellena con el texto EC-.",
      "Documentos por pagar: filtro de estado (Todos, Pendientes, Pagados) recordado por usuario.",
    ],
  },
  {
    version: "1.38.10",
    fecha: "2026-10-16",
    cambios: [
      "Soporte de ícono de pantalla de inicio en iOS: nuevo apple-touch-icon de 180×180 y metadatos apple-mobile-web-app en la raíz de la aplicación.",
      "Los enlaces de ícono ya no usan el atributo sizes, que hacía que Safari ocultara el ícono en pestañas.",
    ],
  },
  {
    version: "1.38.9",
    fecha: "2026-10-11",
    cambios: [
      "API: la versión del ensamblado (AssemblyVersion/FileVersion) queda sincronizada con la versión de la aplicación, para que /api/salud informe la versión correcta.",
    ],
  },
  {
    version: "1.38.8",
    fecha: "2026-10-11",
    cambios: [
      "Conciliación de erogaciones: «Sin documento» y la columna del listado usan la descripción del movimiento del estado de cuenta; la referencia se reserva para el número de transferencia.",
    ],
  },
  {
    version: "1.38.7",
    fecha: "2026-10-11",
    cambios: [
      "Erogaciones: la acción «Sin documento» de la conciliación precarga el proveedor con la descripción del movimiento del estado de cuenta.",
    ],
  },
  {
    version: "1.38.6",
    fecha: "2026-10-11",
    cambios: [
      "Erogaciones: al elegir un documento por pagar, su descripción aparece debajo del campo Proveedor.",
    ],
  },
  {
    version: "1.38.5",
    fecha: "2026-10-11",
    cambios: [
      "Conciliación de erogaciones: acción «Sin documento» que abre la pantalla de nueva erogación con los datos del movimiento bancario ya cargados.",
    ],
  },
  {
    version: "1.38.4",
    fecha: "2026-10-11",
    cambios: [
      "Conciliaciones: la caja de búsqueda del documento se despliega con el mismo ancho del selector, en lugar de un tamaño fijo.",
    ],
  },
  {
    version: "1.38.3",
    fecha: "2026-10-11",
    cambios: [
      "Conciliaciones de pagos recibidos y erogaciones: el documento se elige con una caja de búsqueda (por número, cliente o proveedor), además de la lista.",
    ],
  },
  {
    version: "1.38.2",
    fecha: "2026-10-11",
    cambios: [
      "Erogaciones: búsqueda del documento por pagar por identificación, nombre del proveedor o número.",
      "Erogaciones: conciliación con estado de cuenta bancario para pagos emitidos, con sugerencia por monto y botón Aplicar.",
    ],
  },
  {
    version: "1.38.1",
    fecha: "2026-10-11",
    cambios: [
      "Recuperación de contraseña desde la pantalla de ingreso: se envía una contraseña temporal al correo registrado del usuario.",
      "Requiere el servidor de correo configurado en Parámetros; la solicitud queda anotada en la bitácora.",
    ],
  },
  {
    version: "1.38.0",
    fecha: "2026-10-10",
    cambios: [
      "Pagos recibidos: conciliación con estado de cuenta bancario, sugerencia de factura por monto y botón Aplicar.",
      "Depósitos en otra moneda (p. ej. colones contra factura en dólares) calculan automáticamente el tipo de cambio.",
    ],
  },
  {
    version: "1.37.9",
    fecha: "2026-09-23",
    cambios: [
      "Nuevo privilegio por usuario Modificar catálogos, que solo un administrador habilita.",
      "El script database/07_permisos_usuario.sql agrega la columna EditarCatalogos (la API también la crea al iniciar).",
    ],
  },
  {
    version: "1.37.8",
    fecha: "2026-09-23",
    cambios: [
      "Nuevo permiso por usuario para ver el Tablero; si está desactivado, la aplicación abre la primera opción permitida.",
      "La tarjeta Disponible en bancos muestra el consolidado en USD (USD + CRC al tipo de cambio).",
      "El script database/07_permisos_usuario.sql agrega la columna VerTablero (la API también la crea al iniciar).",
    ],
  },
  {
    version: "1.37.7",
    fecha: "2026-09-23",
    cambios: [
      "Nuevo orden de tarjetas en el tablero: Disponible en bancos, Pedidos (por facturar), Por cobrar (USD), Contratos (del mes), Proyectado consolidado, Cobrado del periodo (mes) y Erogaciones (mes).",
      "Nuevas tarjetas de Pedidos por facturar y Contratos del mes; el cobrado y las erogaciones del tablero corresponden siempre al mes.",
    ],
  },
  {
    version: "1.37.6",
    fecha: "2026-09-23",
    cambios: [
      "Pagos recibidos permite mostrar facturas pagadas y registrar el ingreso en el banco sin modificar el saldo ni el estado de la factura.",
      "Nuevo script database/17_pago_factura_pagada.sql para distinguir los pagos que son solo movimientos bancarios.",
    ],
  },
  {
    version: "1.37.5",
    fecha: "2026-09-23",
    cambios: [
      "El menú lateral muestra el estado de la licencia y su fecha de vencimiento cuando aplica.",
    ],
  },
  {
    version: "1.37.4",
    fecha: "2026-09-23",
    cambios: [
      "Saldos por banco: las transferencias se pueden editar con el nuevo privilegio por usuario Editar transferencias, que solo un administrador habilita.",
      "El script database/07_permisos_usuario.sql agrega la columna EditarTransferencias (la API también la crea al iniciar).",
    ],
  },
  {
    version: "1.37.3",
    fecha: "2026-09-23",
    cambios: [
      "Erogaciones: nueva casilla Mostrar facturas en estado pagado; permite registrar el pago de un documento ya pagado en el sistema externo sin cambiar su estado.",
    ],
  },
  {
    version: "1.37.2",
    fecha: "2026-09-17",
    cambios: [
      "Los errores HTML de IIS ahora muestran instrucciones claras para el usuario y un detalle técnico breve para el administrador.",
    ],
  },
  {
    version: "1.37.1",
    fecha: "2026-09-17",
    cambios: [
      "El botón Nueva transferencia aparece arriba, justo debajo de las tarjetas de saldo.",
    ],
  },
  {
    version: "1.37.0",
    fecha: "2026-09-17",
    cambios: [
      "Saldos por banco permite registrar transferencias de fondos entre cuentas, de la misma o de distinta compañía.",
      "Nueva columna Transferencias en los saldos por banco: rebaja la cuenta de origen y suma la de destino.",
      "Nuevo script database/16_transferencias.sql con la tabla de transferencias.",
      "En modo demostración, el botón Salir regresa directo a la pantalla de ingreso.",
    ],
  },
  {
    version: "1.36.19",
    fecha: "2026-09-15",
    cambios: [
      "Se eliminó la opción Licencias del menú; la emisión ya no se realiza desde esta aplicación.",
      "La tarjeta Licencia del sistema aparece al inicio de Parámetros.",
      "Nuevo script database/15_parametro_valor_max.sql para guardar la llave pública completa.",
    ],
  },
  {
    version: "1.36.18",
    fecha: "2026-09-15",
    cambios: [
      "La llave pública de licencias se registra desde Parámetros, sin editar archivos de configuración.",
    ],
  },
  {
    version: "1.36.17",
    fecha: "2026-09-15",
    cambios: [
      "El ícono de Aplix se publica desde una dirección estable y compatible con la subcarpeta /cashflow.",
    ],
  },
  {
    version: "1.36.16",
    fecha: "2026-09-15",
    cambios: [
      "La compilación sincroniza la ruta /cashflow entre Vite y el servidor Node para servir correctamente todos los archivos CSS y JavaScript.",
    ],
  },
  {
    version: "1.36.15",
    fecha: "2026-09-15",
    cambios: [
      "La publicación incluye una hoja de estilos estable y verifica automáticamente que exista antes de desplegar.",
    ],
  },
  {
    version: "1.36.14",
    fecha: "2026-09-15",
    cambios: [
      "Guía de publicación en subcarpeta: cómo hacer que los estilos e imágenes carguen en /cashflow.",
    ],
  },
  {
    version: "1.36.13",
    fecha: "2026-09-15",
    cambios: [
      "El logo se incluye dentro de la publicación y ya no depende del dominio de Lovable.",
    ],
  },
  {
    version: "1.36.12",
    fecha: "2026-09-15",
    cambios: [
      "Se puede publicar la aplicación dentro de una subcarpeta del sitio (por ejemplo /cashflow) definiendo APP_BASE_PATH al compilar.",
    ],
  },
  {
    version: "1.36.11",
    fecha: "2026-09-15",
    cambios: [
      "Reporte de documentos y Comparativo anual: sin rebajar, los totales suman solo facturas (FAC); DEV y NC nunca se suman.",
    ],
  },
  {
    version: "1.36.10",
    fecha: "2026-09-15",
    cambios: [
      "Contratos: el filtro por estado ahora ofrece 'Activo' y 'Diferente de Activo', y cada línea muestra su estado real.",
    ],
  },
  {
    version: "1.36.9",
    fecha: "2026-09-15",
    cambios: [
      "Los errores de envío de correo se explican en lenguaje sencillo, con los pasos a seguir.",
      "El detalle técnico (servidor, puerto, usuario, código SMTP) queda plegado y se puede copiar.",
    ],
  },
  {
    version: "1.36.8",
    fecha: "2026-09-15",
    cambios: [
      "El estado de cuenta se puede enviar a varios correos separados por punto y coma.",
      "Nuevo campo de mensaje adicional (hasta 300 caracteres) que se incluye en el correo.",
      "Los contratos trasladados al histórico desaparecen de la lista para todos los usuarios.",
    ],
  },
  {
    version: "1.36.7",
    fecha: "2026-09-12",
    cambios: [
      "Las llaves de licencia se entregan en una sola línea, con botón para copiarlas.",
      "El sistema acepta las llaves con o sin saltos de línea, para evitar errores al configurarlas.",
    ],
  },

  {
    version: "1.36.6",
    fecha: "2026-09-12",
    cambios: [
      "El servidor de producción ahora deja registrado el motivo cuando la API no logra iniciar.",
      "Guía de instalación ampliada con las causas del error 500.30 y cómo resolverlas.",
    ],
  },
  {
    version: "1.36.5",
    fecha: "2026-09-12",
    cambios: [
      "En teléfono y tablet aparece un botón de menú que despliega el menú lateral completo.",
      "La barra superior se adapta mejor a pantallas pequeñas.",
    ],
  },
  {
    version: "1.36.4",
    fecha: "2026-09-12",
    cambios: [
      "Se corrige el error al trasladar o archivar contratos del mes: la bitácora usaba un tipo de operación no permitido.",
    ],
  },
  {
    version: "1.36.3",
    fecha: "2026-09-12",
    cambios: [
      "Los contratos del mes marcados como pagados ya no suman en el saldo proyectado del tablero ni del consolidado.",
      "Nuevo botón Trasladar en contratos por facturar del mes: mueve al histórico las líneas marcadas como pagadas.",
      "Nuevo permiso por usuario 'Trasladar contratos pagados al histórico', configurable desde la ficha del usuario.",
    ],
  },
  {
    version: "1.36.2",
    fecha: "2026-09-12",
    cambios: [
      "Administración muestra la entrada Licencias solo para administradores en la instalación propia.",
      "Nuevo parámetro 'Instalación en equipo del cliente', guardado en la base de datos, que oculta la emisión de licencias.",
    ],
  },
  {
    version: "1.36.1",
    fecha: "2026-09-12",
    cambios: [
      "Contratos por facturar del mes: las facturas asociadas y las marcas de pagado ya no se pierden al recargar, sin importar cuántas líneas se marquen.",
      "Si una preferencia no se puede guardar, ahora se avisa en pantalla en lugar de descartarse en silencio.",
    ],
  },
  {
    version: "1.36.0",
    fecha: "2026-09-12",
    cambios: [
      "Licenciamiento: archivo de licencia firmado por cliente, con vencimiento, compañías, usuarios permitidos y huella del servidor.",
      "Parámetros muestra el estado de la licencia, la huella del servidor y permite cargar el archivo .lic.",
      "Nueva pantalla interna de emisión de licencias con historial y generación del par de llaves.",
      "Aviso anticipado antes del vencimiento y bloqueo del sistema al agotarse el periodo de gracia.",
    ],
  },

  {
    version: "1.35.5",
    fecha: "2026-09-11",
    cambios: [
      "Reporte de documentos: nueva casilla en Documentos y en Comparativo anual para elegir entre monto neto (rebajando DEV y NC) o monto bruto.",
    ],
  },
  {
    version: "1.35.4",
    fecha: "2026-09-11",
    cambios: [
      "Reporte de documentos: al cambiar de pestaña se conserva la fuente externa seleccionada en Comparativo anual.",
    ],
  },
  {
    version: "1.35.3",
    fecha: "2026-09-11",
    cambios: [
      "Reporte de documentos: tanto Documentos como Comparativo anual obtienen la información exclusivamente de la tabla FACTURA, en las dos fuentes externas.",
    ],
  },
  {
    version: "1.35.2",
    fecha: "2026-09-11",
    cambios: [
      "Reporte de documentos: los totales del tab Documentos ahora son netos (FAC menos DEV y NC), coincidiendo con el Comparativo anual.",
    ],
  },
  {
    version: "1.35.1",
    fecha: "2026-09-11",
    cambios: [
      "Documentos y Comparativo anual usan exactamente la misma lista de documentos (DOCUMENTOS_CC con histórico de FACTURA), por lo que los totales de un mismo periodo coinciden.",
    ],
  },
  {
    version: "1.35.0",
    fecha: "2026-09-11",
    cambios: [
      "Parámetros: la conexión externa se llama Fuente externa y se agregó una segunda conexión con las mismas credenciales.",
      "Reporte de documentos: en Comparativo anual se puede elegir cuál de las dos fuentes externas provee los datos del año anterior.",
    ],
  },
  {
    version: "1.34.6",
    fecha: "2026-09-11",
    cambios: [
      "Comparativo anual del Reporte de documentos usa exclusivamente la tabla FACTURA como origen de datos.",
    ],
  },
  {
    version: "1.34.5",
    fecha: "2026-09-11",
    cambios: [
      "Parámetros: la primera tarjeta ahora muestra la versión de la aplicación y la versión de la API.",
    ],
  },
  {
    version: "1.34.4",
    fecha: "2026-09-11",
    cambios: [
      "El histórico del Reporte de documentos conserva facturas con numeración reutilizada entre distintos periodos.",
      "El aviso del Comparativo anual identifica la versión mínima de API y aclara que aplica a los filtros seleccionados.",
    ],
  },
  {
    version: "1.34.3",
    fecha: "2026-09-11",
    cambios: [
      "Comparativo anual: la tabla FACTURA es ahora la fuente principal del histórico para mostrar el mismo periodo del año anterior.",
      "DOCUMENTOS_CC completa el saldo y vencimiento sin reemplazar la fecha histórica de la factura; también se evitan duplicados.",
    ],
  },
  {
    version: "1.34.2",
    fecha: "2026-09-11",
    cambios: [
      "La selección de factura asociada ahora permite buscar por número y muestra un campo más ancho.",
      "Las columnas de todos los listados se pueden ajustar arrastrando su borde derecho.",
    ],
  },
  {
    version: "1.34.1",
    fecha: "2026-09-11",
    cambios: [
      "Contratos por facturar del mes: nuevo filtro 'Factura asociada' para ver todas, solo las que tienen factura o solo las que no.",
      "El filtro se guarda como preferencia del usuario y se aplica también a la exportación a Excel.",
    ],
  },
  {
    version: "1.34.0",
    fecha: "2026-09-11",
    cambios: [
      "Contratos por facturar del mes: nueva columna con la factura asociada, sugerida automáticamente y editable desde una lista.",
      "Nuevo privilegio por usuario para cambiar la factura asociada; el administrador siempre puede hacerlo.",
      "La factura asociada también se incluye en la exportación a Excel.",
    ],
  },
  {
    version: "1.33.6",
    fecha: "2026-09-11",
    cambios: [
      "Si la base de datos no permite crear la tabla de configuración de correo, ahora se explica el motivo real en lugar de 'Invalid object name'.",
      "La creación automática también agrega el esquema flujo cuando falta.",
    ],
  },
  {
    version: "1.33.5",
    fecha: "2026-09-11",
    cambios: [
      "La tabla de configuración de correo se crea sola si la base viene de una versión anterior.",
      "La actualización automática del esquema ahora aplica cada cambio por separado para que un fallo no bloquee los demás.",
    ],
  },
  {
    version: "1.33.4",
    fecha: "2026-09-11",
    cambios: [
      "El pie del estado de cuenta en PDF ahora indica 'Generado el (fecha/hora). Departamento de Contabilidad.'",
    ],
  },
  {
    version: "1.33.3",
    fecha: "2026-09-11",
    cambios: [
      "El envío del estado de cuenta pide el nombre de la persona a quien se dirige el correo.",
      "El cuerpo del correo va firmado por Administración Aplix (Theronix, S. A.).",
    ],
  },
  {
    version: "1.33.2",
    fecha: "2026-09-11",
    cambios: [
      "Corregido el error al enviar el estado de cuenta por correo: el registro en bitácora usaba una operación no permitida.",
    ],
  },
  {
    version: "1.33.1",
    fecha: "2026-09-11",
    cambios: [
      "El estado de cuenta en PDF muestra 'Theronix, S. A.' como nombre de la empresa emisora.",
      "Al final del estado de cuenta se incluyen los datos de las cuentas bancarias de Theronix (BAC y Promerica, en USD y CRC).",
    ],
  },
  {
    version: "1.33.0",
    fecha: "2026-09-11",
    cambios: [
      "Facturas por cobrar: nuevo botón 'Envío de estados de cuenta' con selección de cliente y correo del destinatario.",
      "El estado de cuenta se genera en PDF con el logo de Aplix, el cliente, la fecha de emisión y el desglose de facturas.",
      "El PDF puede descargarse o enviarse por el servidor de correo configurado; cada envío queda en bitácora.",
    ],
  },
  {
    version: "1.32.1",
    fecha: "2026-09-11",
    cambios: [
      "Parámetros: nueva sección Servidor de correo (SMTP) para el envío de estados de cuenta, con contraseña cifrada y bitácora.",
      "Botón de correo de prueba para confirmar la configuración antes de usarla.",
      "Nueva tabla flujo.ConfiguracionCorreo (script 13_correo_smtp.sql) creada automáticamente al iniciar la API.",
      "Mensaje guiado cuando Microsoft 365 rechaza la autenticación SMTP (error 535 / 5.7.139).",
    ],
  },
  {
    version: "1.31.3",
    fecha: "2026-09-11",
    cambios: [
      "Reporte de documentos: el histórico se completa con la tabla de facturas cuando cuentas por cobrar ya no conserva los documentos cancelados de periodos anteriores.",
      "El comparativo anual vuelve a mostrar el mismo periodo del año pasado.",
    ],
  },
  {
    version: "1.31.2",
    fecha: "2026-09-11",
    cambios: [
      "Comparativo anual: aviso cuando el origen de datos no entrega documentos del periodo del año anterior.",
      "Datos de demostración con documentos del año anterior para validar la comparación.",
    ],
  },
  {
    version: "1.31.1",
    fecha: "2026-09-11",
    cambios: [
      "El histórico de contratos por facturar se guarda en una tabla propia (flujo.ContratoMesHistorico) en lugar de una preferencia, para mantener el rendimiento.",
      "Nuevo script 12_contratos_mes_historico.sql y creación automática de la tabla al iniciar la API.",
    ],
  },
  {

    version: "1.31.0",
    fecha: "2026-09-11",
    cambios: [
      "Nuevo parámetro para limpiar los contratos del mes al cambio de mes, archivando el mes anterior en un histórico.",
      "Nueva subsección 'Histórico de contratos por facturar' con exportación a Excel.",
    ],
  },
  {
    version: "1.30.7",
    fecha: "2026-09-11",
    cambios: [
      "Los contratos del mes marcados como pagados dejan de sumar en las tarjetas de totales por facturar.",
    ],
  },
  {
    version: "1.30.6",
    fecha: "2026-09-11",
    cambios: [
      "Los contratos por facturar del mes se revisan contra las facturas registradas y la línea se resalta en verde cuando hay coincidencia.",
      "La situación y la exportación a Excel muestran el número de la factura encontrada.",
    ],
  },
  {
    version: "1.30.5",
    fecha: "2026-09-11",
    cambios: [
      "La generación automática de pedidos desde contratos ya no se ejecuta cuando los contratos o los pedidos provienen de la fuente externa.",
      "Si el número de pedido ya existe en la base, se omite en silencio en lugar de mostrar el error de clave duplicada.",
    ],
  },
  {
    version: "1.30.4",
    fecha: "2026-09-11",
    cambios: [
      "En la pantalla de inicio de sesión se muestra, junto a la versión de la aplicación, la versión de la API leída desde /api/salud.",
    ],
  },
  {
    version: "1.30.3",
    fecha: "2026-09-10",
    cambios: [
      "Filtros «Pagados» y «Pendientes» en la subsección de contratos por facturar este mes.",
      "Ambos filtros se guardan como preferencia del usuario y afectan la tabla y la exportación a Excel.",
    ],
  },
  {
    version: "1.30.2",
    fecha: "2026-09-10",
    cambios: [
      "Nuevo interruptor «Pagado» por línea en los contratos por facturar del mes, como marca histórica del usuario.",
      "La marca no genera facturas ni afecta la proyección y se incluye en la exportación a Excel.",
    ],
  },
  {
    version: "1.30.1",
    fecha: "2026-09-10",
    cambios: [
      "Nuevo privilegio individual, administrado por usuarios administradores, para editar erogaciones existentes.",
      "La edición permite actualizar todos los datos de la erogación, ajusta el documento por pagar asociado y registra el cambio en la bitácora.",
    ],
  },
  {
    version: "1.30.0",
    fecha: "2026-09-10",
    cambios: [
      "Nuevo parámetro de administrador: «Usar datos de contratos de fuente externa», con la misma conexión de pedidos y facturas.",
      "Con la fuente externa activa, los contratos recurrentes se leen de SoftlandERP y cada línea permite ver su detalle (artículos, cantidades y montos).",
      "Se conservan los datos locales, el modo demostración, los filtros, los totales y la exportación a Excel.",
      "Nuevo botón «Actualizar» en Contratos para releer la información sin recargar la página.",
    ],
  },
  {
    version: "1.22.10",
    fecha: "2026-09-10",
    cambios: [
      "La conexión externa ahora se prueba antes de guardarse y muestra el error real si las credenciales o la comunicación con SQL Server fallan.",
      "La API evita conservar una contraseña cifrada con una llave anterior y la publicación ya no sobrescribe appsettings.Production.json.",
    ],
  },
  {
    version: "1.22.9",
    fecha: "2026-09-10",
    cambios: [
      "Reporte de documentos: los filtros (cliente, número, tipo, moneda y periodo) ahora son compartidos entre la pestaña Documentos y el Comparativo anual.",
      "Comparativo anual: el periodo anterior es exactamente el mismo rango del filtro vigente, restándole un año (con ajuste para el 29 de febrero).",
      "El periodo «Acumulado del año a la fecha» se limita hasta hoy para que la comparación sea equivalente.",
    ],
  },
  {
    version: "1.22.8",
    fecha: "2026-09-10",
    cambios: [
      "Reporte de documentos y Comparativo anual: ahora se incluyen las notas de crédito (NC) además de FAC y DEV; las NC restan en los totales netos.",
      "Comparativo anual: el grid y la exportación muestran el detalle del año anterior según el filtro seleccionado.",
    ],
  },
  {
    version: "1.22.7",
    fecha: "2026-09-10",
    cambios: [
      "Comparativo anual: los totales de la tarjeta ahora son el monto neto (facturas FAC menos devoluciones DEV) y se agrega una leyenda explicativa.",
    ],
  },
  {
    version: "1.22.6",
    fecha: "2026-09-10",
    cambios: [
      "Comparativo anual: la tarjeta muestra el comparativo en moneda local (CRC), en dólares (USD) y un consolidado con selector de moneda al tipo de cambio vigente.",
    ],
  },
  {
    version: "1.22.5",
    fecha: "2026-09-10",
    cambios: [
      "Comparativo anual: la tabla y la exportación a Excel ahora incluyen los documentos del año actual y del año anterior, con una columna Periodo que identifica cada grupo.",
    ],
  },
  {
    version: "1.22.4",
    fecha: "2026-09-10",
    cambios: [
      "Reporte de documentos: se corrige la moneda de los documentos del origen externo; ahora se reconocen todas las formas en que SoftlandERP identifica dólares y colones.",
    ],
  },
  {
    version: "1.22.3",
    fecha: "2026-09-10",
    cambios: [
      "Despliegue en Windows: fuera del entorno de Lovable la compilación siempre genera un servidor Node autónomo (ya no un paquete de Cloudflare Workers), sin depender de variables de entorno.",
      "Nuevo comando npm run build:node que compila y verifica automáticamente el resultado antes de publicar en IIS.",
    ],
  },
  {
    version: "1.22.2",
    fecha: "2026-09-10",
    cambios: [
      "Comparativo anual: cuando se usa un rango de fechas, el periodo anterior es exactamente el mismo rango del año anterior; toda la vista compara año actual contra año anterior.",
    ],
  },
  {
    version: "1.22.1",
    fecha: "2026-09-10",
    cambios: [
      "Comparativo anual: ahora compara el año en curso a la fecha de hoy contra el mismo periodo del año anterior (opción predeterminada) y el mes en curso a hoy contra su equivalente del año anterior.",
    ],
  },
  {
    version: "1.22.0",
    fecha: "2026-09-10",
    cambios: [
      "Reporte de documentos: nueva vista 'Comparativo anual' con los mismos filtros, periodo anterior por defecto (mes o acumulado a la fecha), tarjeta de año actual contra año anterior y gráfico por tipo de documento (FAC y DEV).",
    ],
  },
  {
    version: "1.21.3",
    fecha: "2026-09-10",
    cambios: [
      "Parámetros: el interruptor de documentos por cobrar ahora se etiqueta 'Usar datos para reporte de documentos de fuente externa'.",
    ],
  },
  {
    version: "1.21.2",
    fecha: "2026-09-10",
    cambios: [
      "El Reporte de documentos abre con el acumulado del año, para que no aparezca vacío cuando no hay documentos del mes en curso.",
    ],
  },
  {
    version: "1.21.1",
    fecha: "2026-09-10",
    cambios: [
      "La sección se llama ahora 'Reporte de documentos'.",
      "El filtro de fechas pasó a ser un selector: Este mes, Acumulado del año a la fecha o Rango de fechas.",
    ],
  },
  {
    version: "1.21.0",
    fecha: "2026-09-10",
    cambios: [
      "Nueva sección Operación → Documentos por cobrar con los documentos de cliente tipo FAC y DEV, sin los anulados.",
      "Filtros por cliente, número de documento, tipo, moneda y rango de fechas, con selector de filas, encabezado fijo y totales.",
      "Botón 'Actualizar' y exportación a Excel; puede leerse del sistema externo (DOCUMENTOS_CC) o del registro interno.",
      "Nuevo parámetro de administrador 'Usar datos de documentos por cobrar de fuente externa', auditado en la bitácora.",
    ],
  },
  {
    version: "1.20.6",
    fecha: "2026-09-10",
    cambios: [
      "La sesión se mantiene al refrescar el navegador mientras el acceso siga vigente.",
      "Nuevo botón 'Actualizar' en Pedidos, Facturas por cobrar y Documentos por pagar para releer los datos del origen sin recargar la página.",
      "La vigilancia de conexión ya no cierra la sesión ante un corte momentáneo del servidor.",
    ],
  },
  {
    version: "1.20.5",
    fecha: "2026-09-10",
    cambios: ["Bump de versión para control de la publicación en el servidor de producción."],
  },
  {
    version: "1.20.4",
    fecha: "2026-09-09",
    cambios: [
      "Facturas por cobrar: nueva columna 'Creación' con la fecha en que se registró la factura.",
      "Contratos por facturar este mes: nueva columna 'Creación' con la fecha en que se creó el contrato.",
      "Base de datos: la tabla flujo.Contrato ahora guarda la fecha de creación (CreadoEn); la API la agrega automáticamente en bases existentes.",
    ],
  },
  {
    version: "1.20.3",
    fecha: "2026-09-09",
    cambios: [
      "SoftlandERP: mensaje claro cuando la clave guardada no se puede descifrar porque cambió la llave de seguridad; basta volver a guardarla en Parámetros.",
    ],
  },
  {
    version: "1.20.2",
    fecha: "2026-09-09",
    cambios: [
      "Despliegue en Windows: la compilación ahora respeta NITRO_PRESET=node-server y genera un servidor Node autónomo para IIS.",
    ],
  },
  {
    version: "1.20.1",
    fecha: "2026-09-09",
    cambios: [
      "Documentos por pagar: filtros separados para proveedor y número de documento, permitiendo buscar por uno u otro criterio de forma independiente.",
    ],
  },
  {
    version: "1.20.0",
    fecha: "2026-09-09",
    cambios: [
      "Nueva sección Operación → Documentos por pagar con los documentos de proveedores pendientes de pago.",
      "Filtros por proveedor o número de documento y por periodo (este mes, todos o rango de fechas), con totales USD, CRC y consolidado.",
      "Nuevo parámetro de administrador para leer los documentos pendientes de pago desde la fuente externa (DOCUMENTOS_CP), con la misma conexión de pedidos y facturas.",
      "Las erogaciones pueden asociarse a un documento por pagar y rebajan su saldo; también pueden registrarse sin documento.",
    ],
  },
  {
    version: "1.19.11",
    fecha: "2026-09-09",
    cambios: [
      "Contratos recurrentes: nueva sección con los totales por periodicidad (mensual, bimestral, trimestral, semestral y anual) según los filtros aplicados.",
    ],
  },
  {
    version: "1.19.10",
    fecha: "2026-09-09",
    cambios: [
      "Nuevo parámetro por usuario: cantidad de filas visibles en tablas (10, 20, 50 o 100).",
      "Selector de filas en Parámetros (valor global) y en cada tabla del sistema.",
      "Encabezado fijo y scroll agregados también en Bancos y Bitácora.",
    ],
  },
  {
    version: "1.19.9",
    fecha: "2026-09-09",
    cambios: [
      "Erogaciones: filtro por proveedor y selector de periodo (este mes, todos los registros o rango de fechas).",
      "Erogaciones: encabezado fijo y scroll con capacidad para ver unas 20 líneas.",
      "Pagos recibidos: filtro por cliente o número de factura.",
      "Contratos: encabezado fijo confirmado en las dos listas.",
    ],
  },
  {
    version: "1.19.8",
    fecha: "2026-09-09",
    cambios: [
      "Contratos recurrentes: filtro por cliente o número de contrato y por rango de fechas de próxima facturación.",
      "La tabla de contratos recurrentes fija el encabezado y tiene scroll vertical.",
      "Nuevos totales por facturar en dólares, en colones y el equivalente consolidado en dólares.",
    ],
  },
  {

    version: "1.19.7",
    fecha: "2026-09-09",
    cambios: [
      "Contratos por facturar este mes: cada línea permite editar el contrato (cliente, periodicidad, próxima facturación, moneda y monto) o eliminarlo (solo administradores).",
    ],
  },
  {
    version: "1.19.6",
    fecha: "2026-09-09",
    cambios: [
      "Contratos: nueva subsección 'Contratos por facturar este mes', generada al primer ingreso de cada mes, con filtros por cliente o número de contrato y rango de fechas que se recuerdan por usuario.",
      "Saldo consolidado: nueva tarjeta y línea de desglose con los contratos por facturar del mes; los contratos que ya tienen pedido o factura no se cuentan dos veces.",
      "Funciona igual con datos locales y con origen externo (SoftlandERP). Script database/08_preferencias_usuario.sql; la API actualiza la base automáticamente.",
    ],
  },
  {
    version: "1.19.5",
    fecha: "2026-09-09",
    cambios: [
      "Pedidos pendientes: nuevo filtro por número de pedido o nombre de cliente, y rango de fechas (inicio y fin) sobre la fecha de creación.",
    ],
  },
  {
    version: "1.19.4",
    fecha: "2026-09-09",
    cambios: [
      "Pagos recibidos: nuevo filtro por rango de fechas (inicio y fin) para limitar los registros mostrados y los totales calculados.",
    ],
  },
  {
    version: "1.19.3",
    fecha: "2026-09-09",
    cambios: [
      "Permisos por usuario: el administrador decide, con un interruptor por opción, si cada usuario ve Saldo por banco, Saldo consolidado, Erogaciones, Proyección de cobros y Catálogos.",
      "Las opciones no permitidas desaparecen del menú y no pueden abrirse por dirección directa.",
      "Los cambios de permisos quedan registrados en la bitácora (script database/07_permisos_usuario.sql; la API actualiza la base automáticamente).",
    ],
  },
  {
    version: "1.19.2",
    fecha: "2026-09-09",
    cambios: [
      "Bump de versión para control de la publicación en el servidor de producción.",
    ],
  },
  {
    version: "1.19.1",
    fecha: "2026-09-09",
    cambios: [
      "Pagos recibidos: la tabla ahora tiene scroll vertical con los encabezados de columna fijos al navegar la lista.",
    ],
  },
  {
    version: "1.19.0",
    fecha: "2026-09-09",
    cambios: [
      "Las facturas de SoftlandERP muestran el saldo real de cuentas por cobrar (DOCUMENTOS_CC), incluidos los pagos parciales.",
      "Una factura se considera cobrada cuando su saldo en cuentas por cobrar es cero o el documento está anulado.",
      "La fecha de vencimiento se toma de cuentas por cobrar cuando el ERP la registra.",
      "Probar conexión informa cuántos documentos de cuentas por cobrar tienen saldo pendiente.",
    ],
  },
  {
    version: "1.18.2",
    fecha: "2026-09-08",
    cambios: [
      "Saldo consolidado: nuevo desglose del saldo proyectado (bancos, facturas pendientes y pedidos pendientes) en pantalla y en el PDF.",
    ],
  },
  {
    version: "1.18.1",
    fecha: "2026-09-08",
    cambios: [
      "Facturas por cobrar: encabezados de columna fijos confirmados al hacer scroll.",
      "Pedidos pendientes: la tabla ahora tiene scroll vertical con los encabezados de columna fijos.",
    ],
  },
  {
    version: "1.18.0",
    fecha: "2026-09-08",
    cambios: [
      "Facturas por cobrar: la tabla de facturas ahora tiene scroll vertical con los encabezados de columna fijos al navegar la lista.",
    ],
  },
  {
    version: "1.17.0",
    fecha: "2026-09-08",
    cambios: [
      "Saldo consolidado: nuevo saldo proyectado total en dólares que suma los pedidos pendientes del origen seleccionado y las facturas pendientes de pago.",
      "Las facturas ya cobradas en el sistema de origen se excluyen de las cuentas por cobrar.",
    ],
  },
  {
    version: "1.16.5",
    fecha: "2026-09-08",
    cambios: [
      "Corrección automática de direcciones relativas de la API para evitar rutas como /usuarios/api/usuarios.",
      "El sitio IIS ahora dirige las solicitudes /api al servicio .NET antes de procesar las páginas web.",
    ],
  },
  {
    version: "1.16.4",
    fecha: "2026-09-08",
    cambios: [
      "Los errores de conexión muestran método, dirección solicitada y final, servidor, tipo de respuesta, versión de API e identificador de seguimiento.",
      "Las rutas desconocidas de la API responden en JSON para distinguir errores de la aplicación de errores generados por IIS.",
    ],
  },
  {
    version: "1.16.3",
    fecha: "2026-09-08",
    cambios: [
      "La verificación de conexión ahora muestra la versión exacta de la API publicada y confirma la disponibilidad de la creación de usuarios.",
    ],
  },
  {
    version: "1.16.2",
    fecha: "2026-09-08",
    cambios: [
      "Corrección del error 404 en formato HTML al crear usuarios desde el servidor publicado: la API ya no deja que IIS sustituya sus respuestas por páginas de error.",
    ],
  },
  {
    version: "1.16.1",
    fecha: "2026-09-08",
    cambios: [
      "Corrección: los datos de facturas, pagos, contratos, bancos, usuarios y bitácora vuelven a leerse correctamente desde SQL Server en el servidor de producción.",
    ],
  },
  {
    version: "1.16.0",
    fecha: "2026-09-08",
    cambios: [
      "Bump de versión para validar la publicación correcta en el servidor de producción.",
    ],
  },
  {
    version: "1.15.0",
    fecha: "2026-09-08",
    cambios: [
      "Saldos por banco: el perfil Administrador puede editar el saldo inicial en USD y CRC de cada cuenta.",
      "Todo cambio de saldo queda registrado en la bitácora con el usuario, la fecha y los valores aplicados.",
    ],
  },
  {
    version: "1.14.0",
    fecha: "2026-09-07",
    cambios: [
      "La aplicación siempre inicia en la pantalla de inicio de sesión, con SQL Server como opción principal.",
      "Nuevo interruptor de Modo demostración en el inicio de sesión.",
      "Si se pierde la conexión con el servidor, la sesión se cierra y se regresa al inicio de sesión.",
      "Los errores de conexión a SQL Server ahora indican la causa exacta y el código de error.",
    ],
  },
  {
    version: "1.13.3",
    fecha: "2026-09-05",
    cambios: [
      "Saldos por banco: se eliminan las pestañas de moneda; ahora se muestran las cuentas en USD arriba y las de CRC abajo, cada bloque con su total y exportación a Excel.",
      "Facturas por cobrar: el filtro de Estado se recuerda por usuario.",
    ],
  },
  {
    version: "1.13.2",
    fecha: "2026-09-05",
    cambios: [
      "Registro de pagos: el mensaje de confirmación se muestra solo cuando SQL Server confirma el guardado; si falla, el diálogo permanece abierto con el error.",
      "El banco receptor se limita a las cuentas activas de la compañía de la factura, para que el pago se refleje en Saldo por banco.",
    ],
  },
  {
    version: "1.13.1",
    fecha: "2026-09-06",
    cambios: [
      "El campo Monto en el registro de pagos ahora usa formato numérico (miles y decimales) sin mostrar el símbolo de moneda.",
      "El valor sugerido del pago se mantiene como número y se formatea al perder el foco o al abrir el diálogo.",
      "Corregido: ahora se pueden registrar pagos sobre facturas leídas de SoftlandERP (se guardan con el número de factura externa).",
    ],
  },
  {
    version: "1.13.0",
    fecha: "2026-09-05",
    cambios: [
      "Nuevo parámetro \"Usar datos de facturas de fuente externa\": con SoftlandERP, las facturas se leen de FACTURA y FACTURA_LINEA (vigentes, no anuladas) con la misma conexión de pedidos.",
      "Detalle de líneas de cada factura de SoftlandERP desde la pantalla de Facturas.",
      "Corregido el error al consultar las líneas de un pedido de SoftlandERP.",
    ],
  },
  {
    version: "1.12.0",
    fecha: "2026-09-05",
    cambios: [
      "Integración con SoftlandERP: con la fuente externa activa, los pedidos se leen de las tablas PEDIDO y PEDIDO_LINEA (estado Normal).",
      "Credenciales de SoftlandERP (servidor, base, esquema/compañía, usuario y clave cifrada) se administran en Parámetros con prueba de conexión.",
      "Al facturar un pedido de SoftlandERP, su estado pasa de N a F en el ERP y queda en bitácora. Detalle de líneas disponible en Pedidos.",
    ],
  },
  {
    version: "1.11.0",
    fecha: "2026-09-05",
    cambios: [
      "Nuevo subparámetro 'Fuente de pedidos' (SoftlandERP) que se habilita al activar los pedidos de fuente externa.",
      "Se guarda en flujo.Parametro (clave pedidosFuenteOrigen) con registro en bitácora; solo el administrador lo modifica.",
    ],
  },
  {
    version: "1.10.0",
    fecha: "2026-09-05",
    cambios: [
      "Nueva tabla flujo.Parametro para parámetros generales persistidos en base de datos.",
      "El parámetro 'Usar datos de pedidos de fuente externa' se guarda en SQL Server y queda en bitácora.",
      "La API crea la tabla y el parámetro automáticamente al iniciar (script 06_parametros_generales.sql).",
    ],
  },
  {
    version: "1.9.0",
    fecha: "2026-09-01",
    cambios: [
      "Eliminar facturas, pagos, erogaciones, contratos y pedidos es privilegio exclusivo del perfil administrador.",
      "La API rechaza cualquier eliminación transaccional realizada por perfiles de registro o consulta.",
      "Se agregó la acción de eliminar en Contratos y Pedidos para administradores.",
    ],
  },
  {
    version: "1.8.0",
    fecha: "2026-09-01",
    cambios: [
      "El pie del menú lateral muestra el usuario, su perfil y la compañía de la sesión activa.",
      "En modo conectado a SQL Server se muestra el usuario real de la sesión (sin selector de demostración).",
      "Si la sesión expira o se pierde la conexión, el sistema solicita nuevamente el inicio de sesión.",
    ],
  },
  {
    version: "1.7.0",
    fecha: "2026-09-01",
    cambios: [
      "Mantenimiento completo de usuarios: crear, editar y eliminar (con validación de integridad referencial).",
      "Activación e inactivación de usuarios y asignación de los perfiles administrador, registro y consulta.",
      "La edición se realiza en una pantalla independiente al seleccionar el usuario de la lista.",
    ],
  },
  {
    version: "1.6.0",
    fecha: "2026-09-01",
    cambios: [
      "Al cerrar sesión en el modo conectado a SQL Server se muestra una página de finalización de sesión.",
      "El token de acceso se descarta y se ofrece volver a iniciar sesión.",
    ],
  },
  {
    version: "1.5.0",
    fecha: "2026-08-31",
    cambios: [
      "Los pedidos se pueden crear manualmente o a partir de un contrato activo.",
      "Al cargar el sistema se generan los pedidos de contratos cuya fecha de facturación venció.",
      "La próxima facturación del contrato avanza según su periodicidad.",
    ],
  },
  {
    version: "1.4.0",
    fecha: "2026-08-31",
    cambios: [
      "Tipo de cambio como parámetro persistente en SQL Server con motivo del cambio.",
      "Bitácora del parámetro visible en la pantalla de Tipo de cambio.",
      "Script database/05_parametros.sql con la columna Nota y la vista de valor vigente.",
    ],
  },

  {
    version: "1.3.0",
    fecha: "2026-08-31",
    cambios: [
      "Control de versiones visible en el menú lateral.",
      "Las facturas se pueden generar desde un pedido existente.",
      "Estados de pedido simplificados: Pendiente, Facturado y Anulado.",
    ],
  },
  {
    version: "1.2.0",
    fecha: "2026-08-30",
    cambios: [
      "Conexión con API .NET y SQL Server.",
      "Pantalla de acceso e indicador de conexión.",
    ],
  },
  {
    version: "1.1.0",
    fecha: "2026-08-29",
    cambios: [
      "Bitácora, exportaciones a Excel/PDF y carga inicial desde Excel.",
      "Proyección de cobros, contratos, pedidos y saldo consolidado.",
    ],
  },
  {
    version: "1.0.0",
    fecha: "2026-08-29",
    cambios: ["Versión inicial: facturas, pagos, erogaciones y saldos por banco."],
  },
];

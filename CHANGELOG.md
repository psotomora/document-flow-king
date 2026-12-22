# Historial de cambios

## 2.3.8 - 2026-12-22

- Erogaciones: nuevo filtro Banco con opción «Todos los bancos»; conserva la selección por usuario y se combina con los filtros existentes.
- La lista, los totales USD/CRC y la exportación Excel siguen el banco seleccionado.
- Producción: actualizar solo la aplicación web. Sin cambios en API, SQL ni agente.

## 2.3.7 - 2026-12-21

- Nuevo privilegio «Editar pagos recibidos» después de «Ajustar proyección de gastos»; Superadmin siempre lo tiene y administradores pueden habilitarlo para sí mismos y otros usuarios de su empresa.
- Edición de pagos y depósitos existentes, conservando la factura y la aplicación original; guardado y auditoría transaccionales, permiso actual validado por el servidor y bancos limitados a la compañía original. Registro y eliminación conservan sus reglas.
- Producción: actualizar web 2.3.7 y API 2.0.7. SQL 34 se aplica automáticamente al reiniciar la API; sin cambios en el agente.

## 2.3.6 - 2026-12-19

- Documentos por pagar: interruptor «Pagado sin movimiento» que cambia el estado sin solicitar datos ni generar erogaciones, movimientos bancarios o escrituras en Softland. Al apagarlo se restaura el saldo pendiente.
- El botón «Marcar pagado» conserva el registro con cuenta bancaria y transferencia. El interruptor no permite modificar ni eliminar una erogación vinculada, también protegido en la API.
- Producción: actualizar aplicación web 2.3.6 y API 2.0.6. Sin scripts SQL nuevos ni cambios en el agente.

## 2.3.5 - 2026-12-19

- El pie del panel izquierdo muestra la versión web y la versión real de la API conectada, sin la fecha. Si la API no responde con su versión, indica «API no disponible».
- Producción: actualizar solo la aplicación web. Sin cambios en API, SQL ni agente.

## 2.3.4 - 2026-12-19

- Modo agente: la validación de documentos por pagar repetidos compara por código de proveedor y no por nombre. Dos códigos con el mismo nombre y consecutivo ya no rechazan toda la instantánea (lo que dejaba la réplica sin documentos nuevos).
- Producción: actualizar API 2.0.5; aplicación web 2.3.4 opcional. Sin scripts SQL ni cambios en el agente.

## 2.3.3 - 2026-12-19

- Documentos por pagar (Softland): la consulta de DOCUMENTOS_CP deja de exigir proveedor con ACTIVO = S; toda obligación con saldo y no anulada se muestra, aunque el proveedor esté inactivo o falte en el catálogo. Facturas por cobrar conserva el filtro de clientes activos.
- La fecha vacía de Softland (1980-01-01) en FECHA_ANUL ya no se interpreta como anulación.
- Modo agente: se combinan los documentos por pagar de todas las compañías sincronizadas, igual que facturas y contratos.
- El identificador de cada documento incluye compañía, tipo, número y proveedor, para que consecutivos repetidos entre proveedores o compañías no se confundan al listar ni al registrar el pago.
- Producción: actualizar API 2.0.4 y Agente 1.38.78 (compañías en modo agente); aplicación web 2.3.3 opcional. Sin scripts SQL.

## 2.3.2 - 2026-12-19

- Facturas por cobrar: mensaje sugerido de Parámetros editable hasta 4000 caracteres con contador; se envía como cuerpo completo sin duplicar la plantilla ni modificar lo guardado.
- Copia (CC) opcional: varias direcciones por coma o punto y coma, validadas en la web y API, incluidas en el correo y la bitácora.
- API 2.0.3 conserva compatibilidad con el mensaje adicional de versiones anteriores y rechaza mensajes que excedan 4000 caracteres sin recortarlos.
- Producción: actualizar aplicación web 2.3.2 y API 2.0.3. Sin scripts SQL ni cambios en el agente.

## 2.3.1 - 2026-12-16

- Proyección de gastos: «Cobertura de gastos por mes» aplica el disponible del escenario (saldo en bancos, o saldo más ingresos proyectados) a los gastos mes a mes; 100 % mientras alcanza, la parte cubierta en el mes en que se agota y 0 % después.
- La tarjeta de cobertura cambia con el selector: «Cobertura solo con bancos» o «Cobertura con ingresos proyectados», con los meses que alcanza y el mes en que se agota.
- El gráfico de ingresos, gastos y posición usa una escala a la derecha para el saldo, de modo que las barras mensuales se lean bien.
- Producción: solo aplicación web; sin cambios en API, SQL ni agente.

## 2.3.0 - 2026-12-16

- Proyección de gastos: nueva tarjeta «Saldo proyectado» junto a «Saldo en bancos», con el mismo cálculo del Tablero y de Saldo consolidado (bancos + facturas por cobrar + pedidos pendientes + contratos del mes).
- Nuevo selector de escenario «Solo bancos» / «Con ingresos proyectados», recordado por usuario. En «Solo bancos» la tarjeta final, los gráficos y la tabla de posición muestran únicamente el consumo del saldo en bancos; la cobertura mensual pasa a ser el saldo inicial del mes sobre sus gastos.
- Producción: solo aplicación web; sin cambios en API, SQL ni agente.

## 2.2.2 - 2026-12-16

- Proyección de gastos: se conserva el gráfico de ingresos, gastos y posición acumulada, y el de rubros con mayor gasto se reemplaza por «Cobertura de gastos por mes»: ingresos del mes como porcentaje de sus gastos, en verde desde 100 % y en rojo por debajo, con línea de referencia y el conteo de meses cubiertos.
- Ambos gráficos ocupan la misma medida dentro de la tarjeta (mitad y mitad; uno debajo del otro en pantallas angostas).
- Producción: solo aplicación web; sin cambios en API, SQL ni agente.

## 2.2.1 - 2026-12-16

- Los gráficos se trasladan del Tablero a Proyección de gastos, en una tarjeta debajo de los indicadores que se contrae y expande con preferencia recordada por usuario. El Tablero vuelve a su diseño anterior.
- Izquierda: ingresos, gastos y posición acumulada de cada mes visible. Derecha: los cinco rubros con mayor gasto y su porcentaje. Usan el selector de meses (◄ ► Hoy) y la moneda de la pantalla, con los mismos valores de las tablas.
- Producción: solo aplicación web; sin cambios en API, SQL ni agente.

## 2.2.0 - 2026-12-16

- Tablero: tarjeta «Movimiento del periodo» debajo de los indicadores, en dos columnas. Izquierda: ingresos, erogaciones y flujo neto por día, semana o mes según la amplitud del rango. Derecha: facturado contra cobrado o los cinco clientes con más cobros y su concentración.
- Los gráficos siguen el selector de fechas (Hoy, Última semana, Último mes, Al día de hoy o rango), la moneda del tablero y la compañía activa; periodo y vista se recuerdan por usuario.
- Producción: solo aplicación web; sin cambios en API, SQL ni agente.

## 2.1.7 - 2026-12-16

- Proyección de gastos recuerda por usuario el mes seleccionado al navegar y volver a ingresar; una URL con período explícito conserva prioridad. Hoy vuelve al mes en curso y mantiene la ventana móvil.
- Producción: solo aplicación web; sin cambios en API, SQL ni agente.

## 2.1.6 - 2026-12-16

- API 2.0.2: excepción de sesión única para usuarios activos con SuperAdministrador en SQL; permite tokens concurrentes con contraseña o Passkey sin desplazar el primer ingreso. El permiso se verifica en cada petición, no desde el token.
- Los demás usuarios conservan el rechazo del segundo ingreso; retirar el permiso o desactivar el usuario elimina la excepción. Salir no interrumpe los otros equipos del Superadmin.
- Producción: actualizar solo API y reiniciar el servicio; web opcional para mostrar historial. Sin scripts SQL nuevos ni cambios en el agente.

## 2.1.5 - 2026-12-16

- Gastos por rubro: nombres alineados a la izquierda junto al control de puntos; se conservan los botones de edición y eliminación, sin cambiar el orden ni los montos.
- Producción: solo aplicación web; sin cambios en API, SQL ni agente.

## 2.1.4 - 2026-12-16

- API 2.0.1: la validación de empresa propaga la transacción activa a todas sus consultas al ajustar montos, editar o eliminar rubros. Conserva el aislamiento entre empresas y evita el error ExecuteScalar por transacción no asignada.
- Producción: actualizar solo API; web 2.1.4 opcional para mostrar el historial. Sin scripts SQL nuevos ni cambios en el agente.

## 2.1.3 - 2026-12-16

- Posición proyectada se puede contraer conservando Concepto, Saldo sin ingresos y Posición acumulada. Gastos por rubro conserva Rubro y Total de gastos al contraerse. Cada sección recuerda su preferencia por usuario de manera independiente; expandir restaura todo el detalle sin alterar cálculos ni montos.
- Producción: solo aplicación web; sin cambios en API, SQL ni agente.

## 2.1.2 - 2026-12-16

- Gastos por rubro: orden alfabético A–Z o manual mediante puntos junto a cada nombre; arrastre y opciones para mover arriba, abajo, al inicio o al final, también con teclado y teléfono. Orden recordado por usuario, sin modificar montos.
- Producción: solo aplicación web; sin cambios en API, SQL ni agente.

## 2.1.1 - 2026-12-16

- Subir plantilla de gastos: selector amigable en español con icono, nombre del archivo seleccionado y opción de arrastrar y soltar. Se conserva la lectura e importación existente.
- Producción: solo aplicación web; sin cambios en API, SQL ni agente.

## 2.1.0 - 2026-12-15

- Proyección de gastos pasa a ser un flujo móvil. La ventana de 12 meses arranca en el mes en curso y rueda sola al cambiar de mes; los controles **Mes anterior**, **Mes siguiente** y **Hoy** permiten moverla (hasta 36 meses atrás y 48 adelante).
- Al adelantar la ventana, el saldo inicial del primer mes es la posición proyectada desde hoy, porque el cálculo siempre parte del saldo actual en bancos. Los meses ya transcurridos muestran solo el presupuesto, sin proyección.
- Meses nuevos: un mes posterior al último presupuestado de un rubro repite ese último monto, en cursiva y señalado como estimado, hasta que se ajuste o se suba otra plantilla. No se guarda en la base de datos.
- Plantilla de Excel: las celdas vacías de un rubro con montos se guardan en cero, para que un gasto puntual (por ejemplo aguinaldos) no se repita como estimado. La plantilla descargada trae lo que muestra la pantalla.
- Producción: solo aplicación web; sin cambios en API, SQL ni agente.

## 2.0.0 - 2026-12-15

- Nueva pantalla **Proyección → Proyección de gastos**. Presenta la posición de los próximos 12 meses en dos pasos: primero los gastos presupuestados contra el saldo actual en bancos (con los meses de cobertura) y luego la misma proyección sumando los ingresos esperados, hasta el neto mensual y la posición acumulada.
- Los ingresos se toman automáticamente del sistema: facturas con saldo en el mes de su vencimiento (lo vencido cae en el mes en curso), pedidos pendientes según fecha más plazo y contratos activos según su periodicidad; el mes en curso reutiliza los contratos por facturar ya depurados para no contar dos veces. No se usa la hoja de ingresos del Excel.
- Gastos por rubro y mes: carga desde plantilla de Excel (hoja «Gastos», concepto en la primera columna y un mes por columna; omite totales y títulos), descarga de plantilla, alta, edición y eliminación de rubros, y ajuste de montos preguntando si aplica solo al mes o al mes y los siguientes hasta el final del horizonte.
- Selector de moneda USD/CRC con USD por defecto, recordado por usuario; la conversión usa el último tipo de cambio registrado.
- Nuevo privilegio por usuario «Ajustar proyección de gastos» (los administradores siempre pueden). La pantalla comparte el permiso de visibilidad de Proyección.
- API 2.0.0: nuevas operaciones `/api/proyeccion-gastos` con validación, aislamiento por empresa y bitácora. SQL 33 (tablas `flujo.GastoRubro` y `flujo.GastoMensual`, columna `EditarProyeccionGastos`) viaja incrustado y se aplica solo al iniciar la API.
- Producción: actualizar aplicación web y API; sin scripts SQL manuales ni cambios en el agente.

## 1.38.106 - 2026-12-14

- Parámetros: la pestaña General pasa al inicio y se abre por defecto. Solo web.

## 1.38.105 - 2026-12-14

- SQL 32: las instrucciones que usan las columnas nuevas se ejecutan con SQL dinámico, evitando «Invalid column name 'MonedaDestino'» al arrancar la API 1.38.95. Solo API.

## 1.38.104 - 2026-12-14

- Parámetros queda organizado en las pestañas Conexión, Seguridad, Integración, Notificaciones y General; la pestaña seleccionada se conserva en la URL y los enlaces existentes siguen funcionando.
- Conexión reúne el agente y las conexiones directas. General conserva Presentación de tablas y Tipo de cambio. Se retira el acceso a Carga inicial y la bitácora duplicada, pues Bitácora ya tiene su propia pantalla.
- Notificaciones incorpora una plantilla por empresa para el asunto y mensaje de estados de cuenta, con vista previa y variables `{{cliente}}`, `{{contacto}}`, `{{compania}}` y `{{fecha}}`; el mensaje adicional del envío se conserva.
- API 1.38.94 aplica la plantilla de la empresa al enviar el PDF, codifica el contenido como texto seguro y admite hasta 4000 caracteres en el cuerpo. Los avisos de correo señalan la nueva ubicación.
- En modo demostración, las mutaciones usan el almacenamiento local elegido al ingresar en vez de intentar contactar la API; esto permite comprobar el guardado de la plantilla sin servidor.
- Verificación: 148 pruebas web y 6 pruebas de plantilla de API pasan; API compila sin advertencias y navegador comprueba pestañas, guardado, persistencia al cambiar de sección y móvil a 390 px con servicios auxiliares controlados. No se envió un correo real ni se comprobó en producción.
- Producción: actualizar aplicación web y API; no requiere scripts SQL nuevos ni actualización del agente.

## 1.38.103 - 2026-12-14

- Saldo proyectado consolidado: nueva tarjeta «Saldo proyectado total (CRC)» junto al total USD, multiplicado por el último tipo de cambio de referencia registrado.
- La tarjeta indica la referencia utilizada; sin tipo de cambio válido muestra un aviso en lugar de un importe ficticio. Los cálculos existentes y la exportación no cambian.
- Producción: actualizar solo la aplicación web; sin API, agente ni scripts SQL.

## 1.38.102 - 2026-12-14

- Movimientos bancarios muestra cada transferencia como débito de origen y crédito de destino, con referencia, contraparte y comentarios.
- Los filtros de compañía, banco, moneda, tipo y fechas se aplican a cada lado; los totales incluyen el crédito convertido y conservan las transferencias históricas sin conversión.
- Las transferencias se identifican como tales, sin sugerir pagos de facturas o documentos.
- Producción: actualizar solo la aplicación web; sin API, agente ni scripts SQL.

## 1.38.101 - 2026-12-14

- Depósitos: la referencia permite como máximo 80 caracteres, según la capacidad existente, y muestra el límite y contador antes de guardar.
- El registro de pagos usa la misma protección. Todas las entradas de pagos validan el límite antes de enviar y la API 1.38.93 lo comprueba antes de guardar pagos o importar un lote, sin recortar referencias existentes.
- Producción: actualizar aplicación web y API; sin scripts SQL nuevos ni actualización del agente.

## 1.38.100 - 2026-12-14

- Transferencias entre bancos: se puede seleccionar la misma cuenta como origen y destino cuando se convierte entre USD y CRC; la misma cuenta con igual moneda sigue rechazada.
- El formulario incorpora moneda de destino, tipo de cambio de referencia obligatorio y monto de destino calculado. USD → CRC multiplica y CRC → USD divide, con redondeo a centavos.
- Saldos, historial y exportación usan la moneda y el monto convertido del destino; las transferencias históricas conservan su comportamiento. Cancelar y reabrir el formulario ya no conserva datos de la operación anterior.
- API 1.38.92 valida las mismas reglas. SQL 32 agrega moneda destino y tipo de cambio, y se aplica automáticamente al iniciar la API; no se ejecuta manualmente ni se actualiza el agente.
- Producción: actualizar aplicación web y API.

## 1.38.99 - 2026-12-04

- Llaves de acceso: las nuevas llaves se identifican en el dispositivo como «correo · Cash Flow» y «nombre · Cash Flow», igual que la distinción por sistema incorporada en CRM+. Las llaves existentes conservan su nombre y no requieren volver a registrarse.
- Producción: actualizar solo la API 1.38.91; sin cambios funcionales en la web, el agente ni scripts SQL.

## 1.38.98 - 2026-12-03

- Passkeys: corregido el rechazo «No se pudo verificar la llave de acceso» al crear la llave. La verificación del dispositivo era correcta, pero el contador de la llave se enviaba a SQL Server como entero sin signo (tipo que SQL Server no admite) y el error quedaba oculto tras el mensaje genérico. Ahora se guarda como BIGINT, igual que CRM+.
- Como en CRM+, solo una verificación criptográfica fallida muestra el mensaje genérico; cualquier otro error muestra su causa y queda registrado en el log de la API con el número de seguimiento.
- Producción: solo API 1.38.90. Sin SQL ni cambios en la web o el agente.

## 1.38.97 - 2026-12-03

- Parámetros incorpora la tarjeta **Seguridad** con el interruptor **Permitir ingreso con Passkeys**, por empresa y editable únicamente por Administradores y Súper Administradores; la API valida perfil y valores.
- Cada usuario puede registrar, nombrar, consultar y eliminar sus llaves tras confirmar la contraseña actual. El ingreso ofrece **Ingresar con llave de acceso** cuando la función está habilitada y el navegador es compatible.
- API 1.38.89 con WebAuthn/FIDO2: HTTPS y dominio vinculados, desafíos de un solo uso con vencimiento, contadores, límite de intentos, usuarios activos, bloqueo de empresa y sesión única conservados.
- Las actualizaciones SQL desde `31_passkeys.sql` viajan incrustadas en la API, se aplican en orden una sola vez al iniciar, usan bloqueo contra ejecuciones simultáneas y detienen el arranque si fallan. No se ejecuta SQL manual en una actualización normal.
- Producción: actualizar web y API; SQL 31 se aplica automáticamente al iniciar la API. Sin cambios en el agente.

## 1.38.96 - 2026-12-01

- Saldos por banco: las tarjetas son más compactas y las cuentas con saldo 0 ya no se muestran.

## 1.38.95 - 2026-12-01

- La API puede instalarse y actualizarse como servicio de Windows `FlujoEfectivoApi` con NSSM, escuchando localmente en el puerto 5080; IIS conserva el proxy `/api`.
- El paquete de API incluye scripts de migración desde IIS y actualización con detención, copia segura, arranque y comprobación de salud; conserva `appsettings*.json`, `web.config` y registros.
- API 1.38.88. Preparar el paquete no altera producción: la migración solo ocurre al ejecutar el script en el servidor. Sin SQL ni cambios funcionales en la web.

## 1.38.94 - 2026-11-30

- Pagos recibidos: botón Depósito que registra un crédito a una cuenta bancaria sin factura asociada.
- Pagos recibidos (debajo de los totales) y Erogaciones (antes de Conciliar estado de cuenta): tarjetas con el saldo disponible por banco y sus créditos, débitos y transferencias.
- API 1.38.87; sin SQL.

## 1.38.93 - 2026-11-30

- Registro de pagos recibidos de facturas Softland: se busca la factura primero en la réplica del agente y luego en las conexiones directas 1 y 2, evitando el error «La factura indicada no existe en SoftlandERP».
- API 1.38.86; sin SQL.

## 1.38.92 - 2026-11-21

- Movimientos registrados: filtro de Tipo con selección múltiple de créditos y débitos, persistido por usuario y aplicado a la tabla y sus totales.
- Columna Coincidencias sugeridas: documentos de proveedores con saldo y moneda coincidentes en la misma compañía; pagos recibidos del mismo banco, moneda, monto y mes. Distingue documentos vinculados y pagos registrados de sugerencias; no modifica registros ni aplica pagos.
- Solo aplicación web; sin API, agente ni SQL.

## 1.38.91 - 2026-11-21

- Movimientos bancarios: los filtros de banco, moneda y fechas se trasladan dentro de la tarjeta Movimientos registrados, junto a los totales y la tabla.
- Solo web; sin API, agente ni SQL.

## 1.38.90 - 2026-11-21

- Nueva pantalla Información → Movimientos bancarios: cobros y erogaciones filtrados por banco, moneda y fechas, con totales.
- Las cargas de estado de cuenta (cobros y erogaciones) se trasladan a esta pantalla en tarjetas contraíbles; Pagos recibidos y Erogaciones muestran un acceso directo.
- Solo web; sin API, agente ni SQL.

## 1.38.89 - 2026-11-12

- API 1.38.85: mueve la protección de erogaciones vinculadas al endpoint de eliminación y retira la referencia a una variable inexistente del marcado de facturas saldadas.
- Auditoría de reversión: usa el valor no nulo del ID vinculado y admite número de documento ausente sin advertencias de nulabilidad.
- Actualizar solo la API; web opcional para mostrar versión, sin cambios de agente ni SQL nuevo. El pago vinculado sigue requiriendo SQL 30 si aún no se aplicó.

## 1.38.88 - 2026-11-12

- Documentos por pagar: registrar saldo completo con cuenta bancaria activa de la misma compañía, transferencia obligatoria y fecha; crea una erogación vinculada sin modificar el ERP.
- Edición sin duplicar erogación; reversión conjunta exclusiva del administrador, auditoría y guardado transaccional. Marcas antiguas no generan movimientos retroactivos: solicitan los datos al guardar.
- Actualizar aplicación web y API 1.38.84; ejecutar SQL 30 después del 27. Sin cambios de agente.

## 1.38.87 - 2026-11-11

- Facturas por cobrar y documentos por pagar: solo se incluyen clientes y proveedores existentes con ACTIVO = 'S' en el esquema de la compañía consultada; cualquier otro valor queda excluido. Conserva la compatibilidad de fuentes sin tabla de clientes/proveedores y no modifica el histórico de documentos ni el ERP.
- API 1.38.83 y Agente 1.38.77 comparten el filtro. Actualizar API y, donde se utilice, agente y sincronizar nuevamente todas las compañías; web solo para mostrar la versión. Sin scripts SQL nuevos.

## 1.38.86 - 2026-11-11

- Contratos del mes: columna con pagos sugeridos por compañía, cliente, moneda y mes; factura asociada o suma equivalente, detalles de referencias y marca manual de pagado con confirmación.
- Primera tarjeta de Contratos: facturación prevista del próximo mes, importes USD/CRC y desglose por recurrencia. Respeta la compañía seleccionada sin aplicar filtros del mes actual. Solo web; sin API, agente ni SQL.

## 1.38.85 - 2026-11-11

- Corrige compilación del agente: la configuración Softland por inquilino pasa a un archivo solo de la API. API 1.38.82 y Agente 1.38.76; sin SQL.

## 1.38.84 - 2026-11-10

- Facturas por cobrar y documentos por pagar excluyen clientes y proveedores marcados inactivos (ACTIVO = 'N') en Softland. API 1.38.81 y Agente 1.38.75; sin SQL.

## 1.38.83 - 2026-11-10
- Tablero: «Saldo proyectado (USD)» como primera tarjeta, con el mismo monto de «Saldo proyectado consolidado». Solo web.

## 1.38.82 - 2026-11-07
- Conciliaciones: «Ref. en uso» compara por raíz de referencia e incluye registros con sufijo (-2, -3…).

## 1.38.81 - 2026-11-07
- Erogaciones: referencia repetida permitida con aviso y sufijo sugerido (-2, -3…). Actualizar web + SQL 29.

## 1.38.80 - 2026-11-07
- Pagos recibidos: «Enviar informe» por correo (HTML con filtros y columnas visibles, destinatarios por coma, comentarios al final). Actualizar web y API.

## 1.38.79 - 2026-11-06
- Facturas por cobrar: marca «Saldada / N/C (Cash Flow)» (SQL 28). Actualizar web y API.

## 1.38.78 - 2026-11-04
- Conciliaciones de pagos recibidos y emitidos: aviso «Ref. en uso» en la línea cuando la referencia ya está registrada (ignora espacios, guiones y mayúsculas; mínimo 4 caracteres).
- «Sin documento»: el diálogo sugiere el banco, compañía y moneda de la conciliación y agrega «Omitir» si la referencia ya existe. Solo web.

## 1.38.77 - 2026-11-04
- Documentos por pagar: marca «Pagado (Cash Flow)» (fecha y nota) guardada en `flujo.DocumentoPagarMarca` sin escribir en el ERP; saldo en 0 en pendientes y totales. Requiere `database/27_marca_pago_documentos.sql`.

## 1.38.76 - 2026-11-04
- Conciliación: el indicador «Previo» busca solo en el mismo mes calendario y elimina registros repetidos en el tooltip.

## 1.38.75
- Conciliación de estados de cuenta (pagos recibidos y emitidos): columna «Previo» con ícono cuando ya existe un movimiento registrado del mismo banco, moneda y monto dentro de ±15 días; el tooltip muestra monto, fecha y descripción.

## 1.38.74 — 2026-11-04
- API y agente 1.38.74: se retiran AssemblyVersion y FileVersion fijos; el SDK .NET los deriva de Version para que salud, encabezados, diagnóstico y ZIP coincidan.
- Pruebas de regresión verifican la fuente única de versión de cada componente.
- Producción: actualizar API y agente conservando su configuración; web solo para mostrar la nueva versión. Sin scripts SQL.

## 1.38.73 — 2026-11-04
- Empresas cliente vuelven a ver Conexión 1 y Conexión 2 en Parámetros; guardan sin prueba directa desde la nube.
- Botón «Probar conexión» delegado al agente local, con estado en proceso (azul), fallida (rojo) o exitosa (verde).
- Sin falso aviso de credenciales en modo agente. API y agente 1.38.73.

## 1.38.72 — 2026-11-04
- Grupos del menú lateral colapsables, colapsados la primera vez y recordados por usuario.

## 1.38.71 — 2026-11-04
- Pantalla propia de Licencia en Administración (retirada de Parámetros); el estado de licencia del pie del menú la abre.
- «Cerrar sesión» se mueve al pie del menú lateral, como en NotifyHub y e-Invoice.

## 1.38.70 — 2026-11-04
- Sesión única por usuario: el segundo ingreso con credenciales en uso se rechaza con un diálogo; la sesión se libera al salir o tras 3 minutos sin actividad. Script `database/26_sesion_unica.sql`.

## 1.38.69 — 2026-11-04
- Empresas: campo «Compañías contratadas» y columna con registradas / cupo (vacío = sin límite). No permite un cupo menor a las compañías ya registradas.
- Catálogos: indicador «N de M compañías contratadas»; el botón «Nueva compañía» se deshabilita al llegar al cupo. La API rechaza la creación aunque se intente directamente.
- Nuevo script `database/25_cupo_companias.sql`: agrega `MaxCompanias`; las empresas secundarias existentes reciben como cupo las compañías que ya tienen. La principal queda sin límite.
- Producción: actualizar web y API (API 1.38.69) y ejecutar el script SQL 25.

## 1.38.68 — 2026-11-04
- `package:api` toma la versión de FlujoEfectivo.Api.csproj: `cashflow-api-1.38.64.zip`.
- `package:agente` toma la versión de AplixCashFlowAgente.csproj: `cashflow-agente-1.38.57.zip`.
- Ambos rechazan versiones ausentes o inválidas antes de compilar, sin recurrir a la versión web; se conservan el contenido y las exclusiones de los paquetes.
- Producción: no requiere actualizar API, agente ni SQL. Solo web si se desea mostrar la versión 1.38.68; actualizar los scripts locales antes del siguiente empaquetado.

## 1.38.67 — 2026-11-04
- Catálogos: columna ID y botón para copiar el número de compañía del agente.
- Parámetros → Agente local: bloque JSON copiable con todas las compañías visibles de la empresa y esquemas editables; el código es una propuesta que debe confirmarse contra Softland.
- El bloque reemplaza únicamente Companias dentro de Agente; no contiene ni sobrescribe tokens, direcciones o credenciales SQL. Datos inválidos y listas vacías no se exportan.
- Producción: actualizar solo aplicación web (`npm run package:node`); sin cambios en API, agente ni scripts SQL.

## 1.38.66 — 2026-11-04
- Parámetros: ambas conexiones directas a Softland se ocultan para empresas secundarias según la empresa de la sesión, no el perfil ni la compañía seleccionada; el agente sigue disponible.
- La instalación principal conserva las conexiones directas; no se muestran mientras se identifica la empresa. Se conservan las configuraciones guardadas y el funcionamiento de la API.
- Producción: actualizar solo aplicación web (`npm run package:node`); sin cambios en API, agente ni scripts SQL.

## 1.38.65 — 2026-11-04
- Conexión: barra superior y Parámetros usan la misma consulta por usuario y la misma verificación del agente, incluyendo lecturas ERP más recientes, fallos y vencimiento de cinco minutos.
- Actualizar en Parámetros refresca también el indicador superior; un fallo al consultar la sincronización no descarta un diagnóstico disponible del agente.
- Producción: actualizar solo aplicación web; sin cambios en API, agente ni scripts SQL.

## 1.38.64 — 2026-11-04
- Catálogos: creación y edición de compañías con código y razón social; se asignan a la empresa del usuario actual, sin SQL manual.
- API: permiso de catálogos, aislamiento en alta y edición, validación de longitudes y código único; guardado y bitácora en una transacción. No permite reasignar una compañía a otra empresa.
- Producción: actualizar aplicación web y API; sin scripts SQL nuevos ni cambios en el agente (requiere los scripts 23 y 24 existentes).

## 1.38.63 — 2026-11-04
- Barra superior: estado del agente visible para empresas secundarias aunque sus compañías no tengan conexión asociada.

## 1.38.62 — 2026-11-04
- Agente local: selección automática de compañía y aviso rojo con la causa real (sin compañías o compañía sin asociar).

## 1.38.61 — 2026-11-04
- Token del agente: registrar «Modificación», operación admitida por CK_Bitacora_Operacion, y conservar el detalle de la generación sin guardar el token en la bitácora.
- Ambas rutas de generación guardan hash y auditoría en una misma transacción; un fallo revierte el cambio y conserva el token anterior.
- Corregidas también las operaciones de bitácora de creación de administrador y asignación/retiro de Súper Administrador.
- Producción: solo API (`npm run package:api`), sin SQL ni agente nuevos. La web solo cambia la versión.

## 1.38.60 — 2026-11-04
- Fase 5 (paso 3): se habilita el ingreso de empresas secundarias.
- Separados por empresa: parámetros generales, configuración de correo, conexión a Softland, token/estado del agente, conexiones y sincronización ERP, histórico de contratos y bitácora.
- Licencia y tipo de cambio: solo la instalación principal puede modificarlos.
- Producción: solo API (sin SQL nuevo; requiere los scripts 23 y 24 ya ejecutados). La web solo cambia la versión.

## 1.38.59 - 2026-11-04

- Modo Agente: la leyenda superior usa las verificaciones de lectura de la compañía cuando son posteriores al diagnóstico general. Conserva el vencimiento de cinco minutos, el estado desconectado y los fallos de otras lecturas; el latido nunca implica conexión exitosa al ERP.
- Actualizar solo aplicación web; API, agente y SQL sin cambios.

## 1.38.58 - 2026-11-04

- API: comprobar soporte de documentos por pagar antes de iniciar la transacción y reutilizar el resultado durante el guardado; elimina el ExecuteScalar sin transacción que causaba HTTP 500 en `/api/public/agente/documentos`.
- Barra superior: indicador por compañía de Modo Agente o Conexión directa, verde tras conexión verificada y rojo ante fallo o verificación vencida. En modo Agente muestra la última verificación de Softland, independiente de la recepción de documentos; el latido por sí solo no implica éxito.
- Actualizar aplicación web y API; agente y SQL sin cambios.

## 1.38.57 - 2026-11-03

- Réplica por agente: `DOCUMENTOS_CC` se cruza con `OUTER APPLY TOP 1` para no duplicar facturas; unicidad de documentos por pagar por proveedor + tipo + número; mensajes de rechazo indican el documento; el agente imprime el cuerpo de los rechazos HTTP. Agente 1.38.57.

## 1.38.56 - 2026-11-03

- Fase 5 (paso 2a): script `24_aislamiento_datos_inquilino.sql` asigna cada compañía a una empresa (las existentes a `principal`). `GET /api/estado` devuelve solo compañías, bancos, documentos y usuarios de la empresa del usuario, y la API rechaza (403) cualquier alta o cambio que apunte a una compañía o banco de otra empresa. El ingreso de empresas secundarias sigue bloqueado hasta acotar parámetros, correo y fuentes externas.

## 1.38.55 - 2026-11-03

- Parámetros → Agente local: generar/regenerar el token queda reservado al Súper Administrador (validado también en `POST /api/agente/token`, con bitácora). Los administradores conservan el semáforo, diagnóstico y modo de conexión.

## 1.38.54 - 2026-11-03

- Usuarios: casilla «Súper Administrador de Aplix» (solo visible para Súper Administradores) que asigna o retira el permiso sin SQL; exige perfil Administrador y no permite retirárselo a uno mismo. Nuevos endpoints `/api/inquilinos/usuarios/{id}/super-administrador`.

## 1.38.53 - 2026-11-03
- Fase 5 (paso 1): empresas (inquilinos) con cupo de usuarios (`MaxUsuarios`), vencimiento, contacto y suspensión, gestionados por el Súper Administrador en la nueva pantalla **Empresas**; token del agente por empresa y creación de su primer administrador.
- La API rechaza crear o activar usuarios por encima del cupo de la empresa; la principal sigue rigiéndose por la licencia .lic. Usuarios y perfiles muestra «Licencias: X de Y usuarios utilizados».
- Empresas suspendidas o vencidas no ingresan y su agente queda rechazado. Por aislamiento, las empresas nuevas aún no ingresan hasta acotar los datos por empresa (paso 2).
- Ejecutar SQL `23_saas_multi_inquilino.sql` y actualizar **aplicación web y API**; agente sin cambios.

## 1.38.52 - 2026-11-03
- Opción A: el selector global de compañía solo aparece cuando hay varias compañías disponibles. Con una sola, el menú muestra su nombre y no se aplica un filtro global oculto; se conserva la preferencia del usuario para cuando vuelvan a existir varias.
- Actualizar **solo aplicación web**; API, agente y scripts SQL sin cambios.

## 1.38.51 - 2026-11-03
- Fase 3: Documentos por pagar (DOCUMENTOS_CP) se replican por el agente en las compañías en modo Agente, con la misma consulta, mapeo e IDs del modo directo; leyenda y «Sincronizar ahora» en Documentos por pagar.
- Ejecutar SQL `22_replica_documentos_pagar.sql` y actualizar **aplicación web, API y agente**.

## 1.38.50 - 2026-11-03
- Fase 3: Facturas (con saldo de cuentas por cobrar) y Contratos se replican por el agente en las compañías en modo Agente, usando la misma consulta y mapeo del modo directo y los mismos IDs, por lo que pagos, conciliación y la coincidencia de contratos del mes no cambian.
- Detalle replicado: todas las líneas de contratos; líneas de facturas pendientes y de los últimos 12 meses.
- Leyenda de sincronización y botón «Sincronizar ahora» en Contratos; Facturas por cobrar y Contratos solicitan sincronización al agente.
- Documentos por cobrar (comparativo anual) y por pagar siguen en conexión directa.
- Ejecutar SQL `21_replica_documentos.sql` y actualizar **aplicación web, API y agente**.

## 1.38.49 - 2026-11-03
- Paquete del agente: ejecutable único (PublishSingleFile) con scripts .bat de servicio, prueba en consola y LEAME; sin cientos de DLL.

## 1.38.48 — 2026-11-03
- Fase 3 piloto de Pedidos: modo directo/agente por compañía, intervalo, instantánea completa con detalle, recepción atómica, solicitudes bajo demanda y reservas de trabajo. Misma consulta y mapeo de Softland compartidos por API y agente.
- Pedidos por agente son de solo lectura. Facturas y cuentas por pagar conservan conexión directa. No habilita todavía un segundo inquilino de usuarios (Fase 5).
- Leyenda superior verde tras verificación exitosa reciente, roja desde exactamente cinco minutos o tras fallo; consulta automática del estado sin renovar artificialmente la fecha.
- Ejecutar SQL `20_replica_pedidos.sql` y actualizar **aplicación web y API**; actualizar aparte el agente del cliente, conservando su configuración y agregando el mapeo `Agente:Companias`.

## 1.38.47 — 2026-11-03
- Parámetros: la tarjeta «Agente local» aparece debajo de la tarjeta de Licencia (antes estaba junto a «Carga inicial»).
- Solo aplicación web; sin cambios en API ni SQL.

## 1.38.46 — 2026-11-03
- `npm run package:agente` compila el agente local (win-x64 autocontenido, no requiere .NET en el servidor del cliente) y crea `cashflow-agente-<versión>.zip` con el ejecutable y la plantilla `appsettings.json`; excluye configuraciones privadas, certificados, logs y Git. Nuevo `build:agente` para publicar en `publicar/agente` sin ZIP.
- Solo herramientas de empaquetado: la API y la aplicación web no cambian.

## 1.38.45 — 2026-11-03
- Agente local: agregado el paquete Microsoft.Extensions.Http para que compile (IHttpClientFactory).

## 1.38.44 — 2026-11-03
- Fase 2 SaaS: agente local `agente/AplixCashFlowAgente` (.NET 8, consola o servicio de Windows) que envía latido y diagnóstico de Softland a `/api/public/agente/*` con `x-agent-token`, solo por HTTPS saliente.
- API: endpoints públicos del agente, `GET /agente/estado` y `POST /agente/token` (administrador, el token se guarda como hash).
- Web: tarjeta «Agente local» en Parámetros con estado en línea, conexión a Softland y generación de token.
- Nuevo script SQL `19_agente_estado.sql`. Actualizar API, aplicación web y ejecutar el script.

## 1.38.43 — 2026-11-03
- Nuevo `npm run package:api`: compila automáticamente la API en Release en una carpeta temporal limpia y crea `cashflow-api-1.38.43.zip` en la raíz del proyecto.
- Incluye DLL, dependencias, archivos de ejecución y plantilla IIS directamente en la raíz del ZIP; excluye todos los `appsettings*.json`, archivos `.env`, certificados, licencias, logs, SQL y metadatos Git. Conserve las configuraciones existentes del servidor.
- La API mantiene su versión 1.38.41; no cambia su código ni hay nuevos scripts SQL. Solo actualizar la aplicación web para reflejar 1.38.43; el comando permite transferir la API pendiente de Fase 1 por separado (requiere script SQL 18 si aún no se ejecutó).

## 1.38.42 — 2026-11-03
- Pagos recibidos: la casilla Mostrar facturas en estado pagado incluye esas facturas en el selector de conciliación; registrar el depósito conserva su estado y suma solo el ingreso bancario.
- La lista de conciliación se amplía al texto más largo, limitada por la pantalla y sin ocultar información; las sugerencias automáticas mantienen la validación cronológica y solo consideran pendientes.
- Facturas por cobrar: acción Registrar pago en cada fila abre la ventana existente con factura, monto, moneda y banco precargados.
- Actualizar solo aplicación web; sin cambios en API ni SQL.

## 1.38.41 — 2026-11-02
- Fase 1 SaaS: script `database/18_agente_sincronizacion.sql` (tablas `flujo.Inquilino` con inquilino por defecto y `flujo.SincronizacionEstado`).
- API: `GET /api/sincronizacion/estado` y `POST /api/sincronizacion/solicitar`.
- Web: leyenda de última sincronización y botón «Sincronizar ahora» en Pedidos pendientes, Facturas por cobrar y Documentos por pagar. Las consultas directas a Softland siguen activas.

## 1.38.40 — 2026-11-02
- Conciliación bancaria (pagos recibidos y erogaciones): solo sugiere documentos emitidos hasta la fecha del movimiento, priorizando el más cercano.
- El selector de documentos muestra y permite buscar por fecha de emisión. Solo aplicación web; sin API ni SQL.

## 1.38.39 — 2026-11-02
- Nuevo `npm run package:node`, siguiendo NotifyHub: compila y verifica la aplicación web y crea `cashflow-deploy-1.38.39.zip` en la raíz del proyecto.
- Contiene directamente `server/`, `public/` y `web.config`, con dependencias de servidor e íconos Safari/iOS; excluye archivos privados `.env` y metadatos Git.
- Se conserva la publicación y el servicio NSSM existentes. Actualizar solo la aplicación web; sin cambios en API ni SQL.

## 1.38.38 — 2026-10-26
- Ingreso en móvil igual a NotifyHub: en pantallas menores a 1024 px se oculta el panel azul y aparece arriba del formulario la marca compacta (isotipo, nombre y versión). Sin cambios en API ni SQL.

## 1.38.37 — 2026-10-24
- El enlace al archivo de estilos incluye la versión de la aplicación (`assets/app.css?v=…`): cada publicación obliga al navegador y a IIS a descargar el diseño nuevo, sin depender de Ctrl+F5. Corrige el caso en que producción mostraba el ingreso apilado por servir el CSS anterior desde caché. Sin cambios en API ni SQL.

## 1.38.36 — 2026-10-24
- `npm run dev` levanta en una sola consola la aplicación web (8080) y la API .NET local (5080); Ctrl+C detiene ambas. Si no hay SDK de .NET, solo arranca la web.
- Nuevos comandos: `dev:web`, `dev:api`, `build:api` (publica la API en `publicar/api`) y `build:all`.
- La publicación en producción no cambia. Sin cambios en API ni SQL.

## 1.38.35 — 2026-10-24
- Solo en desarrollo (`npm run dev`): botón discreto en el ingreso y en el encabezado para cambiar y probar la dirección de la API local. No aparece en la compilación de producción. Sin cambios en API ni SQL.

## 1.38.34 — 2026-10-24
- En el ingreso, el estado de la API se muestra en verde con su versión cuando está conectada y en rojo «API no conectada» cuando no responde. Sin cambios en API ni SQL.

## 1.38.33 — 2026-10-24
- Corregido el caso sin configuración en desarrollo: también se usa `/api` del mismo dominio, en vez de impedir el ingreso por falta de VITE_API_URL.
- Retirados el logo encima de la tarjeta y el editor de servidor del ingreso; se conserva la identidad del panel azul.
- La demostración sigue disponible con su interruptor. Sin cambios en API ni SQL.

## 1.38.32 — 2026-10-24
- Producción usa automáticamente `/api` del mismo dominio, ignorando direcciones antiguas del navegador. Limpiar datos del sitio o recargar no requiere configurar la conexión.
- `VITE_API_URL`, si se define al compilar, tiene prioridad. Los controles técnicos de conexión solo se muestran en desarrollo.
- Se conserva la demostración y configuración local en desarrollo. Sin cambios en API ni SQL.

## 1.38.31 — 2026-10-24
- El ingreso muestra los dos paneles lado a lado desde 640 px de ancho; solo se apilan en celulares.

## 1.38.30 — 2026-10-24
- La pantalla de ingreso muestra el panel azul a la izquierda y el formulario a la derecha desde 768 px de ancho (iPad y laptops con zoom o escala), en lugar de apilarlos.

## 1.38.29 — 2026-10-24
- El isotipo blanco del ingreso usa la dirección absoluta del recurso público, evitando solicitar la ruta de assets de Lovable al servidor IIS donde devolvía 404.
- Se conserva el diseño del ingreso y el logotipo azul empaquetado con la aplicación; no hay cambios funcionales en la API.

## 1.38.28 — 2026-10-24
- Panel azul del ingreso igual al de las demás aplicaciones de la suite: marca «Aplix Cash Flow Insights / Flujo de efectivo» con la versión arriba a la izquierda, isotipo con halo y textos «Aplix Apps / Suite de Productividad» centrados, aro decorativo en la esquina y bajada con tres puntos fuertes al pie.
- El formulario de ingreso y el resto de la pantalla no cambian.

## 1.38.27 — 2026-10-24
- Pantalla de ingreso con panel azul izquierdo, isotipo blanco con halo y textos «Aplix Apps» y «Suite de Productividad»; en pantallas estrechas se muestra encima del formulario.
- Se conservan los campos, modo demostración, recuperación de contraseña, servidor e íconos de Safari/iOS.

## 1.38.26 — 2026-10-22
- Todas las tablas incluyen el botón «Columnas» para mostrar u ocultar columnas y cambiar su orden; se guarda como preferencia del usuario.

## 1.38.25 — 2026-10-21
- Menú reorganizado: Tablero queda como opción independiente; Operación agrupa Pedidos pendientes, Contratos, Facturas por cobrar, Pagos recibidos, Documentos por pagar y Erogaciones; Proyección conserva Proyección de cobros; el nuevo grupo Información reúne Saldo por banco, Saldo consolidado y Reporte de documentos.
- Carga inicial ya no aparece en el menú: se accede desde una tarjeta al final de Parámetros.

## 1.38.24 — 2026-10-21
- Envío de estados de cuenta: la ventana crece con el contenido dentro del ancho disponible; los clientes largos se muestran completos en varias líneas sin desbordar los campos.
- El listado de clientes respeta el ancho disponible y la ventana permite desplazamiento vertical cuando supera la altura de pantalla.

## 1.38.23 — 2026-10-21
- Saldo consolidado usa el saldo pendiente de Facturas por cobrar por moneda, sin descartar facturas por la marca Cobrada del ERP.
- Los saldos cero o negativos no aportan al proyectado; se mantienen los pagos locales, la conversión de colones y las reglas de pedidos y contratos.
- Pruebas de regresión para la diferencia de 19 mil frente a 9 mil USD, saldos liquidados y saldo ERP con pagos locales.

## 1.38.22 - 2026-10-21
- Comparativo anual: un rango de fechas incompleto se completa con 1 de enero a hoy, evitando comparar el mismo periodo dos veces.

## 1.38.21 — 2026-10-20
- Nueva opción «Al día de hoy» en los filtros de fecha de todas las pantallas, antes de Rango de fechas: abarca desde el 1 de enero del año en curso hasta la fecha actual.

## 1.38.20 — 2026-10-20
- Estado de cuenta en PDF: «Documentos incluidos» se movió al final del informe para que no se superponga con el nombre del cliente cuando es largo.

## 1.38.19 — 2026-10-20
- Corrige el desbordamiento de los campos en ventanas emergentes cuando el nombre del cliente es largo.

## 1.38.18 — 2026-10-20
- Diálogos de líneas de Pedidos pendientes, Facturas por cobrar y Contratos redimensionables desde la esquina inferior derecha, con límites de pantalla y tablas desplazables.
- Las descripciones truncadas muestran el texto completo al señalarlo o enfocarlo con el teclado.

## 1.38.17 — 2026-10-18
- Compatibilidad de íconos: favicon.ico con tamaños 16, 32, 48 y 64 px y favicon PNG sin transparencia, derivados del ícono de Aplix existente.
- Enlaces icon/shortcut icon con la ruta base de la aplicación, sin atributo sizes; se conservan apple-touch-icon y los metadatos iOS.
- Se compararon NotifyHub y License Hub; los íconos PNG de producción responden correctamente. La visualización en Safari requiere comprobación en el dispositivo después de actualizar IIS.

## 1.38.16 — 2026-10-17
- Recuperación de contraseña: se guarda la contraseña temporal únicamente después de que el servidor de correo acepte el envío. Si el envío falla, la contraseña anterior permanece intacta y no se registra una recuperación exitosa.
- Pruebas de regresión del endpoint con envío rechazado, excepción de envío y envío exitoso, sin correo ni base de datos reales.

## 1.38.15 — 2026-10-17
- Contratos del mes: se reconoce la factura equivalente por compañía, cliente, moneda y monto original dentro del mismo mes, aunque su número no contenga el contrato.
- Se unifica la coincidencia de la lista, Tablero, Saldo consolidado, histórico y avisos de pendientes para evitar sumar nuevamente el contrato.
- Se priorizan las referencias explícitas y no se reutiliza una factura para varios contratos de igual importe.

## 1.38.14 — 2026-10-17
- Filtros persistentes por usuario en Pedidos, Facturas por cobrar, Pagos recibidos, Erogaciones, Documentos por pagar, Reporte de documentos, Comparativo, Contratos y Bitácora.
- Se conserva la compañía seleccionada, la vista del reporte y la cantidad de filas.
- Guardado inmediato al seleccionar; los cambios pendientes terminan antes de cerrar sesión.
- En demostración se recuerdan en el navegador, separados por usuario; con la API se utiliza el almacenamiento existente de preferencias por usuario.

## 1.38.13 — 2026-10-17
- Pagos recibidos: la tarjeta de Conciliar estado de cuenta se muestra arriba, antes del listado de pagos.

## 1.38.12 — 2026-10-17
- Filtros de fecha uniformes: Hoy, Última semana, Último mes y Rango de fechas en Pedidos, Facturas por cobrar, Pagos recibidos, Erogaciones, Documentos por pagar, Reporte de documentos, Contratos recurrentes y Contratos del mes.
- Última semana incluye los últimos siete días y Último mes los últimos treinta días, contando hoy.
- Calendarios para escoger inicio y fin, con límites inclusivos incluso en registros con hora.
- El Comparativo anual usa el mismo periodo del reporte y su equivalente del año anterior.
- Se conserva el guardado por usuario de los filtros de Contratos del mes.
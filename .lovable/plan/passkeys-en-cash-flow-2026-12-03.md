# Passkeys en Cash Flow

- Agregar en **Parámetros → Seguridad** el interruptor **Permitir ingreso con Passkeys**, guardado por empresa. Solo perfiles Administrador (incluidos los Súper Administradores) podrán cambiarlo; la API también validará el permiso.
- Incorporar **«Ingresar con llave de acceso»** en la pantalla de ingreso únicamente cuando la empresa tenga la función habilitada y el navegador sea compatible. Mantener usuario/contraseña, recuperación, licencia, bloqueo de empresa y sesión única.
- En la misma tarjeta, permitir que cada usuario registre, nombre, consulte y elimine sus propias llaves. El registro pedirá la contraseña actual y usará huella, rostro, PIN del dispositivo o una llave física compatible.
- Implementar WebAuthn/FIDO2 en la API .NET con la biblioteca `Fido2` y `@simplewebauthn/browser` en la web: dominio y origen HTTPS validados, desafíos de un solo uso con vencimiento, contadores y bitácora. Las llaves quedarán aisladas por usuario y empresa.
- Agregar el script **31_passkeys.sql** con las tablas de llaves y desafíos, índices y el parámetro desactivado por defecto.
- Añadir pruebas de permisos, activación, vencimiento/consumo de desafíos y sesión única; verificar compilación y el recorrido disponible sin un autenticador físico.
- Actualizar web a **1.38.97**, API a **1.38.89** y documentar que producción requiere **web + API + SQL 31**, sin cambios en el agente.

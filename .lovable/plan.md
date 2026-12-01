# API como servicio de Windows

- Preparar la API .NET para ejecutarse con NSSM en `http://localhost:5080`, sin cambiar sus rutas ni la configuración SQL existente.
- Agregar scripts de PowerShell para instalar/migrar desde IIS y para actualizar con la secuencia detener servicio, copiar archivos conservando configuración e iniciar servicio.
- Incluir esos scripts en `npm run package:api`, con pruebas de empaquetado y validaciones contra configuraciones incompletas.
- Actualizar la guía de despliegue: IIS queda como proxy de `/api`, se elimina el sitio/AppPool que competiría por el puerto 5080 y se explican reinicio, registros y reversión.
- Subir las versiones de web y API, verificar las pruebas disponibles y dejar indicado qué publicar en producción.

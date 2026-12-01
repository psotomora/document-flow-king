[CmdletBinding()]
param(
    [string]$RutaOrigen = $PSScriptRoot,
    [string]$RutaApi = "C:\inetpub\FlujoEfectivoApi",
    [string]$NombreServicio = "FlujoEfectivoApi",
    [int]$Puerto = 5080
)

$ErrorActionPreference = "Stop"
$identidad = [Security.Principal.WindowsIdentity]::GetCurrent()
$principal = [Security.Principal.WindowsPrincipal]::new($identidad)
if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
    throw "Ejecute PowerShell como administrador."
}

$nssm = (Get-Command nssm.exe -ErrorAction SilentlyContinue).Source
if (-not $nssm) { throw "No se encontró nssm.exe. Instale NSSM y agréguelo al PATH." }
if (-not (Get-Service -Name $NombreServicio -ErrorAction SilentlyContinue)) {
    throw "El servicio $NombreServicio no existe. Ejecute primero instalar-servicio-api.ps1."
}
$RutaOrigen = [IO.Path]::GetFullPath($RutaOrigen)
$RutaApi = [IO.Path]::GetFullPath($RutaApi)
if ($RutaOrigen.TrimEnd('\') -eq $RutaApi.TrimEnd('\')) { throw "La carpeta de origen debe ser distinta de la carpeta instalada." }
if (-not (Test-Path (Join-Path $RutaOrigen "FlujoEfectivo.Api.dll") -PathType Leaf)) {
    throw "No se encontró FlujoEfectivo.Api.dll en $RutaOrigen. Extraiga el ZIP completo y ejecute este script desde esa carpeta."
}
if (-not (Test-Path (Join-Path $RutaApi "appsettings.Production.json") -PathType Leaf)) {
    throw "Falta appsettings.Production.json en la instalación actual; no se continuará para evitar una API sin configuración."
}

Write-Host "Deteniendo $NombreServicio..." -ForegroundColor Cyan
& $nssm stop $NombreServicio
if ($LASTEXITCODE -ne 0) { throw "No se pudo detener $NombreServicio; no se copió ningún archivo." }

try {
    Write-Host "Copiando la API y conservando appsettings, web.config y registros..." -ForegroundColor Cyan
    & robocopy.exe $RutaOrigen $RutaApi /E /R:2 /W:2 /XF "appsettings*.json" "web.config" /XD "logs" ".git"
    if ($LASTEXITCODE -ge 8) { throw "Error al copiar la API; revise la salida de robocopy (código $LASTEXITCODE)." }
} finally {
    Write-Host "Iniciando $NombreServicio..." -ForegroundColor Cyan
    & $nssm start $NombreServicio
    if ($LASTEXITCODE -ne 0) { Write-Warning "No se pudo iniciar el servicio. Revise $RutaApi\logs\servicio-error.log." }
}

for ($intento = 1; $intento -le 15; $intento++) {
    try {
        $salud = Invoke-RestMethod -Uri "http://127.0.0.1:$Puerto/api/salud" -TimeoutSec 5
        Write-Host "Actualización completada. API $($salud.versionApi) responde correctamente." -ForegroundColor Green
        exit 0
    } catch {
        if ($intento -eq 15) { throw "El servicio no respondió en /api/salud. Revise $RutaApi\logs\servicio-error.log." }
        Start-Sleep -Seconds 2
    }
}

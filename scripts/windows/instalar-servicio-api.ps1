[CmdletBinding()]
param(
    [string]$RutaApi = "C:\inetpub\FlujoEfectivoApi",
    [string]$NombreServicio = "FlujoEfectivoApi",
    [int]$Puerto = 5080,
    [switch]$MigrarDesdeIis,
    [string]$SitioIis = "FlujoEfectivoApi",
    [string]$GrupoIis = "FlujoEfectivoApi"
)

$ErrorActionPreference = "Stop"

function Confirmar-Administrador {
    $identidad = [Security.Principal.WindowsIdentity]::GetCurrent()
    $principal = [Security.Principal.WindowsPrincipal]::new($identidad)
    if (-not $principal.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
        throw "Ejecute PowerShell como administrador."
    }
}

function Probar-Salud {
    param([string]$Url, [int]$Intentos = 15)
    for ($intento = 1; $intento -le $Intentos; $intento++) {
        try {
            return Invoke-RestMethod -Uri $Url -TimeoutSec 5
        } catch {
            if ($intento -eq $Intentos) { throw }
            Start-Sleep -Seconds 2
        }
    }
}

Confirmar-Administrador
$nssm = (Get-Command nssm.exe -ErrorAction SilentlyContinue).Source
if (-not $nssm) { throw "No se encontró nssm.exe. Instale NSSM y agréguelo al PATH." }
$dotnet = (Get-Command dotnet.exe -ErrorAction SilentlyContinue).Source
if (-not $dotnet) { throw "No se encontró dotnet.exe. Instale ASP.NET Core Runtime 8." }
if ($Puerto -lt 1 -or $Puerto -gt 65535) { throw "El puerto debe estar entre 1 y 65535." }

$RutaApi = [IO.Path]::GetFullPath($RutaApi)
$dll = Join-Path $RutaApi "FlujoEfectivo.Api.dll"
if (-not (Test-Path $dll -PathType Leaf)) { throw "No se encontró $dll. Copie primero el contenido del paquete de la API." }
if (-not (Test-Path (Join-Path $RutaApi "appsettings.Production.json") -PathType Leaf)) {
    throw "Falta appsettings.Production.json en $RutaApi; la configuración productiva no se incluye en el ZIP."
}
if (Get-Service -Name $NombreServicio -ErrorAction SilentlyContinue) {
    throw "El servicio $NombreServicio ya existe. Use actualizar-servicio-api.ps1 para publicar una versión nueva."
}

$detuvoIis = $false
$instaloServicio = $false
try {
    if ($MigrarDesdeIis) {
        Import-Module WebAdministration -ErrorAction Stop
        if (Test-Path "IIS:\Sites\$SitioIis") {
            Stop-Website -Name $SitioIis -ErrorAction SilentlyContinue
            $detuvoIis = $true
        }
        if (Test-Path "IIS:\AppPools\$GrupoIis") {
            Stop-WebAppPool -Name $GrupoIis -ErrorAction SilentlyContinue
            $detuvoIis = $true
        }
    }

    $logs = Join-Path $RutaApi "logs"
    New-Item -ItemType Directory -Path $logs -Force | Out-Null
    & $nssm install $NombreServicio $dotnet $dll
    if ($LASTEXITCODE -ne 0) { throw "NSSM no pudo instalar $NombreServicio." }
    $instaloServicio = $true
    & $nssm set $NombreServicio AppDirectory $RutaApi
    & $nssm set $NombreServicio AppEnvironmentExtra "ASPNETCORE_ENVIRONMENT=Production" "ASPNETCORE_URLS=http://127.0.0.1:$Puerto"
    & $nssm set $NombreServicio AppStdout (Join-Path $logs "servicio-salida.log")
    & $nssm set $NombreServicio AppStderr (Join-Path $logs "servicio-error.log")
    & $nssm set $NombreServicio AppRotateFiles 1
    & $nssm set $NombreServicio AppRotateOnline 1
    & $nssm set $NombreServicio AppRotateBytes 10485760
    & $nssm set $NombreServicio Start SERVICE_AUTO_START
    & $nssm set $NombreServicio Description "Aplix Cash Flow Insights API"
    if ($LASTEXITCODE -ne 0) { throw "NSSM no pudo configurar $NombreServicio." }

    & $nssm start $NombreServicio
    if ($LASTEXITCODE -ne 0) { throw "NSSM no pudo iniciar $NombreServicio. Revise los archivos de $logs." }
    $salud = Probar-Salud -Url "http://127.0.0.1:$Puerto/api/salud"
    Write-Host "Servicio $NombreServicio iniciado. API $($salud.versionApi) responde en el puerto $Puerto." -ForegroundColor Green
    if ($MigrarDesdeIis) {
        Write-Host "El sitio $SitioIis quedó detenido, no eliminado. IIS conserva el proxy principal hacia /api." -ForegroundColor Yellow
    }
} catch {
    if ($instaloServicio) { & $nssm stop $NombreServicio 2>$null | Out-Null }
    if ($detuvoIis) {
        Write-Warning "La migración no terminó; se restaura el arranque del sitio IIS anterior."
        if (Test-Path "IIS:\AppPools\$GrupoIis") { Start-WebAppPool -Name $GrupoIis -ErrorAction SilentlyContinue }
        if (Test-Path "IIS:\Sites\$SitioIis") { Start-Website -Name $SitioIis -ErrorAction SilentlyContinue }
    }
    throw
}

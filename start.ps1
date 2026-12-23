param(
  [int]$Port = 3000,
  [string]$Pin = "",
  [switch]$NoOpen
)

$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

Write-Host ""
Write-Host "=== Neural Forge: Station Nexus (Windows LAN Launcher) ===" -ForegroundColor Yellow

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Host "ERROR: Node.js (>= 25.7) is required. Install from https://nodejs.org/" -ForegroundColor Red
  exit 1
}

$nodeVer = (node -v).TrimStart('v')
Write-Host "Node.js version: v$nodeVer"

function Run-Pkg {
  param([string[]]$PkgArgs)
  if (Get-Command pnpm -ErrorAction SilentlyContinue) {
    & pnpm @PkgArgs
  } elseif (Get-Command corepack.cmd -ErrorAction SilentlyContinue) {
    & corepack.cmd pnpm @PkgArgs
  } elseif (Get-Command npm.cmd -ErrorAction SilentlyContinue) {
    & npm.cmd @PkgArgs
  } else {
    throw "No package manager (pnpm, corepack.cmd, or npm.cmd) found."
  }
}

if (-not (Test-Path "node_modules")) {
  Write-Host "Installing dependencies..."
  Run-Pkg @("install")
}

if (-not (Test-Path "dist/client/index.html") -or -not (Test-Path "dist/server/server/index.js")) {
  Write-Host "Building client and server..."
  Run-Pkg @("run", "build")
}

# Cleanly replace an older Neural Forge server holding $Port (never touches unrelated processes)
$listeners = Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue
if ($listeners) {
  $pids = $listeners | Select-Object -ExpandProperty OwningProcess -Unique
  foreach ($procId in $pids) {
    $proc = Get-CimInstance Win32_Process -Filter "ProcessId = $procId" -ErrorAction SilentlyContinue
    if ($proc -and $proc.Name -eq "node.exe" -and $proc.CommandLine -match "server[/\\]index\.ts|dist[/\\]server[/\\]server[/\\]index\.js") {
      Write-Host "Found an older Neural Forge server on port $Port (PID $procId). Restarting it cleanly..." -ForegroundColor Yellow
      Stop-Process -Id $procId -Force -ErrorAction SilentlyContinue
    }
  }
  $deadline = (Get-Date).AddSeconds(2)
  while ((Get-Date) -lt $deadline -and (Get-NetTCPConnection -LocalPort $Port -State Listen -ErrorAction SilentlyContinue)) {
    Start-Sleep -Milliseconds 150
  }
}

Write-Host ""
Write-Host "Tip: If Windows Defender Firewall prompts, allow Node.js on PRIVATE networks only" -ForegroundColor Cyan
Write-Host "     so phones/tablets on your home Wi-Fi can connect to port $Port." -ForegroundColor Cyan
Write-Host ""

if (Test-Path "dist/server/server/index.js") {
  $argsList = @("dist/server/server/index.js", "--port", "$Port")
} else {
  $argsList = @("--import", "tsx", "server/index.ts", "--port", "$Port")
}
if ($Pin -ne "") { $argsList += @("--pin", "$Pin") }
if ($NoOpen) { $argsList += "--no-open" }

& node @argsList

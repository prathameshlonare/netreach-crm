$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $repoRoot

if (-not (Get-Command node -ErrorAction SilentlyContinue)) {
  Write-Host 'Node.js was not found. Install Node.js LTS from https://nodejs.org and run this again.'
  exit 1
}

$listening = Get-NetTCPConnection -LocalPort 3001 -State Listen -ErrorAction SilentlyContinue
if ($listening) {
  Write-Host 'Networking CRM is already running. Opening http://localhost:3001'
  Start-Process 'http://localhost:3001'
  exit 0
}

Write-Host 'Starting Networking CRM at http://localhost:3001'
Write-Host 'Keep this window open while you use the CRM. Press Ctrl+C to stop.'
$browserJob = Start-Job -ScriptBlock { Start-Sleep -Seconds 2; Start-Process 'http://localhost:3001' }
node server.js

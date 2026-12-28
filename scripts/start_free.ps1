# Start this fork on your own computer, at no cost. See docker-compose.free.yaml.
#
#   .\scripts\start_free.ps1                 use a free Google AI Studio key
#   .\scripts\start_free.ps1 -LocalModels    also run open models on this computer
param([switch]$LocalModels)
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot -Parent)

docker info *> $null
if ($LASTEXITCODE -ne 0) { Write-Host 'Start Docker Desktop first, then run this again.'; exit 1 }
if (-not (Test-Path 'pipecat/pyproject.toml')) {
    git submodule update --init pipecat
    if ($LASTEXITCODE -ne 0) { exit 1 }
}

# Signs the login sessions. Made once and kept on this computer.
if (-not ((Test-Path '.env') -and (Select-String -Path '.env' -Pattern '^OSS_JWT_SECRET=.' -Quiet))) {
    $bytes = [byte[]]::new(32)
    $random = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    $random.GetBytes($bytes)
    $secret = -join ($bytes | ForEach-Object { $_.ToString('x2') })
    [System.IO.File]::AppendAllText((Join-Path (Get-Location) '.env'), "`nOSS_JWT_SECRET=$secret`n")
}

$files = @('-f', 'docker-compose.yaml', '-f', 'docker-compose.free.yaml')
$localProfile = if ($LocalModels) { @('--profile', 'local-models') } else { @() }

Write-Host 'Building and starting. The first time takes several minutes.'
docker compose @files @localProfile up -d --build
if ($LASTEXITCODE -ne 0) { exit 1 }

Write-Host ''
Write-Host 'Open http://localhost:3010 and create your account.'
if ($LocalModels) {
    Write-Host 'The local models download once (about 1.6 GB) before they appear in the app.'
}
Write-Host 'To stop: docker compose -f docker-compose.yaml -f docker-compose.free.yaml --profile local-models down'

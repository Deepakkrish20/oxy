<#
.SYNOPSIS
    Checks required and optional developer prerequisites for Enterprise AI Platform.
#>
$ErrorActionPreference = "SilentlyContinue"

function Check-Tool {
    param(
        [string]$Name,
        [string]$Command,
        [string[]]$Args = @("--version"),
        [bool]$Required = $true
    )
    $cmd = Get-Command $Command -ErrorAction SilentlyContinue
    if ($cmd) {
        $ver = & $Command @Args 2>&1 | Select-Object -First 1
        Write-Host "[OK]      $Name -> $ver ($($cmd.Source))" -ForegroundColor Green
    } elseif ($Required) {
        Write-Host "[MISSING] $Name -> Not found on PATH" -ForegroundColor Red
    } else {
        Write-Host "[OPT]     $Name -> Not installed (optional)" -ForegroundColor Yellow
    }
}

Write-Host "=== Enterprise AI Platform Prerequisite Check ===" -ForegroundColor Cyan
Check-Tool -Name "Git" -Command "git"
Check-Tool -Name "Node.js" -Command "node"
Check-Tool -Name "npm" -Command "npm"
Check-Tool -Name "Python" -Command "python"
Check-Tool -Name "Docker" -Command "docker"
if (Get-Command "docker" -ErrorAction SilentlyContinue) {
    $composeVer = docker compose version 2>&1 | Select-Object -First 1
    Write-Host "[OK]      Docker Compose -> $composeVer" -ForegroundColor Green
} else {
    Write-Host "[MISSING] Docker Compose -> Requires Docker Desktop" -ForegroundColor Red
}
Check-Tool -Name "psql" -Command "psql" -Required $false
Check-Tool -Name "Ollama" -Command "ollama" -Required $false

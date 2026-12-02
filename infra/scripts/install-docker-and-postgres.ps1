#Requires -RunAsAdministrator
<#
  QueueLess v2 — Windows Docker Desktop (WSL2) + PostgreSQL 16 Kurulum Betigi
  Kullanim (Yonetici PowerShell):
    Set-ExecutionPolicy -Scope Process Bypass -Force
    & "C:\Users\tunao\Desktop\Project\Queueless\infra\scripts\install-docker-and-postgres.ps1"
#>

$ErrorActionPreference = "Continue"

Write-Host "`n[1/5] Windows WSL2 ve Virtual Machine Platform ozellikleri kontrol ediliyor..." -ForegroundColor Cyan
dism.exe /online /enable-feature /featurename:Microsoft-Windows-Subsystem-Linux /all /norestart | Out-Host
dism.exe /online /enable-feature /featurename:VirtualMachinePlatform /all /norestart | Out-Host

Write-Host "`n[2/5] PostgreSQL 16 kurulumu ve servis durumu kontrol ediliyor..." -ForegroundColor Cyan
$psqlPath = "C:\Program Files\PostgreSQL\16\bin\psql.exe"
$pgService = Get-Service -Name "*postgres*" -ErrorAction SilentlyContinue | Select-Object -First 1

if (-not (Test-Path $psqlPath) -or -not $pgService) {
  $cachedPgInstaller = "$env:LOCALAPPDATA\Temp\WinGet\PostgreSQL.PostgreSQL.16.16.16-2\postgresql-16.16-2-windows-x64.exe"
  if (Test-Path $cachedPgInstaller) {
    Write-Host "Hazir PostgreSQL 16 kurulum dosyasi calistiriliyor..." -ForegroundColor Yellow
    Start-Process -FilePath $cachedPgInstaller -ArgumentList "--mode unattended --superpassword queueless_dev_pass --serverport 5432" -Wait
  } else {
    winget install --id PostgreSQL.PostgreSQL.16 --exact --accept-package-agreements --accept-source-agreements --override "--mode unattended --superpassword queueless_dev_pass --serverport 5432"
  }
  $pgService = Get-Service -Name "*postgres*" -ErrorAction SilentlyContinue | Select-Object -First 1
}

if ($pgService) {
  if ($pgService.Status -ne "Running") {
    Write-Host "PostgreSQL servisi baslatiliyor: $($pgService.Name)..." -ForegroundColor Yellow
    Set-Service -Name $pgService.Name -StartupType Automatic -ErrorAction SilentlyContinue
    Start-Service -Name $pgService.Name
    Start-Sleep -Seconds 3
  }
  Write-Host "PostgreSQL servisi durumu: $((Get-Service -Name $pgService.Name).Status)" -ForegroundColor Green
} else {
  Write-Host "UYARI: PostgreSQL servisi bulunamadi, Docker kurulumuna devam ediliyor." -ForegroundColor Yellow
}

Write-Host "`n[3/5] PostgreSQL icinde 'queueless' kullanicisi ve veritabani olusturuluyor..." -ForegroundColor Cyan
if ((Test-Path $psqlPath) -and $pgService -and ((Get-Service -Name $pgService.Name).Status -eq "Running")) {
  $env:PGPASSWORD = "queueless_dev_pass"
  & $psqlPath -U postgres -h 127.0.0.1 -p 5432 -c "DO `$`$ BEGIN IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'queueless') THEN CREATE ROLE queueless LOGIN PASSWORD 'queueless_dev_pass' SUPERUSER; END IF; END `$`$;" 2>&1 | Out-Host
  $dbExists = (& $psqlPath -U postgres -h 127.0.0.1 -p 5432 -tAc "SELECT 1 FROM pg_database WHERE datname = 'queueless';" 2>$null)
  if (("$dbExists").Trim() -ne "1") {
    & $psqlPath -U postgres -h 127.0.0.1 -p 5432 -c "CREATE DATABASE queueless OWNER queueless;" 2>&1 | Out-Host
  }
  Write-Host "PostgreSQL 'queueless' veritabani hazir!" -ForegroundColor Green
}

Write-Host "`n[4/5] Indirilenler'deki Docker Desktop Installer calistiriliyor..." -ForegroundColor Cyan
$dockerExe = "C:\Program Files\Docker\Docker\Docker Desktop.exe"
$dockerInstaller = "$env:USERPROFILE\Downloads\Docker Desktop Installer.exe"
if (-not (Test-Path $dockerExe)) {
  if (Test-Path $dockerInstaller) {
    Write-Host "Docker Desktop kuruluyor (birkaç dakika surebilir, lutfen bekleyin)..." -ForegroundColor Yellow
    $dproc = Start-Process -FilePath $dockerInstaller -ArgumentList "install --accept-license --backend=wsl-2" -Wait -PassThru
    Write-Host "Docker Desktop kurulum cikis kodu: $($dproc.ExitCode)" -ForegroundColor Green
  } else {
    winget install --id Docker.DockerDesktop --exact --accept-package-agreements --accept-source-agreements
  }
} else {
  Write-Host "Docker Desktop zaten kurulu!" -ForegroundColor Green
}

Write-Host "`n[5/5] Tamamlandi!" -ForegroundColor Green
Write-Host "Docker Desktop (WSL2) icin bilgisayari 1 kez yeniden baslatmaniz gerekir." -ForegroundColor Yellow

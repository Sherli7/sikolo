# Démarre l'application en local : Docker Desktop, puis la base Supabase, puis le serveur Next.js.
# Usage : clic droit > « Exécuter avec PowerShell », ou dans un terminal : .\scripts\demarrer.ps1
# Ne lance jamais « npx supabase db reset » : cette commande efface les comptes de la base locale.

# Pas de « Stop » : sous PowerShell 5.1, un message d'erreur d'un programme externe arrêterait le script.
# On se fie aux codes de retour.
Set-Location (Split-Path -Parent $PSScriptRoot)

$dossierDocker = Join-Path $env:LOCALAPPDATA "Programs\DockerDesktop"
$docker = Join-Path $dossierDocker "resources\bin\docker.exe"
if (-not (Test-Path $docker)) { $docker = "docker" }
$env:PATH = "$env:PATH;$(Join-Path $dossierDocker 'resources\bin')"

function Test-Docker {
  & $docker info 2>&1 | Out-Null
  return $LASTEXITCODE -eq 0
}

# 0. Dépendances : installées au premier lancement (dossier node_modules absent ou incomplet).
if (-not (Test-Path "node_modules\.bin\next.cmd")) {
  Write-Host "Installation des dépendances (première fois : quelques minutes)..."
  npm install
  if ($LASTEXITCODE -ne 0) { Write-Host "L'installation des dépendances a échoué (voir le message ci-dessus)." -ForegroundColor Red; exit 1 }
}
if (-not (Test-Path ".env.local")) {
  Write-Host "Le fichier .env.local manque : copie .env.example en .env.local et complète-le, puis relance le script." -ForegroundColor Red
  exit 1
}

# 1. Docker Desktop
if (-not (Test-Docker)) {
  Write-Host "Démarrage de Docker Desktop..."
  $appli = Join-Path $dossierDocker "Docker Desktop.exe"
  if (-not (Test-Path $appli)) { $appli = Join-Path $env:ProgramFiles "Docker\Docker\Docker Desktop.exe" }
  if (-not (Test-Path $appli)) { Write-Host "Docker Desktop est introuvable. Installe-le ou ouvre-le à la main." -ForegroundColor Red; exit 1 }
  Start-Process $appli
  Write-Host "Attente de Docker (une à deux minutes en général)..."
  $limite = (Get-Date).AddMinutes(5)
  while (-not (Test-Docker)) {
    if ((Get-Date) -gt $limite) { Write-Host "Docker ne répond pas après 5 minutes. Ouvre Docker Desktop et relance le script." -ForegroundColor Red; exit 1 }
    Start-Sleep -Seconds 3
  }
}
Write-Host "Docker est prêt." -ForegroundColor Green

# 2. Base Supabase locale (ne fait rien si elle tourne déjà)
Write-Host "Démarrage de la base Supabase locale..."
npx supabase start
if ($LASTEXITCODE -ne 0) { Write-Host "La base n'a pas démarré (voir le message ci-dessus)." -ForegroundColor Red; exit 1 }

# 3. Application
Write-Host ""
Write-Host "Application : http://localhost:3000   Espace agence : http://localhost:3000/espace" -ForegroundColor Green
Write-Host "E-mails de test (Mailpit) : http://localhost:54324   Arrêt : Ctrl+C" -ForegroundColor Green
Write-Host ""
npm run dev

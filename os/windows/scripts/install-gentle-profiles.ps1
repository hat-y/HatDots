# Install shared Gentle Shell model profiles (no auth) into the live home.
$ErrorActionPreference = 'Stop'
$root = $PSScriptRoot
for ($i = 0; $i -lt 6; $i++) {
    if (Test-Path (Join-Path $root 'modules.toml')) { break }
    $root = Split-Path $root -Parent
}
$src = Join-Path $root 'common\gentle-shell\profiles.json'
$destDir = Join-Path $HOME '.gentle-shell\config\gentle-ai'
$dest = Join-Path $destDir 'profiles.json'

if (-not (Test-Path $src)) {
    Write-Error "missing $src"
}
if (-not (Test-Path (Join-Path $HOME '.gentle-shell'))) {
    Write-Host 'gentle-shell home not found; skip profiles (install gentle-shell first)'
    exit 0
}
New-Item -ItemType Directory -Force -Path $destDir | Out-Null
if (Test-Path $dest) {
    $bak = "$dest.bak-$(Get-Date -Format yyyyMMdd-HHmmss)"
    Copy-Item $dest $bak
}
Copy-Item -Force $src $dest
Write-Host "gentle-shell profiles installed → $dest"

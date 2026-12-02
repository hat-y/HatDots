# Stage HatDots static wallpapers into ~/Wallpapers/hatdots.
# Apply with:  .\os\windows\scripts\set-hat-wallpaper.ps1 [-Variant dark|light]
$ErrorActionPreference = 'Stop'
$repo = Split-Path (Split-Path (Split-Path $PSScriptRoot -Parent) -Parent) -Parent
# When linked/run from hatdots apply, $PSScriptRoot is os/windows/scripts → repo is three up.
# Fallback: walk up looking for modules.toml.
$root = $PSScriptRoot
for ($i = 0; $i -lt 6; $i++) {
    if (Test-Path (Join-Path $root 'modules.toml')) { break }
    $root = Split-Path $root -Parent
}
$pack = Join-Path $root 'common\wallpapers'
$dest = Join-Path $HOME 'Wallpapers\hatdots'
if (-not (Test-Path $pack)) {
    Write-Host "wallpapers pack missing at $pack; skip"
    exit 0
}
New-Item -ItemType Directory -Force -Path $dest | Out-Null
Copy-Item -Force (Join-Path $pack '*.jpg') $dest
Write-Host "Wallpapers staged → $dest"
Write-Host "Apply with: os/windows/scripts/set-hat-wallpaper.ps1"

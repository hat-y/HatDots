# Set the HatDots static wallpaper on Windows.
# Expects files already synced to $HOME\Wallpapers\hatdots (via hat-wallpaper sync
# under Git Bash, or copy common/wallpapers/*.jpg there).
param(
    [ValidateSet('dark', 'light')]
    [string]$Variant = 'dark'
)

$ErrorActionPreference = 'Stop'
$name = if ($Variant -eq 'light') { 'aether-light-2k.jpg' } else { 'aether-dark-2k.jpg' }
$dir = Join-Path $HOME 'Wallpapers\hatdots'
$img = Join-Path $dir $name
if (-not (Test-Path $img)) {
    Write-Error "Missing $img — copy common/wallpapers into Wallpapers\hatdots first"
}

Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public class HatWallpaper {
  [DllImport("user32.dll", SetLastError = true, CharSet = CharSet.Unicode)]
  public static extern bool SystemParametersInfo(int uAction, int uParam, string lpvParam, int fuWinIni);
}
"@
# SPI_SETDESKWALLPAPER = 20; SPIF_UPDATEINIFILE | SPIF_SENDCHANGE = 3
[HatWallpaper]::SystemParametersInfo(20, 0, $img, 3) | Out-Null
Write-Host "Wallpaper set: $img"

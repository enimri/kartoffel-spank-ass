# Uploads dist\win-unpacked to Steam as a new build.
# steamcmd asks for your Steam password and Steam Guard code itself; this script never sees them.
#
#   .\steam\upload.ps1 -AppId 1234560 -DepotId 1234561 -SteamUser yourname
#
# The build lands in Steamworks unpublished. Set it live on a branch yourself (App Admin > SteamPipe > Builds).
param(
  [Parameter(Mandatory = $true)][string]$AppId,
  [Parameter(Mandatory = $true)][string]$DepotId,
  [Parameter(Mandatory = $true)][string]$SteamUser,
  [string]$SteamCmd = (Join-Path $PSScriptRoot 'sdk\tools\ContentBuilder\builder\steamcmd.exe'),
  [string]$Description = 'Kartoffel Spank Ass build',
  [switch]$Demo   # upload dist-demo instead (use the demo's App ID and Depot ID)
)
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$content = Join-Path $root ($(if ($Demo) { 'dist-demo\win-unpacked' } else { 'dist\win-unpacked' }))
$exe = if ($Demo) { 'Kartoffel Spank Ass Demo.exe' } else { 'Kartoffel Spank Ass.exe' }
if (-not (Test-Path (Join-Path $content $exe))) { throw "No build found in $content. Run 'npm run build$(if ($Demo) { ':demo' })' first." }
if (-not (Test-Path $SteamCmd)) {
  throw "steamcmd.exe not found at $SteamCmd. Download the Steamworks SDK from partner.steamgames.com and unzip it to steam\sdk, or pass -SteamCmd <path>."
}
$out = Join-Path $PSScriptRoot 'output'
New-Item -ItemType Directory -Force $out | Out-Null
$vdf = Join-Path $out "app_build_$AppId.vdf"
$text = (Get-Content (Join-Path $PSScriptRoot 'app_build.template.vdf') -Raw).
  Replace('{{APP_ID}}', $AppId).Replace('{{DEPOT_ID}}', $DepotId).
  Replace('{{CONTENT_ROOT}}', $content + '\').Replace('{{BUILD_OUTPUT}}', $out + '\').Replace('{{DESC}}', $Description)
[IO.File]::WriteAllText($vdf, $text)   # no BOM: steamcmd reads plain text
Write-Host "Uploading $content as app $AppId, depot $DepotId ..."
& $SteamCmd +login $SteamUser +run_app_build $vdf +quit
if ($LASTEXITCODE -ne 0) { throw "steamcmd exited with code $LASTEXITCODE" }
Write-Host 'Done. Set the build live in Steamworks: App Admin > SteamPipe > Builds.'

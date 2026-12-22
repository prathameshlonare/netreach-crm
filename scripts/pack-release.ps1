# Builds the distributable packs from the committed tree (HEAD):
#   networking-crm-<version>.zip            everything: CRM + extension + skill + guides
#   networking-crm-extension-<version>.zip  extension only, for the GitHub release asset
# Untracked and gitignored files (your state, your profile, backups) are
# never included because git archive only packs tracked content.
param([string]$Version = '')

$ErrorActionPreference = 'Stop'
$repoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $repoRoot

if (-not $Version) {
  $Version = (git describe --tags --abbrev=0 2>$null)
  if (-not $Version) { $Version = 'v0.1.0' }
}

$pack = "networking-crm-$Version.zip"
$extZip = "networking-crm-extension-$Version.zip"

git archive --format=zip --output=$pack HEAD
if ($LASTEXITCODE -ne 0) { throw 'git archive failed' }

Compress-Archive -Path 'extension\*' -DestinationPath $extZip -Force

foreach ($f in @($pack, $extZip)) {
  $size = [math]::Round((Get-Item $f).Length / 1KB, 1)
  Write-Host "$f  ($size KB)"
}
Write-Host 'Upload both zips to the GitHub release for this version.'

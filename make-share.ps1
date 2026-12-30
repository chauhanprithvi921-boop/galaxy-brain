param([switch]$IncludePrivateChats)
$ErrorActionPreference = 'Stop'
$project = $PSScriptRoot
Push-Location $project
try {
  npm run build
  if ($LASTEXITCODE -ne 0) { throw 'Static build failed.' }
  $stage = Join-Path $project ('work/share-' + [guid]::NewGuid().ToString('N'))
  New-Item -ItemType Directory -Path $stage -Force | Out-Null
  Copy-Item -Path (Join-Path $project 'docs/*') -Destination $stage -Recurse
  Copy-Item -LiteralPath (Join-Path $project 'share/server.js') -Destination (Join-Path $stage 'server.js')
  Copy-Item -LiteralPath (Join-Path $project 'share/README.txt') -Destination (Join-Path $stage 'README.txt')
  # The standalone server uses ES modules.
  Set-Content -LiteralPath (Join-Path $stage 'package.json') -Value '{"type":"module"}' -Encoding UTF8
  $name = 'galaxy-brain-share.zip'
  if ($IncludePrivateChats) {
    $privateFile = Join-Path $project 'local/memories.json'
    if (!(Test-Path -LiteralPath $privateFile)) { throw 'No local/memories.json to include.' }
    New-Item -ItemType Directory -Path (Join-Path $stage 'local') | Out-Null
    Copy-Item -LiteralPath $privateFile -Destination (Join-Path $stage 'local/memories.json')
    $name = 'galaxy-brain-private-share.zip'
  }
  $destination = Join-Path (Split-Path $project -Parent) $name
  Compress-Archive -Path (Join-Path $stage '*') -DestinationPath $destination -Force
  Write-Output "Created $destination"
} finally { Pop-Location }

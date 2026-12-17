# Pack GitHub Release tarball + optional npm publish for dsh-commit-journal.
# Usage:
#   .\scripts\release.ps1              # pack only → dsh-commit-journal.tgz
#   .\scripts\release.ps1 -PublishNpm  # pack + npm publish --access public
#   .\scripts\release.ps1 -PublishNpm -CreateGithubRelease  # also gh release upload

param(
  [switch]$PublishNpm,
  [switch]$CreateGithubRelease
)

$ErrorActionPreference = 'Stop'
Set-Location (Split-Path -Parent $PSScriptRoot)

$pkg = Get-Content package.json -Raw | ConvertFrom-Json
$version = $pkg.version
Write-Host "Building dsh-commit-journal@$version ..." -ForegroundColor Cyan

npm run build
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

npm pack --pack-destination .
if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }

$versioned = "dsh-commit-journal-$version.tgz"
if (-not (Test-Path $versioned)) {
  Write-Host "Missing $versioned after npm pack" -ForegroundColor Red
  exit 1
}

Copy-Item -Force $versioned 'dsh-commit-journal.tgz'
Write-Host "Packed: $versioned and dsh-commit-journal.tgz (awesome-dsh-plugin release URL)" -ForegroundColor Green

if ($PublishNpm) {
  Write-Host 'Publishing to npm (public)...' -ForegroundColor Cyan
  npm publish --access public --registry https://registry.npmjs.org
  if ($LASTEXITCODE -ne 0) { exit $LASTEXITCODE }
  Write-Host 'npm publish OK' -ForegroundColor Green
}

if ($CreateGithubRelease) {
  if (-not (Get-Command gh -ErrorAction SilentlyContinue)) {
    Write-Host 'gh CLI not found; skip GitHub Release' -ForegroundColor Yellow
    exit 0
  }
  $tag = "v$version"
  Write-Host "Creating GitHub Release $tag with dsh-commit-journal.tgz ..." -ForegroundColor Cyan
  gh release create $tag 'dsh-commit-journal.tgz' --title $tag --notes-file CHANGELOG.md --latest
  if ($LASTEXITCODE -ne 0) {
    Write-Host 'gh release create failed (tag may exist). Try: gh release upload' -ForegroundColor Yellow
    exit $LASTEXITCODE
  }
  Write-Host "Release: https://github.com/yu-bobo/dsh-commit-journal/releases/tag/$tag" -ForegroundColor Green
}

Write-Host ''
Write-Host 'Awesome entry checklist: docs/AWESOME_ENTRY.md' -ForegroundColor Cyan

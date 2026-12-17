# Prefer scripts/release.ps1 for pack + publish + optional GitHub Release.
# This script remains a thin npm-only publish helper.

Set-Location (Split-Path -Parent $PSScriptRoot)
$pkg = Get-Content package.json -Raw | ConvertFrom-Json
Write-Host "Publishing dsh-commit-journal@$($pkg.version) ..." -ForegroundColor Cyan
Write-Host 'If prompted, open the URL in browser and confirm with Windows Hello / security key.' -ForegroundColor Cyan
Write-Host ''
npm publish --access public --registry https://registry.npmjs.org
$code = $LASTEXITCODE
Write-Host ''
if ($code -eq 0) {
  Write-Host 'Publish succeeded. Also pack Release tarball with: .\scripts\release.ps1' -ForegroundColor Green
} else {
  Write-Host "Publish failed (exit $code). Copy any URL/error above and send it in chat." -ForegroundColor Yellow
}
Write-Host ''
Write-Host 'Press Enter to close...'
[void][System.Console]::ReadLine()
exit $code

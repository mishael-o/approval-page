<#
.SYNOPSIS
Builds the page, tests it, and checks the package. Use it after each change.
If a check fails, the script stops, and the current page stays as it is.
OpenChamber loads the new page immediately if this folder is the installed extension.
.EXAMPLE
./Build.ps1
#>
$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot
$sdk = 'node_modules/@openchamber/sdk/scripts'
$new = Join-Path ([IO.Path]::GetTempPath()) "approval-page-build-$([guid]::NewGuid().ToString('N'))"

Push-Location $root
try {
    if (-not (Test-Path $sdk)) {
        npm ci --ignore-scripts --no-audit --no-fund
        if ($LASTEXITCODE) { throw 'npm did not install the packages.' }
    }
    Copy-Item block $new -Recurse
    npx -y bun@1.5.0 "$sdk/bundle-guest.ts" src/main.js "$new/main.js"
    if ($LASTEXITCODE) { throw 'The build failed.' }
    & tests/Test.ps1 -Block $new
    npx -y bun@1.5.0 "$sdk/check-guest.ts"
    if ($LASTEXITCODE) { throw 'The package is not correct.' }
    Copy-Item "$new/main.js" block/main.js
}
finally {
    Pop-Location
    Remove-Item $new -Recurse -Force -ErrorAction SilentlyContinue
}

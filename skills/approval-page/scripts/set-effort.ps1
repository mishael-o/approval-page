#Requires -Version 7
<#
.SYNOPSIS
Changes the effort of the OpenCode session that runs this script. The model stays the same.
The change applies from the next model call.
.EXAMPLE
./set-effort.ps1 -Effort high
#>
param(
    [Parameter(Mandatory)][string]$Effort,
    [string]$Session = $env:OPENCODE_SESSION_ID
)
$ErrorActionPreference = 'Stop'
if (-not $Session) { throw 'There is no OpenCode session. Ask the user to change the effort.' }

function Get-Model {
    $json = opencode api get "/api/session/$Session"
    if ($LASTEXITCODE) { throw "OpenCode did not return the session '$Session'." }
    ($json | ConvertFrom-Json).data.model
}

$model = Get-Model
if (-not $model.id) { throw "The session '$Session' has no model. Ask the user to change the effort." }
$body = @{ model = @{ id = $model.id; providerID = $model.providerID; variant = $Effort } } | ConvertTo-Json -Compress
opencode api post "/api/session/$Session/model" --data $body
if ($LASTEXITCODE) { throw "OpenCode did not accept the effort '$Effort'." }

$now = Get-Model
if ($now.variant -ne $Effort) { throw "The effort is '$($now.variant)', not '$Effort'." }
"The effort of $($now.providerID)/$($now.id) is $($now.variant)."

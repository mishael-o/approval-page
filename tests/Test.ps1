<#
.SYNOPSIS
Tests the built page in a hidden Edge window, with clicks and keys. It stops at the first failure.
.EXAMPLE
./Test.ps1
./Test.ps1 -Pictures D:\work\pictures
#>
param(
    # Also save pictures of the page in this folder: dark and light, at the width of a desktop and of a phone.
    [string]$Pictures,
    # The folder of the page. Build.ps1 tests a new page here before it replaces the current page.
    [string]$Block = "$PSScriptRoot/../block"
)
$ErrorActionPreference = 'Stop'

$edge = "${env:ProgramFiles(x86)}\Microsoft\Edge\Application\msedge.exe"
if (-not (Test-Path $edge)) { throw 'This test needs Microsoft Edge.' }
$temp = Join-Path ([IO.Path]::GetTempPath()) "approval-page-$([guid]::NewGuid().ToString('N'))"
New-Item -ItemType Directory $temp | Out-Null
Copy-Item "$Block/*" $temp

function Write-Text([string]$Path, [string]$Text) { [IO.File]::WriteAllText($Path, $Text, [Text.UTF8Encoding]::new($false)) }

function Invoke-Edge([string]$Url, [string[]]$Options) {
    $common = '--headless=new', '--allow-file-access-from-files', "--user-data-dir=`"$temp/profile`"", '--virtual-time-budget=8000'
    Start-Process $edge -Wait -RedirectStandardOutput "$temp/edge.txt" -RedirectStandardError "$temp/edge.err" -ArgumentList ($common + $Options + "`"$Url`"")
}

function Write-Page([string]$Name, [string]$Data, [string]$Script) {
    Write-Text "$temp/$Name-frame.html" (Get-Content "$temp/index.html" -Raw).Replace('<body>', "<body><script>$Script</script>")
    $frame = "<iframe style='display:block;width:100%;height:900px;border:0'></iframe><script>document.querySelector('iframe').src = '$Name-frame.html' + location.search</script>"
    Write-Text "$temp/$Name.html" "<!doctype html><meta charset='utf-8'><body style='margin:0'><script>window.SPEC = $Data;`n$(Get-Content "$PSScriptRoot/host.js" -Raw)</script>$frame"
    "file:///$("$temp/$Name.html".Replace('\', '/'))"
}

try {
    $data = Get-Content "$PSScriptRoot/data.js" -Raw
    $checks = Get-Content "$PSScriptRoot/checks.js" -Raw
    # The example in SKILL.md must work, because the agent copies its form.
    $example = [regex]::Match((Get-Content "$PSScriptRoot/../skills/approval-page/SKILL.md" -Raw), '(?m)^page = ApprovalPage\("[^"]+", (\{.*\})\)$').Groups[1].Value
    if (-not ($example -and (Test-Json $example))) { throw 'SKILL.md has no example with correct JSON.' }
    # Five changes with 400 characters each are too long for one answer. Four changes are not.
    $long = '{groups:[{name:"Group A",items:[1,2,3].map(n=>({id:"A"+n,text:"One item."}))},{name:"Group B",items:[1,2].map(n=>({id:"B"+n,text:"One item."}))}]}'
    $cases = @(
        @{ name = 'full'; data = $data }
        @{ name = 'draft'; data = $data }
        @{ name = 'example'; data = $example }
        @{ name = 'phone'; data = $data }
        @{ name = 'questions'; data = '{questions:[{id:"Q1",text:"Which color?",options:[{label:"Blue"},{label:"Red"}]}]}' }
        @{ name = 'reload'; data = $data }
        @{ name = 'long'; data = $long }
        @{ name = 'bad'; data = $data }
    )
    foreach ($case in $cases) {
        $url = Write-Page $case.name $case.data $checks
        Invoke-Edge "$url`?case=$($case.name)" @('--window-size=744,900', '--dump-dom')
        $result = [regex]::Match((Get-Content "$temp/edge.txt" -Raw), '(?s)<pre id="result">(.*?)</pre>').Groups[1].Value
        if ($result -notmatch '^passed') { throw "Page test '$($case.name)' failed: $(if ($result) { $result } else { 'no result' })" }
        "$($case.name): $result"
    }
    if ($Pictures) {
        $Pictures = (New-Item -ItemType Directory $Pictures -Force).FullName
        # Answer the first question, change two items, and then go to the step. A picture shows only the start of an animation, so stop it.
        $script = "addEventListener('load',()=>setTimeout(()=>{const c=v=>document.querySelector('[data-value=""'+v+'""]').click();c('Q1|0');c('2');c('A2|change');const f=document.querySelector('.field');f.value='Tell the reader first.';f.dispatchEvent(new Event('input',{bubbles:true}));c('A3|decline');c(new URLSearchParams(location.search).get('step'));document.querySelector('.step').classList.remove('enter')},200))"
        $url = Write-Page 'picture' $data $script
        foreach ($theme in 'dark', 'light') {
            $frames = foreach ($width in 744, 360) { foreach ($step in 0, 2, 5) { "<iframe src='$url`?theme=$theme&step=$step' style='width:${width}px;height:900px;border:0'></iframe>" } }
            Write-Text "$temp/all.html" "<body style='margin:0;background:#777;display:flex;flex-wrap:wrap;gap:12px;width:2320px'>$($frames -join '')"
            Invoke-Edge "file:///$("$temp/all.html".Replace('\', '/'))" @('--window-size=2320,1820', "--screenshot=`"$Pictures/$theme.png`"")
            if (-not (Test-Path "$Pictures/$theme.png")) { throw "Edge did not save the picture '$theme.png'." }
        }
        "Pictures: $Pictures"
    }
}
finally { Remove-Item $temp -Recurse -Force -ErrorAction SilentlyContinue }

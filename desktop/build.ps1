param([string]$Compiler="blood",[string]$BgpuRoot=$env:SL_BGPU_ROOT,[switch]$Verify,[switch]$CheckOnly,[switch]$LinkOnly,[switch]$Fetch)
$ErrorActionPreference='Stop'
Push-Location (Join-Path $PSScriptRoot '..')
try {
    if(!$BgpuRoot){throw 'Set SL_BGPU_ROOT to bgpu-native-v0.1.4 Windows x86_64'}
    $BgpuRoot=(Resolve-Path -LiteralPath $BgpuRoot).ProviderPath
    if((Get-FileHash -LiteralPath "$BgpuRoot/lib/wgpu_native.dll").Hash -ne '826AD67722F0689C515EAAC834DFB0BE6D74435282D9C9518120EE62B094B5FC'){throw 'Unexpected bgpu library'}
    foreach($d in @('out/win/code','out/win/ir','out/win/play')){New-Item -ItemType Directory -Force -Path $d | Out-Null}
    $encoding=[Text.UTF8Encoding]::new($false)
    function Write-DesktopInput([string]$path,[string]$code){
        [IO.File]::WriteAllText((Join-Path (Get-Location) "out/win/$path"),$code.Replace([string][char]13,''),$encoding)
    }
    if(!$LinkOnly){
        # Shared sources, with only the browser export names and upload call removed.
        $names='audio banks control cues district eyes feature feature_sound hide light_track render score sculpt shot soles stage tabletop trace unpack visible weather web wide'.Split(' ')
        foreach($name in $names){
            $code=Get-Content -Raw -LiteralPath "engine/$name.blood"
            $code=$code -replace '(?m)^@export\([^\r\n]*\r?\n',''
            if($name -eq 'wide'){$code="namespace projection"+[Environment]::NewLine+$code.Substring($code.IndexOf('// Wide cuts across'))}
            Write-DesktopInput "code/$name.blood" $code
        }
        $ffi=''
        foreach($path in Get-ChildItem -LiteralPath desktop -Filter '*.blood'){
            $code=Get-Content -Raw -LiteralPath $path.FullName
            Write-DesktopInput ('code/'+$path.Name) $code
            $ffi+=$code+[Environment]::NewLine
        }
        $symbols=([regex]::Matches($ffi,'(?:=\s*|@c_(?:fn|symbol)\()"([A-Za-z0-9_]+)"') | ForEach-Object {$_.Groups[1].Value} | Sort-Object -Unique)
        $meta=((Get-Content -LiteralPath engine/package.blood -Raw) -split 'ffi:')[0] -replace 'projection.sessionBytes','projection.main'
        $meta=$meta+'ffi: Ffi { symbols: ["'+($symbols -join '","')+'"] }'+[Environment]::NewLine+'}'+[Environment]::NewLine
        Write-DesktopInput 'code/package.blood' $meta
        Copy-Item -LiteralPath engine/package.lock -Destination out/win/code/package.lock -Force
        Push-Location out/win/code
        try {
            if($Fetch){
                & $Compiler pkg fetch
                if($LASTEXITCODE){throw 'Blood dependency fetch failed'}
            }
            if($Verify -or $CheckOnly){
                & $Compiler --frozen check
                if($LASTEXITCODE){throw 'Blood check failed'}
                & $Compiler --frozen lint
                if($LASTEXITCODE){throw 'Blood lint failed'}
            }
            if($CheckOnly){return}
            & $Compiler --frozen build projection.main --release --emit ir --target x86_64-pc-windows-msvc -o ../ir
            if($LASTEXITCODE){throw 'Blood compilation failed'}
        } finally {Pop-Location}
        $distro=if($env:SL_DISTRO){$env:SL_DISTRO}else{'Ubuntu-24.04'}
        wsl.exe -d $distro -- bash desktop/ir.sh
        if($LASTEXITCODE){throw 'LLVM back end failed'}
    }
    Write-DesktopInput 'light.rc' ('301 RCDATA "site/scene.bin"','302 RCDATA "assets/stage.wgsl"','303 RCDATA "assets/post.wgsl"','101 ICON "out/light.ico"','' -join [Environment]::NewLine)
    $vs=Join-Path ${env:ProgramFiles(x86)} 'Microsoft Visual Studio/2022/BuildTools/VC/Tools/MSVC'
    $sdk=Join-Path ${env:ProgramFiles(x86)} 'Windows Kits/10/Lib'
    $vc=(Get-ChildItem -LiteralPath $vs -Directory |Sort-Object Name -Descending|Select-Object -First 1).FullName
    $kit=(Get-ChildItem -LiteralPath $sdk -Directory |Sort-Object Name -Descending|Select-Object -First 1).FullName
    $rc=Join-Path ${env:ProgramFiles(x86)} "Windows Kits/10/bin/$(Split-Path $kit -Leaf)/x64/rc.exe"
    & $rc /nologo /fo out/win/light.res out/win/light.rc
    if($LASTEXITCODE){throw 'Embedding the assets failed'}
    & "$vc/bin/Hostx64/x64/link.exe" /NOLOGO /SUBSYSTEM:WINDOWS /ENTRY:mainCRTStartup /STACK:67108864 /OPT:REF /OPT:ICF /NODEFAULTLIB:libcmt /MANIFEST:NO "/LIBPATH:$vc/lib/x64" "/LIBPATH:$kit/ucrt/x64" "/LIBPATH:$kit/um/x64" "/OUT:out/win/play/Second Light.exe" /WHOLEARCHIVE:out/win/engine.lib out/win/ir/blood0.res out/win/light.res kernel32.lib synchronization.lib bcrypt.lib ws2_32.lib legacy_stdio_definitions.lib msvcrt.lib ucrt.lib vcruntime.lib winmm.lib user32.lib gdi32.lib shell32.lib ole32.lib "$BgpuRoot/lib/wgpu_native.dll.lib"
    if($LASTEXITCODE){throw 'Windows link failed'}
    Copy-Item -LiteralPath "$BgpuRoot/lib/wgpu_native.dll","$BgpuRoot/LICENSE","$BgpuRoot/THIRD-PARTY-NOTICES.md" -Destination out/win/play -Force
    Copy-Item -LiteralPath desktop/PLAY.txt -Destination out/win/play -Force
    Get-Item -LiteralPath 'out/win/play/Second Light.exe' | Select-Object Name,Length
} finally {Pop-Location}

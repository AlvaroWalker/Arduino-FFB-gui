# Windows wrapper:  .\tools\build_gui.ps1 all [--export]
$ErrorActionPreference = "Stop"
python "$PSScriptRoot\build_gui.py" @args
exit $LASTEXITCODE

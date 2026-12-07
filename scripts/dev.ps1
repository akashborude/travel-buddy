# Windows PowerShell helper (no Docker needed).  Usage:  .\scripts\dev.ps1 setup | api | web | test | seed | fix-coords | photos | admin
param([Parameter(Mandatory = $true)][ValidateSet('setup', 'api', 'web', 'test', 'seed', 'fix-coords', 'photos', 'admin')][string]$Task)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$py = Join-Path $root 'backend\.venv\Scripts\python.exe'

switch ($Task) {
  'setup' {
    Push-Location (Join-Path $root 'backend')
    python -m venv .venv
    & $py -m pip install -r requirements-dev.txt
    if (-not (Test-Path .env)) { Copy-Item .env.example .env }
    & $py -m alembic upgrade head
    & $py -m scripts.seed
    Pop-Location
    Push-Location (Join-Path $root 'frontend'); npm install; Pop-Location
    Write-Host "Setup done. Next: .\scripts\dev.ps1 admin   then   .\scripts\dev.ps1 api   and   .\scripts\dev.ps1 web" -ForegroundColor Green
  }
  'api'    { Push-Location (Join-Path $root 'backend'); & $py -m alembic upgrade head; & $py -m uvicorn app.main:app --reload --port 8000; Pop-Location }
  'web'    { Push-Location (Join-Path $root 'frontend'); npm run dev; Pop-Location }
  'test'   { Push-Location (Join-Path $root 'backend'); & $py -m ruff check .; & $py -m pytest -q; Pop-Location; Push-Location (Join-Path $root 'frontend'); npm run typecheck; npm run build; Pop-Location }
  'seed'   { Push-Location (Join-Path $root 'backend'); & $py -m scripts.seed; Pop-Location }
  'fix-coords' { Push-Location (Join-Path $root 'backend'); & $py -m scripts.fix_coordinates; Pop-Location }
  'photos' { Push-Location (Join-Path $root 'frontend'); node scripts/make-seed-photos.mjs; Pop-Location; Push-Location (Join-Path $root 'backend'); & $py -m scripts.seed --photos; Pop-Location }
  'admin'  { Push-Location (Join-Path $root 'backend'); & $py -m scripts.create_admin; Pop-Location }
}

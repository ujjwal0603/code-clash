$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$tools = Join-Path $PSScriptRoot '.local-tools'
$binary = Join-Path $tools 'node_modules\@embedded-postgres\windows-x64\native\bin\pg_ctl.exe'
$data = Join-Path $tools 'data'
if ((Test-Path -LiteralPath $binary) -and (Test-Path -LiteralPath $data)) {
  & $binary status -D $data
  if ($LASTEXITCODE -ne 0) {
    & $binary start -D $data -l (Join-Path $tools 'database.log') -o '-p 55432 -h 127.0.0.1' -w
    if ($LASTEXITCODE -ne 0) { throw 'Local PostgreSQL did not start' }
  }
  $env:Path = (Join-Path $tools 'node_modules\.bin') + ';' + $env:Path
} else {
  docker compose up -d --wait db
  if ($LASTEXITCODE -ne 0) { throw 'Start Docker Desktop first' }
}
if (!(Test-Path -LiteralPath '.env')) { Copy-Item -LiteralPath '.env.example' -Destination '.env' }
if (!(Test-Path -LiteralPath 'node_modules')) { pnpm.cmd install --frozen-lockfile }
pnpm.cmd db:migrate
if ($LASTEXITCODE -ne 0) { throw 'Migration failed' }
pnpm.cmd db:seed
if ($LASTEXITCODE -ne 0) { throw 'Seeding failed' }
pnpm.cmd dev

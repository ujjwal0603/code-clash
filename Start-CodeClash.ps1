$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath $PSScriptRoot
$tools = Join-Path $PSScriptRoot '.local-tools'
$binary = Join-Path $tools 'pg\bin\pg_ctl.exe'
$data = Join-Path $tools 'data'
if ((Test-Path -LiteralPath $binary) -and (Test-Path -LiteralPath $data)) {
  & $binary status -D $data
  if ($LASTEXITCODE -ne 0) {
    & $binary start -D $data -l (Join-Path $tools 'database.log') -o '-p 55581 -h 127.0.0.1 -N 104 -B 4096' -w
    if ($LASTEXITCODE -ne 0) { throw 'Local PostgreSQL did not start' }
  }
  $env:Path = (Join-Path $tools 'node_modules\.bin') + ';' + $env:Path
} else {
  docker compose up -d --wait db
  if ($LASTEXITCODE -ne 0) { throw 'Start Docker Desktop first' }
}
if (!(Test-Path -LiteralPath '.env')) { Copy-Item -LiteralPath '.env.example' -Destination '.env' }
if ($env:DATABASE_URL -or $env:NODE_ENV -eq 'production') { throw 'Open a development shell with no inherited DATABASE_URL or production mode.' }
if (!(Select-String -LiteralPath .env -Pattern '^DATABASE_URL=postgres(ql)?://[^/]+@127\.0\.0\.1:55581/' -Quiet)) {throw 'This preview launcher requires the isolated local database on port 55581.'}
if (!(Test-Path -LiteralPath 'node_modules')) { pnpm.cmd install --frozen-lockfile }
node --import tsx packages/db/setup.ts migrate
if ($LASTEXITCODE -ne 0) { throw 'Migration failed' }
node --import tsx packages/db/setup.ts seed
if ($LASTEXITCODE -ne 0) { throw 'Seeding failed' }
node scripts/dev.mjs

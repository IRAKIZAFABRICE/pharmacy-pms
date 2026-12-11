$ErrorActionPreference = 'Stop'

foreach ($name in @('Pharmacy PMS.exe', 'postgres.exe', 'electron.exe')) {
  try {
    & taskkill.exe /F /T /IM $name 2>$null | Out-Null
  } catch {
    # These application processes are commonly not running.
  }
}

$listenerPids = @(
  Get-NetTCPConnection -LocalPort 3001 -State Listen -ErrorAction SilentlyContinue |
    Select-Object -ExpandProperty OwningProcess -Unique
)

if ($listenerPids.Count -eq 0) {
  exit 0
}

$processes = @(Get-CimInstance -ClassName Win32_Process)
$processById = @{}
foreach ($process in $processes) {
  $processById[[int]$process.ProcessId] = $process
}

foreach ($listenerPid in $listenerPids) {
  $listener = $processById[[int]$listenerPid]
  $isProjectBackend = $listener -and
    $listener.CommandLine -match '(?i)packages[\\/]+backend[\\/]+.*(?:ts-node.*src[\\/]+index\.ts|nodemon.*index\.ts)'

  if (-not $isProjectBackend) {
    $name = if ($listener) { $listener.Name } else { 'unknown process' }
    throw "Port 3001 is occupied by PID $listenerPid ($name), not the PMS backend. It was not stopped."
  }

  $current = $listener
  $backendRunner = $null
  for ($depth = 0; $depth -lt 12 -and $current; $depth++) {
    if ($current.Name -match '^node(\.exe)?$' -and $current.CommandLine -match '(?i)nodemon') {
      $backendRunner = $current
      break
    }

    $current = $processById[[int]$current.ParentProcessId]
  }

  $stopPid = if ($backendRunner) { $backendRunner.ProcessId } else { $listenerPid }
  & taskkill.exe /F /T /PID $stopPid | Out-Null
  if ($LASTEXITCODE -ne 0) {
    throw "Could not stop the stale PMS backend process (PID $stopPid) on port 3001."
  }
}

for ($attempt = 0; $attempt -lt 10; $attempt++) {
  $remaining = @(
    Get-NetTCPConnection -LocalPort 3001 -State Listen -ErrorAction SilentlyContinue
  )
  if ($remaining.Count -eq 0) {
    exit 0
  }
  Start-Sleep -Milliseconds 250
}

throw 'Port 3001 is still occupied after stopping the PMS backend. Check the listener before starting dev servers.'

$developmentCommandPattern = '(?i)(\byarn\b|\bnpm\b|\bpnpm\b|\bvite\b|\bwebpack\b|\bnodemon\b|\bts-node\b|\btsx\b|\bnext\b|\breact-scripts\b|\bconcurrently\b|\bprisma\b|docker compose|dotnet watch|cargo watch|go run)'
$developmentProcessPattern = '^(node|postgres|postmaster|electron|docker|com\.docker\.backend|python|pythonw|java|dotnet|go|cargo|rustc)(\.exe)?$'

Write-Host "Running development processes - $(Get-Date -Format 'yyyy-MM-dd HH:mm:ss')"

$processes = Get-CimInstance -ClassName Win32_Process -ErrorAction Stop |
  Where-Object {
    $_.Name -match $developmentProcessPattern -or
    $_.CommandLine -match $developmentCommandPattern
  } |
  Sort-Object Name, ProcessId

if ($processes) {
  $processes |
    Select-Object ProcessId, ParentProcessId, Name, CreationDate |
    Format-Table -Wrap -AutoSize
} else {
  Write-Host 'No matching development processes are currently running.'
}

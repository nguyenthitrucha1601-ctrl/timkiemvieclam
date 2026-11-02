$ErrorActionPreference = 'Stop'
$projectRoot = $PSScriptRoot
$statePath = Join-Path $projectRoot '.dev/pids.json'
if (!(Test-Path -LiteralPath $statePath)) { Write-Output 'Không có phiên do start-dev.ps1 quản lý.'; return }
$state = Get-Content -LiteralPath $statePath -Raw | ConvertFrom-Json
if ($state.Root -ne $projectRoot) { throw 'Thư mục trong thông tin tiến trình không khớp dự án.' }
foreach ($processId in @($state.Backend, $state.Frontend)) {
    $process = Get-CimInstance Win32_Process -Filter "ProcessId=$processId"
    if ($process -and $process.CommandLine.Contains($projectRoot)) { Stop-Process -Id $processId }
}
Remove-Item -LiteralPath $statePath
Write-Output 'Đã dừng Website tìm kiếm việc làm.'

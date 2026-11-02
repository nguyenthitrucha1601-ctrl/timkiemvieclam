param(
    [string]$ApiBase = 'http://localhost:8081/api',
    [string]$Email = 'nam@trucha.local',
    [string]$Password = $(if ($env:LEGACY13_DEMO_PASSWORD) { $env:LEGACY13_DEMO_PASSWORD } else { '123456' }),
    [int]$Days = 60,
    [switch]$Apply
)

$ErrorActionPreference = 'Stop'
$uri = [Uri]$ApiBase
if ($uri.Scheme -ne 'http' -or $uri.Host -notin @('localhost', '127.0.0.1') -or $uri.AbsolutePath.TrimEnd('/') -ne '/api') {
    throw 'ApiBase must be a local HTTP URL ending in /api.'
}
if ($Days -lt 1 -or $Days -gt 365) { throw 'Days must be between 1 and 365.' }

$session = New-Object Microsoft.PowerShell.Commands.WebRequestSession
function Invoke-Api([string]$Path, [string]$Method = 'GET', $Body) {
    $params = @{ Uri = ($ApiBase.TrimEnd('/') + $Path); Method = $Method; WebSession = $session }
    if ($null -ne $Body) {
        $params.ContentType = 'application/json'
        $params.Body = ($Body | ConvertTo-Json -Depth 8 -Compress)
    }
    $response = Invoke-RestMethod @params
    if ($response.success -ne $true) { throw "API failed: $Path - $($response.message)" }
    return $response.data
}

$null = Invoke-Api '/auth/login' 'POST' @{ email = $Email; password = $Password }
$catalogs = Invoke-Api '/employer/catalogs'
$jobs = @(Invoke-Api '/employer/jobs')
$title = 'Demo UAT - Kiem thu quy trinh tuyen dung'
$existing = $jobs | Where-Object { $_.title -eq $title } | Select-Object -First 1
$expiresAt = (Get-Date).Date.AddDays($Days).ToString('yyyy-MM-dd')

if ($existing -and ([datetime]$existing.expires_at -ge (Get-Date).Date) -and $existing.status -eq 'OPEN') {
    Write-Output "UAT job already exists: id=$($existing.id), expires=$($existing.expires_at)"
    exit 0
}

$category = @($catalogs.categories) | Select-Object -First 1
$location = @($catalogs.locations) | Select-Object -First 1
$skills = @($catalogs.skills) | Select-Object -First 3 | ForEach-Object { [int]$_.id }
if (-not $category -or -not $location) { throw 'The database has no category or location for a UAT job.' }
$body = @{
    title = $title
    description = 'Tin UAT dung de kiem tra tim viec, xem chi tiet, luu tin va ung tuyen.'
    requirements = 'Dung cho kich ban demo ung vien va nha tuyen dung.'
    benefits = 'Du lieu kiem thu, khong phai tin tuyen dung that.'
    categoryId = [int]$category.id
    locationId = [int]$location.id
    workType = 'Toan thoi gian'
    level = 'Nhan vien'
    headcount = 2
    salaryMin = 10000000
    salaryMax = 18000000
    expiresAt = $expiresAt
    skillIds = $skills
}

Write-Output "Planned UAT job: '$title', expires=$expiresAt, category=$($category.id), location=$($location.id)."
if (-not $Apply) {
    Write-Output 'Dry run only. Re-run with -Apply to create the job through the employer API.'
    exit 0
}
$created = Invoke-Api '/employer/jobs' 'POST' $body
Write-Output "Created UAT job: id=$($created.id). Set LEGACY13_JOB_ID=$($created.id) for the job-detail UI test."

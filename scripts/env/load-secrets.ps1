param([string]$Profile="dev")
$envFile=".env.$Profile"
if (!(Test-Path $envFile)) { Write-Host "Missing $envFile"; exit 1 }
Get-Content $envFile | ForEach-Object {
  if ($_ -match "=") {
    $p=$_.Split("=")
    [System.Environment]::SetEnvironmentVariable($p[0],$p[1])
  }
}

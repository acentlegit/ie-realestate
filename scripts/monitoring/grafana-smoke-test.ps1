Invoke-RestMethod "$env:GRAFANA_URL/api/health" | Out-Null
Write-Host "Grafana OK"

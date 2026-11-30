param([string]$Base = "http://127.0.0.1:8787")
$ErrorActionPreference = "Continue"
$img = Join-Path $PSScriptRoot "..\..\assets\chicken.jpg"
$results = New-Object System.Collections.Generic.List[string]
function Add($label, $value) { $results.Add("$label => $value") }

$token = (curl.exe -s -X POST "$Base/v1/auth/anonymous" | ConvertFrom-Json).token
$h = "Authorization: Bearer $token"
$tmp = [IO.Path]::GetTempPath()

$upload = (curl.exe -s -X POST "$Base/v1/uploads" -H $h -H "Content-Type: image/jpeg" --data-binary "@$img" | ConvertFrom-Json).uploadId
Add "upload" $upload

$recFile = Join-Path $tmp "smoke-rec.json"
[IO.File]::WriteAllText($recFile, (@{ uploadId = $upload } | ConvertTo-Json -Compress))
$recId = (curl.exe -s -X POST "$Base/v1/recognitions" -H $h -H "Content-Type: application/json" --data-binary "@$recFile" | ConvertFrom-Json).id
Add "recognition" $recId

$confFile = Join-Path $tmp "smoke-conf.json"
[IO.File]::WriteAllText($confFile, '{"servings":2,"unit":"US","kitchen":"Warm & natural","host":"Hands only","voice":"English (US)"}')
$previewId = (curl.exe -s -X POST "$Base/v1/recognitions/$recId/preview" -H $h -H "Content-Type: application/json" --data-binary "@$confFile" | ConvertFrom-Json).id
Add "preview" $previewId
Start-Sleep -Seconds 6
$status = (curl.exe -s "$Base/v1/previews/$previewId" -H $h | ConvertFrom-Json).status
Add "preview status" $status
Add "me" (curl.exe -s "$Base/v1/me" -H $h)
Add "cancel succeeded preview (expect 409)" (curl.exe -s -o NUL -w "%{http_code}" -X POST "$Base/v1/previews/$previewId/cancel" -H $h)
Add "delete succeeded preview (expect 204)" (curl.exe -s -o NUL -w "%{http_code}" -X DELETE "$Base/v1/previews/$previewId" -H $h)

$other = (curl.exe -s -X POST "$Base/v1/auth/anonymous" | ConvertFrom-Json).token
Add "other user reads my preview (expect 404)" (curl.exe -s -o NUL -w "%{http_code}" "$Base/v1/previews/$previewId" -H "Authorization: Bearer $other")
Add "other user uses my recognition (expect 404)" (curl.exe -s -o NUL -w "%{http_code}" -X POST "$Base/v1/recognitions/$recId/preview" -H "Authorization: Bearer $other" -H "Content-Type: application/json" --data-binary "@$confFile")

$results | Set-Content -Path (Join-Path $tmp "smoke-results.txt") -Encoding UTF8
$results | ForEach-Object { Write-Output $_ }

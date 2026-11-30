# Local fake of the Volcano Ark endpoints used by the backend, for offline testing only.
# Serves: POST /api/v3/chat/completions (storyboard planner)
#         POST /api/v3/images/generations (reference stills; returns an http:// URL on purpose)
param([int]$Port = 18080)
$listener = [System.Net.HttpListener]::new()
$listener.Prefixes.Add("http://127.0.0.1:$Port/")
$listener.Start()
Write-Output "fake-ark listening on $Port"

$plan = @{
  style_notes = "Warm natural light, neutral palette, slow push-in."
  video_prompt = "Vertical 9:16 cooking video, about 10 seconds. Lemon herb chicken."
  scenes = @(
    @{ index = 1; title = "Season"; action = "Season chicken"; reference_image_prompt = "raw chicken seasoned"; duration_sec = 3; overlay_text = "Season" },
    @{ index = 2; title = "Sear"; action = "Sear chicken"; reference_image_prompt = "golden chicken in pan"; duration_sec = 3; overlay_text = "Sear" },
    @{ index = 3; title = "Plate"; action = "Plate it"; reference_image_prompt = "plated chicken with lemon"; duration_sec = 4; overlay_text = "Plate" }
  )
} | ConvertTo-Json -Depth 6 -Compress

while ($true) {
  $ctx = $listener.GetContext()
  $req = $ctx.Request
  $reader = New-Object IO.StreamReader($req.InputStream, $req.ContentEncoding)
  $body = $reader.ReadToEnd()
  $path = $req.Url.AbsolutePath
  if ($path -eq "/api/v3/chat/completions") {
    $content = @{ choices = @(@{ message = @{ role = "assistant"; content = $plan } }) } | ConvertTo-Json -Depth 6 -Compress
  } elseif ($path -eq "/api/v3/images/generations") {
    $content = '{"model":"fake","data":[{"url":"http://127.0.0.1:' + $Port + '/img.png","size":"1024x1792"}]}'
  } else {
    $ctx.Response.StatusCode = 404
    $ctx.Response.Close()
    continue
  }
  $bytes = [Text.Encoding]::UTF8.GetBytes($content)
  $ctx.Response.ContentType = "application/json"
  $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
  $ctx.Response.Close()
}

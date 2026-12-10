# Простий локальний сервер для перегляду сайту без Node.js / Python.
# Запуск: powershell -ExecutionPolicy Bypass -File serve.ps1 [-Port 8080]
# POST-запити (форма контактів) отримують відповідь 200 — імітація Netlify Forms.
param([int]$Port = 8080)

$root = $PSScriptRoot
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:$Port/")
$listener.Start()
Write-Host "КаваLab: http://localhost:$Port/  (Ctrl+C — зупинити)"

$types = @{
  '.html' = 'text/html; charset=utf-8'; '.css' = 'text/css; charset=utf-8'
  '.js' = 'text/javascript; charset=utf-8'; '.json' = 'application/json; charset=utf-8'
  '.svg' = 'image/svg+xml'; '.png' = 'image/png'; '.ico' = 'image/x-icon'
  '.txt' = 'text/plain; charset=utf-8'; '.xml' = 'application/xml; charset=utf-8'
}

try {
  while ($listener.IsListening) {
    $ctx = $listener.GetContext()
    $req = $ctx.Request
    $res = $ctx.Response
    try {
      if ($req.HttpMethod -eq 'POST') {
        $res.StatusCode = 200
        $bytes = [Text.Encoding]::UTF8.GetBytes('OK')
      } else {
        $path = [Uri]::UnescapeDataString($req.Url.AbsolutePath).TrimStart('/')
        if ($path -eq '') { $path = 'index.html' }
        $full = [IO.Path]::GetFullPath((Join-Path $root $path))
        if (-not $full.StartsWith($root) -or -not (Test-Path $full -PathType Leaf)) {
          $res.StatusCode = 404
          $full = Join-Path $root '404.html'
        }
        $ext = [IO.Path]::GetExtension($full).ToLower()
        $res.ContentType = if ($types.ContainsKey($ext)) { $types[$ext] } else { 'application/octet-stream' }
        $bytes = [IO.File]::ReadAllBytes($full)
      }
      $res.OutputStream.Write($bytes, 0, $bytes.Length)
    } catch {
      $res.StatusCode = 500
    } finally {
      $res.Close()
    }
  }
} finally {
  $listener.Stop()
}

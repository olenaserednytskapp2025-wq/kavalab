# Простий локальний сервер для перегляду сайту без Node.js / Python.
# Запуск: подвійний клік по «start.bat» або
#   powershell -ExecutionPolicy Bypass -File serve.ps1 [-Port 5500] [-NoBrowser]
# Якщо порт зайнятий іншою програмою, сервер сам бере наступний вільний.
# POST-запити (форма контактів) отримують відповідь 200 — імітація Netlify Forms.
param([int]$Port = 5500, [switch]$NoBrowser)

$root = $PSScriptRoot
$listener = $null
for ($p = $Port; $p -lt $Port + 20; $p++) {
  $candidate = New-Object System.Net.HttpListener
  $candidate.Prefixes.Add("http://localhost:$p/")
  try {
    $candidate.Start()
    $listener = $candidate
    $Port = $p
    break
  } catch {
    $candidate.Close()
  }
}
if (-not $listener) {
  Write-Host "Не вдалося знайти вільний порт у діапазоні $Port-$($Port + 19)." -ForegroundColor Red
  Read-Host 'Натисніть Enter, щоб закрити'
  exit 1
}

$url = "http://localhost:$Port/"
Write-Host ''
Write-Host "  КаваLab запущено: $url" -ForegroundColor Green
Write-Host '  Не закривайте це вікно, поки переглядаєте сайт. Зупинити: Ctrl+C.'
Write-Host ''
if (-not $NoBrowser) { Start-Process $url }

$types = @{
  '.html' = 'text/html; charset=utf-8'; '.css' = 'text/css; charset=utf-8'
  '.js' = 'text/javascript; charset=utf-8'; '.json' = 'application/json; charset=utf-8'
  '.svg' = 'image/svg+xml'; '.png' = 'image/png'; '.ico' = 'image/x-icon'
  '.pdf' = 'application/pdf'; '.txt' = 'text/plain; charset=utf-8'; '.xml' = 'application/xml; charset=utf-8'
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

# Sirve esta carpeta en http://localhost:8765 para probar la aplicación en el ordenador.
# Uso: pwsh -File servir.ps1   (Ctrl+C para parar)
$raiz = $PSScriptRoot
$tipos = @{ '.html' = 'text/html; charset=utf-8'; '.js' = 'text/javascript; charset=utf-8'; '.webmanifest' = 'application/manifest+json'; '.png' = 'image/png'; '.json' = 'application/json' }
$servidor = [System.Net.HttpListener]::new()
$servidor.Prefixes.Add('http://localhost:8765/')
$servidor.Start()
Write-Host 'Abierto en http://localhost:8765  (Ctrl+C para parar)'
try {
  while ($servidor.IsListening) {
    $ctx = $servidor.GetContext()
    try {
    $ruta = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath).TrimStart('/')
    if ($ruta -eq '') { $ruta = 'index.html' }
    $archivo = [IO.Path]::GetFullPath((Join-Path $raiz $ruta))
    if ($archivo.StartsWith($raiz) -and (Test-Path $archivo -PathType Leaf)) {
      $bytes = [IO.File]::ReadAllBytes($archivo)
      $ext = [IO.Path]::GetExtension($archivo)
      $ctx.Response.ContentType = if ($tipos[$ext]) { $tipos[$ext] } else { 'application/octet-stream' }
      $ctx.Response.Headers['Cache-Control'] = 'no-cache'
      if ($ctx.Request.HttpMethod -ne 'HEAD') { $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length) }
    } else { $ctx.Response.StatusCode = 404 }
    $ctx.Response.Close()
    } catch { Write-Host "Aviso: $($_.Exception.Message)" }
  }
} finally { $servidor.Stop() }

param(
    [switch]$NoBrowser
)

$ErrorActionPreference = 'Stop'
$siteRoot = [System.IO.Path]::GetFullPath($PSScriptRoot)
$sitePrefix = $siteRoot.TrimEnd('\') + '\'
$utf8 = New-Object System.Text.UTF8Encoding($false)
$listener = $null
$sitePort = 0

foreach ($candidatePort in 8742..8782) {
    $candidateListener = New-Object System.Net.Sockets.TcpListener([System.Net.IPAddress]::Loopback, $candidatePort)
    try {
        $candidateListener.Server.ExclusiveAddressUse = $true
        $candidateListener.Start(64)
        $listener = $candidateListener
        $sitePort = $candidatePort
        break
    }
    catch {
        $candidateListener.Stop()
    }
}

if ($null -eq $listener) {
    throw 'No free local port in the range 8742-8782, or local socket access was denied.'
}

$mimeTypes = @{
    '.html' = 'text/html; charset=utf-8'
    '.htm' = 'text/html; charset=utf-8'
    '.css' = 'text/css; charset=utf-8'
    '.js' = 'text/javascript; charset=utf-8'
    '.mjs' = 'text/javascript; charset=utf-8'
    '.json' = 'application/json; charset=utf-8'
    '.map' = 'application/json; charset=utf-8'
    '.txt' = 'text/plain; charset=utf-8'
    '.svg' = 'image/svg+xml'
    '.webp' = 'image/webp'
    '.png' = 'image/png'
    '.jpg' = 'image/jpeg'
    '.jpeg' = 'image/jpeg'
    '.gif' = 'image/gif'
    '.avif' = 'image/avif'
    '.ico' = 'image/x-icon'
    '.woff' = 'font/woff'
    '.woff2' = 'font/woff2'
    '.ttf' = 'font/ttf'
    '.otf' = 'font/otf'
    '.eot' = 'application/vnd.ms-fontobject'
    '.xml' = 'application/xml; charset=utf-8'
}

$routes = @{
    '/' = 'index.html'
    '/products' = 'pages/products.html'
    '/feedback' = 'pages/feedback.html'
    '/faq' = 'pages/faq.html'
    '/status' = 'pages/status.html'
    '/cart' = 'pages/cart.html'
}

function Send-Bytes {
    param($Context, [int]$Status, [string]$ContentType, [byte[]]$Bytes)
    $reasons = @{ 200 = 'OK'; 302 = 'Found'; 400 = 'Bad Request'; 403 = 'Forbidden'; 404 = 'Not Found'; 405 = 'Method Not Allowed'; 413 = 'Content Too Large'; 431 = 'Request Header Fields Too Large'; 500 = 'Internal Server Error' }
    $reason = $reasons[$Status]
    if (-not $reason) { $reason = 'Response' }
    $header = "HTTP/1.1 $Status $reason`r`nContent-Type: $ContentType`r`nContent-Length: $($Bytes.Length)`r`nConnection: close`r`nX-Content-Type-Options: nosniff`r`nCache-Control: no-cache`r`n"
    if ($Context.Location) { $header += "Location: $($Context.Location)`r`n" }
    $header += "`r`n"
    $headerBytes = [System.Text.Encoding]::ASCII.GetBytes($header)
    $Context.Responded = $true
    $Context.Stream.Write($headerBytes, 0, $headerBytes.Length)
    if ($Context.Method -ne 'HEAD' -and $Bytes.Length -gt 0) {
        $Context.Stream.Write($Bytes, 0, $Bytes.Length)
    }
    $Context.Stream.Flush()
}

function Send-Text {
    param($Context, [int]$Status, [string]$Text, [string]$ContentType = 'text/plain; charset=utf-8')
    Send-Bytes $Context $Status $ContentType $utf8.GetBytes($Text)
}

function Resolve-SiteFile {
    param([string]$RequestPath)
    if ($RequestPath.IndexOf([char]0) -ge 0 -or $RequestPath.Contains('\') -or $RequestPath.Contains(':')) {
        return $null
    }
    $segments = $RequestPath.Split('/')
    if ($segments -contains '..' -or $segments -contains '.') {
        return $null
    }
    $routePath = $RequestPath.TrimEnd('/')
    if ($routePath -eq '') { $routePath = '/' }
    if ($routes.ContainsKey($routePath)) {
        $relativePath = $routes[$routePath]
    }
    else {
        $relativePath = $RequestPath.TrimStart('/').Replace('/', '\')
    }
    $fullPath = [System.IO.Path]::GetFullPath([System.IO.Path]::Combine($siteRoot, $relativePath))
    if (-not $fullPath.StartsWith($sitePrefix, [System.StringComparison]::OrdinalIgnoreCase)) {
        return $null
    }
    $pathItem = $fullPath
    while ($pathItem -ne $siteRoot) {
        if (Test-Path -LiteralPath $pathItem) {
            $item = Get-Item -LiteralPath $pathItem -Force
            if (($item.Attributes -band [System.IO.FileAttributes]::ReparsePoint) -ne 0) {
                return $null
            }
        }
        $pathItem = [System.IO.Path]::GetDirectoryName($pathItem)
    }
    return $fullPath
}

$siteUrl = "http://127.0.0.1:$sitePort/"
Write-Host ''
Write-Host "kpt market local: $siteUrl"
Write-Host "PowerShell: $($PSVersionTable.PSVersion)"
Write-Host 'Press Ctrl+C or close this window to stop the local server.'
Write-Host 'Authentication and payments are demonstration only.'
Write-Host ''

if (-not $NoBrowser) {
    Start-Process $siteUrl
}

try {
    while ($true) {
        while (-not $listener.Pending()) { Start-Sleep -Milliseconds 30 }
        $client = $listener.AcceptTcpClient()
        $client.NoDelay = $true
        $stream = $client.GetStream()
        $stream.ReadTimeout = 5000
        $stream.WriteTimeout = 5000
        $context = @{ Stream = $stream; Method = 'GET'; Location = $null; Responded = $false }
        try {
            $headerBuffer = New-Object 'System.Collections.Generic.List[byte]'
            while ($true) {
                $nextByte = $stream.ReadByte()
                if ($nextByte -lt 0) { throw 'Incomplete request.' }
                $headerBuffer.Add([byte]$nextByte)
                $count = $headerBuffer.Count
                if ($count -ge 4 -and $headerBuffer[$count - 4] -eq 13 -and $headerBuffer[$count - 3] -eq 10 -and $headerBuffer[$count - 2] -eq 13 -and $headerBuffer[$count - 1] -eq 10) { break }
                if ($count -gt 32768) { break }
            }
            if ($headerBuffer.Count -gt 32768) {
                Send-Text $context 431 'Request headers are too large.'
                continue
            }
            $headerText = [System.Text.Encoding]::ASCII.GetString($headerBuffer.ToArray())
            $requestLine = ($headerText -split "`r`n", 2)[0]
            if ($requestLine -notmatch '^([A-Z]+) (/[^ ]*) HTTP/1\.[01]$') {
                Send-Text $context 400 'Invalid HTTP request.'
                continue
            }
            $method = $matches[1]
            $requestTarget = $matches[2]
            $context.Method = $method
            $requestPath = [System.Uri]::UnescapeDataString(($requestTarget -split '\?', 2)[0])
            $bodyLength = 0L
            $lengthMatch = [System.Text.RegularExpressions.Regex]::Match($headerText, '(?im)^Content-Length:\s*(\d+)\s*$')
            if ($lengthMatch.Success) {
                if (-not [long]::TryParse($lengthMatch.Groups[1].Value, [ref]$bodyLength) -or $bodyLength -gt 1048576) {
                    Send-Text $context 413 'Request body is too large.'
                    continue
                }
            }
            if ($bodyLength -gt 0) {
                # Drain without decoding or retaining form values so closing TCP does not reset the response.
                $discardBuffer = New-Object byte[] 8192
                try {
                    while ($bodyLength -gt 0) {
                        $read = $stream.Read($discardBuffer, 0, [int][Math]::Min($bodyLength, $discardBuffer.Length))
                        if ($read -le 0) { throw 'Incomplete request body.' }
                        $bodyLength -= $read
                    }
                }
                finally {
                    [Array]::Clear($discardBuffer, 0, $discardBuffer.Length)
                }
            }
            if ($requestPath -eq '/health' -and ($method -eq 'GET' -or $method -eq 'HEAD')) {
                Send-Text $context 200 ('{"ok":true,"port":' + $sitePort + '}') 'application/json; charset=utf-8'
                continue
            }
            if ($requestPath -eq '/api' -or $requestPath.StartsWith('/api/')) {
                Send-Text $context 200 '{"success":false,"demo":true,"error":"Local interface demo: authentication, orders and payments are unavailable."}' 'application/json; charset=utf-8'
                continue
            }
            if ($method -ne 'GET' -and $method -ne 'HEAD') {
                Send-Text $context 405 'Method not allowed.'
                continue
            }
            if ($requestPath -eq '/customer' -or $requestPath.StartsWith('/customer/')) {
                $backPath = $requestPath.Substring('/customer'.Length).Trim('/')
                if ($backPath -eq '') { $backPath = 'dashboard' }
                $context.Location = '/?login=1&back=' + [System.Uri]::EscapeDataString($backPath)
                Send-Bytes $context 302 'text/plain; charset=utf-8' ([byte[]]@())
                continue
            }
            $filePath = Resolve-SiteFile $requestPath
            if ($null -eq $filePath) {
                Send-Text $context 403 'Forbidden.'
                continue
            }
            if (-not [System.IO.File]::Exists($filePath)) {
                Send-Text $context 404 'Page not found.'
                continue
            }
            $extension = [System.IO.Path]::GetExtension($filePath).ToLowerInvariant()
            $contentType = 'application/octet-stream'
            if ($mimeTypes.ContainsKey($extension)) { $contentType = $mimeTypes[$extension] }
            Send-Bytes $context 200 $contentType ([System.IO.File]::ReadAllBytes($filePath))
        }
        catch {
            if (-not $context.Responded) {
                try { Send-Text $context 500 'Local server error.' } catch {}
            }
        }
        finally {
            $stream.Dispose()
            $client.Close()
        }
    }
}
finally {
    $listener.Stop()
}

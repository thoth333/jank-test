# Builds feed-sized images (40 photos, 30 avatars) from ../shared-assets into public/img.
# Distinct files, so the WebView has to decode new images while scrolling, as in a real feed.
Add-Type -AssemblyName System.Drawing
$src = Join-Path $PSScriptRoot '..\..\shared-assets'
$out = Join-Path $PSScriptRoot '..\public\img'
New-Item -ItemType Directory -Force $out | Out-Null

$jpeg = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$params = New-Object System.Drawing.Imaging.EncoderParameters 1
$params.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter ([System.Drawing.Imaging.Encoder]::Quality), ([long]78)

function Save-Variant($i, $w, $h, $path) {
    $img = [System.Drawing.Image]::FromFile((Join-Path $src "img$($i % 8).jpg"))
    $bmp = New-Object System.Drawing.Bitmap $w, $h
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.InterpolationMode = 'HighQualityBicubic'
    $cropW = 1400 + ($i % 5) * 200
    $cropH = [int]($cropW * $h / $w)
    $x = ($i * 137) % (2400 - $cropW + 1)
    $y = ($i * 251) % (2400 - $cropH + 1)
    $g.DrawImage($img, (New-Object System.Drawing.Rectangle 0, 0, $w, $h), $x, $y, $cropW, $cropH, 'Pixel')
    $tint = [System.Drawing.Color]::FromArgb(70, ($i * 67) % 256, ($i * 131) % 256, ($i * 199) % 256)
    $brush = New-Object System.Drawing.SolidBrush $tint
    $g.FillRectangle($brush, 0, 0, $w, $h)
    $font = New-Object System.Drawing.Font 'Segoe UI', ([single]($w / 8)), ([System.Drawing.FontStyle]::Bold)
    $g.DrawString("$i", $font, [System.Drawing.Brushes]::White, 8, 4)
    $bmp.Save($path, $jpeg, $params)
    $font.Dispose(); $brush.Dispose(); $g.Dispose(); $bmp.Dispose(); $img.Dispose()
}

$heights = 1080, 810, 608
foreach ($i in 0..39) { Save-Variant $i 1080 $heights[$i % 3] (Join-Path $out "p$i.jpg") }
foreach ($i in 0..29) { Save-Variant $i 144 144 (Join-Path $out "a$i.jpg") }

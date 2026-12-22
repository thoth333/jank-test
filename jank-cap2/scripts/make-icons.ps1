# Launcher icon: an SNS speech bubble holding the Capacitor mark, on the default Capacitor grid.
Add-Type -AssemblyName System.Drawing
$res = Join-Path $PSScriptRoot '..\android\app\src\main\res'

function P($x, $y) { New-Object System.Drawing.PointF $x, $y }

# The whole design is drawn on the 432px adaptive-icon canvas.
function Draw-Art($g) {
    $pen = New-Object System.Drawing.Pen ([System.Drawing.Color]::FromArgb(232, 235, 239)), 2
    for ($d = -432; $d -le 864; $d += 48) {
        $g.DrawLine($pen, (P $d 0), (P ($d + 432) 432))
        $g.DrawLine($pen, (P $d 432), (P ($d + 432) 0))
    }

    $bubble = New-Object System.Drawing.Drawing2D.GraphicsPath
    $bubble.AddEllipse(100, 96, 232, 232)
    $tail = [System.Drawing.PointF[]]@((P 122 258), (P 116 322), (P 184 312))
    $blue = New-Object System.Drawing.Drawing2D.LinearGradientBrush (P 100 328), (P 332 96),
        ([System.Drawing.Color]::FromArgb(121, 205, 255)), ([System.Drawing.Color]::FromArgb(61, 163, 252))
    $g.FillPath($blue, $bubble)
    $g.FillPolygon($blue, $tail)

    # Capacitor mark in white, scaled to fit inside the bubble
    $state = $g.Save()
    $g.TranslateTransform(216, 212)
    $g.ScaleTransform(0.84, 0.84)
    $g.TranslateTransform(-216, -216)
    $g.FillPolygon([System.Drawing.Brushes]::White, [System.Drawing.PointF[]]@(
        (P 136 196), (P 156 176), (P 256 276), (P 236 296), (P 196 256), (P 156 296), (P 136 276), (P 176 236)))
    $g.FillPolygon([System.Drawing.Brushes]::White, [System.Drawing.PointF[]]@(
        (P 176 156), (P 196 136), (P 236 176), (P 276 136), (P 296 156), (P 256 196), (P 296 236), (P 276 256)))
    $g.Restore($state)

    $pen.Dispose(); $blue.Dispose(); $bubble.Dispose()
}

# shape: 'full' = adaptive foreground, 'square' / 'round' = legacy icons (central 72 of 108dp)
function Save-Icon($size, $shape, $path) {
    $art = New-Object System.Drawing.Bitmap 432, 432
    $g = [System.Drawing.Graphics]::FromImage($art)
    $g.SmoothingMode = 'AntiAlias'
    $g.Clear([System.Drawing.Color]::White)
    Draw-Art $g
    $g.Dispose()

    $bmp = New-Object System.Drawing.Bitmap $size, $size
    $g = [System.Drawing.Graphics]::FromImage($bmp)
    $g.SmoothingMode = 'AntiAlias'
    $g.InterpolationMode = 'HighQualityBicubic'
    $g.PixelOffsetMode = 'HighQuality'
    if ($shape -eq 'full') {
        $g.DrawImage($art, 0, 0, $size, $size)
    } else {
        # Fill a shape with the art as a texture, which keeps the edge anti-aliased.
        $crop = New-Object System.Drawing.Bitmap $size, $size
        $cg = [System.Drawing.Graphics]::FromImage($crop)
        $cg.InterpolationMode = 'HighQualityBicubic'
        $cg.PixelOffsetMode = 'HighQuality'
        $cg.DrawImage($art, (New-Object System.Drawing.Rectangle 0, 0, $size, $size), 72, 72, 288, 288, 'Pixel')
        $cg.Dispose()
        $mask = New-Object System.Drawing.Drawing2D.GraphicsPath
        if ($shape -eq 'round') {
            $mask.AddEllipse(0, 0, $size, $size)
        } else {
            $r = $size * 0.16
            $e = $size - $r
            $mask.AddArc(0, 0, $r, $r, 180, 90); $mask.AddArc($e, 0, $r, $r, 270, 90)
            $mask.AddArc($e, $e, $r, $r, 0, 90); $mask.AddArc(0, $e, $r, $r, 90, 90)
            $mask.CloseFigure()
        }
        $brush = New-Object System.Drawing.TextureBrush $crop
        $g.FillPath($brush, $mask)
        $brush.Dispose(); $mask.Dispose(); $crop.Dispose()
    }
    $bmp.Save($path, [System.Drawing.Imaging.ImageFormat]::Png)
    $g.Dispose(); $bmp.Dispose(); $art.Dispose()
}

$densities = @{ mdpi = 1; hdpi = 1.5; xhdpi = 2; xxhdpi = 3; xxxhdpi = 4 }
foreach ($d in $densities.Keys) {
    $dir = Join-Path $res "mipmap-$d"
    Save-Icon ([int](108 * $densities[$d])) 'full' (Join-Path $dir 'ic_launcher_foreground.png')
    Save-Icon ([int](48 * $densities[$d])) 'square' (Join-Path $dir 'ic_launcher.png')
    Save-Icon ([int](48 * $densities[$d])) 'round' (Join-Path $dir 'ic_launcher_round.png')
}

param(
  [string]$ResDir = (Join-Path (Resolve-Path (Join-Path $PSScriptRoot "..")).Path "android\app\src\main\res")
)

$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Drawing

function New-RoundedRectPath {
  param([float]$x, [float]$y, [float]$w, [float]$h, [float]$r)
  $path = New-Object System.Drawing.Drawing2D.GraphicsPath
  $d = $r * 2
  $path.AddArc($x, $y, $d, $d, 180, 90)
  $path.AddArc($x + $w - $d, $y, $d, $d, 270, 90)
  $path.AddArc($x + $w - $d, $y + $h - $d, $d, $d, 0, 90)
  $path.AddArc($x, $y + $h - $d, $d, $d, 90, 90)
  $path.CloseFigure()
  return $path
}

function Draw-KuroCat {
  param(
    [System.Drawing.Graphics]$g,
    [float]$cx,
    [float]$cy,
    [float]$size,
    [bool]$WithBadge = $true
  )

  $g.SmoothingMode = [System.Drawing.Drawing2D.SmoothingMode]::AntiAlias
  $s = $size / 64.0

  $bgBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 255, 255, 255))
  $goldRingPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(230, 216, 222, 228), [math]::Max(1.0, 1.5 * $s))
  $catBlack = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 11, 15, 19))
  $catEdgePen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 42, 58, 68), [math]::Max(1.0, 1.2 * $s))
  $catEdgePen.LineJoin = [System.Drawing.Drawing2D.LineJoin]::Round
  $innerEarBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 50, 70, 82))
  $yellowBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 255, 212, 59))
  $whiteBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 255, 255, 255))
  $noseBrush = New-Object System.Drawing.SolidBrush([System.Drawing.Color]::FromArgb(255, 230, 168, 0))
  $collarPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 201, 157, 8), [math]::Max(1.2, 2.3 * $s))
  $collarPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $collarPen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  $mouthPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 92, 113, 125), [math]::Max(1.0, 1.5 * $s))
  $mouthPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $mouthPen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round
  $whiskerPen = New-Object System.Drawing.Pen([System.Drawing.Color]::FromArgb(255, 70, 88, 100), [math]::Max(1.0, 1.3 * $s))
  $whiskerPen.StartCap = [System.Drawing.Drawing2D.LineCap]::Round
  $whiskerPen.EndCap = [System.Drawing.Drawing2D.LineCap]::Round

  $x0 = $cx - ($size / 2.0)
  $y0 = $cy - ($size / 2.0)

  if ($WithBadge) {
    $badgePath = New-RoundedRectPath ($x0 + 2 * $s) ($y0 + 2 * $s) (60 * $s) (60 * $s) (16 * $s)
    $g.FillPath($bgBrush, $badgePath)
    $badgePath.Dispose()

    $ringPath = New-RoundedRectPath ($x0 + 3.5 * $s) ($y0 + 3.5 * $s) (57 * $s) (57 * $s) (14.5 * $s)
    $g.DrawPath($goldRingPen, $ringPath)
    $ringPath.Dispose()
  }

  # Left & Right Ears
  $leftEar = @(
    (New-Object System.Drawing.PointF(($x0 + 15 * $s), ($y0 + 28 * $s))),
    (New-Object System.Drawing.PointF(($x0 + 12 * $s), ($y0 + 10 * $s))),
    (New-Object System.Drawing.PointF(($x0 + 26 * $s), ($y0 + 19 * $s)))
  )
  $g.FillPolygon($catBlack, $leftEar)
  $g.DrawPolygon($catEdgePen, $leftEar)

  $rightEar = @(
    (New-Object System.Drawing.PointF(($x0 + 49 * $s), ($y0 + 28 * $s))),
    (New-Object System.Drawing.PointF(($x0 + 52 * $s), ($y0 + 10 * $s))),
    (New-Object System.Drawing.PointF(($x0 + 38 * $s), ($y0 + 19 * $s)))
  )
  $g.FillPolygon($catBlack, $rightEar)
  $g.DrawPolygon($catEdgePen, $rightEar)

  $leftInner = @(
    (New-Object System.Drawing.PointF(($x0 + 16 * $s), ($y0 + 24 * $s))),
    (New-Object System.Drawing.PointF(($x0 + 14.5 * $s), ($y0 + 14 * $s))),
    (New-Object System.Drawing.PointF(($x0 + 23 * $s), ($y0 + 19.5 * $s)))
  )
  $g.FillPolygon($innerEarBrush, $leftInner)

  $rightInner = @(
    (New-Object System.Drawing.PointF(($x0 + 48 * $s), ($y0 + 24 * $s))),
    (New-Object System.Drawing.PointF(($x0 + 49.5 * $s), ($y0 + 14 * $s))),
    (New-Object System.Drawing.PointF(($x0 + 41 * $s), ($y0 + 19.5 * $s)))
  )
  $g.FillPolygon($innerEarBrush, $rightInner)

  # Head ellipse
  $g.FillEllipse($catBlack, ($x0 + 12 * $s), ($y0 + 19 * $s), (40 * $s), (34 * $s))
  $g.DrawEllipse($catEdgePen, ($x0 + 12 * $s), ($y0 + 19 * $s), (40 * $s), (34 * $s))

  # Collar arc + golden bell
  $g.DrawArc($collarPen, ($x0 + 18 * $s), ($y0 + 42 * $s), (28 * $s), (10.5 * $s), 18, 144)
  $g.FillEllipse($yellowBrush, ($x0 + 29.2 * $s), ($y0 + 50.2 * $s), (5.6 * $s), (5.6 * $s))

  # Left golden almond eye + vertical pupil + highlight
  $lEyePath = New-Object System.Drawing.Drawing2D.GraphicsPath
  $lEyePath.AddBezier(
    ($x0 + 16.5 * $s), ($y0 + 33.8 * $s),
    ($x0 + 18.8 * $s), ($y0 + 28.8 * $s),
    ($x0 + 25.0 * $s), ($y0 + 29.0 * $s),
    ($x0 + 27.0 * $s), ($y0 + 33.8 * $s)
  )
  $lEyePath.AddBezier(
    ($x0 + 27.0 * $s), ($y0 + 33.8 * $s),
    ($x0 + 25.0 * $s), ($y0 + 38.6 * $s),
    ($x0 + 18.8 * $s), ($y0 + 38.6 * $s),
    ($x0 + 16.5 * $s), ($y0 + 33.8 * $s)
  )
  $lEyePath.CloseFigure()
  $g.FillPath($yellowBrush, $lEyePath)
  $lEyePath.Dispose()
  $g.FillEllipse($catBlack, ($x0 + 20.4 * $s), ($y0 + 30.5 * $s), (3.4 * $s), (6.6 * $s))
  $g.FillEllipse($whiteBrush, ($x0 + 19.6 * $s), ($y0 + 31.2 * $s), (2.1 * $s), (2.1 * $s))

  # Right golden almond eye + vertical pupil + highlight
  $rEyePath = New-Object System.Drawing.Drawing2D.GraphicsPath
  $rEyePath.AddBezier(
    ($x0 + 47.5 * $s), ($y0 + 33.8 * $s),
    ($x0 + 45.2 * $s), ($y0 + 28.8 * $s),
    ($x0 + 39.0 * $s), ($y0 + 29.0 * $s),
    ($x0 + 37.0 * $s), ($y0 + 33.8 * $s)
  )
  $rEyePath.AddBezier(
    ($x0 + 37.0 * $s), ($y0 + 33.8 * $s),
    ($x0 + 39.0 * $s), ($y0 + 38.6 * $s),
    ($x0 + 45.2 * $s), ($y0 + 38.6 * $s),
    ($x0 + 47.5 * $s), ($y0 + 33.8 * $s)
  )
  $rEyePath.CloseFigure()
  $g.FillPath($yellowBrush, $rEyePath)
  $rEyePath.Dispose()
  $g.FillEllipse($catBlack, ($x0 + 40.2 * $s), ($y0 + 30.5 * $s), (3.4 * $s), (6.6 * $s))
  $g.FillEllipse($whiteBrush, ($x0 + 39.4 * $s), ($y0 + 31.2 * $s), (2.1 * $s), (2.1 * $s))

  # Nose & calm mouth
  $nose = @(
    (New-Object System.Drawing.PointF(($x0 + 30.3 * $s), ($y0 + 39.2 * $s))),
    (New-Object System.Drawing.PointF(($x0 + 33.7 * $s), ($y0 + 39.2 * $s))),
    (New-Object System.Drawing.PointF(($x0 + 32.0 * $s), ($y0 + 41.2 * $s)))
  )
  $g.FillPolygon($noseBrush, $nose)
  $g.DrawBezier($mouthPen, ($x0 + 28.2 * $s), ($y0 + 42.6 * $s), ($x0 + 29.6 * $s), ($y0 + 44.0 * $s), ($x0 + 31.2 * $s), ($y0 + 43.7 * $s), ($x0 + 32.0 * $s), ($y0 + 42.1 * $s))
  $g.DrawBezier($mouthPen, ($x0 + 32.0 * $s), ($y0 + 42.1 * $s), ($x0 + 32.8 * $s), ($y0 + 43.7 * $s), ($x0 + 34.4 * $s), ($y0 + 44.0 * $s), ($x0 + 35.8 * $s), ($y0 + 42.6 * $s))

  # Whiskers
  $g.DrawLine($whiskerPen, ($x0 + 11 * $s), ($y0 + 35.5 * $s), ($x0 + 16.5 * $s), ($y0 + 36.2 * $s))
  $g.DrawLine($whiskerPen, ($x0 + 11.5 * $s), ($y0 + 39.5 * $s), ($x0 + 16.8 * $s), ($y0 + 39 * $s))
  $g.DrawLine($whiskerPen, ($x0 + 53 * $s), ($y0 + 35.5 * $s), ($x0 + 47.5 * $s), ($y0 + 36.2 * $s))
  $g.DrawLine($whiskerPen, ($x0 + 52.5 * $s), ($y0 + 39.5 * $s), ($x0 + 47.2 * $s), ($y0 + 39 * $s))

  $bgBrush.Dispose()
  $goldRingPen.Dispose()
  $catBlack.Dispose()
  $catEdgePen.Dispose()
  $innerEarBrush.Dispose()
  $yellowBrush.Dispose()
  $whiteBrush.Dispose()
  $noseBrush.Dispose()
  $collarPen.Dispose()
  $mouthPen.Dispose()
  $whiskerPen.Dispose()
}

# 1. Regenerate mipmap launcher icons + adaptive foregrounds
$densities = @{
  'mdpi'    = @{ icon = 48;  fg = 108 }
  'hdpi'    = @{ icon = 72;  fg = 162 }
  'xhdpi'   = @{ icon = 96;  fg = 216 }
  'xxhdpi'  = @{ icon = 144; fg = 324 }
  'xxxhdpi' = @{ icon = 192; fg = 432 }
}

foreach ($d in $densities.Keys) {
  $dir = Join-Path $ResDir "mipmap-$d"
  $sz = $densities[$d].icon
  $fgSz = $densities[$d].fg

  # Square rounded icon
  $bmp = New-Object System.Drawing.Bitmap($sz, $sz)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.Clear([System.Drawing.Color]::Transparent)
  Draw-KuroCat $g ($sz / 2.0) ($sz / 2.0) ($sz * 0.94) $true
  $g.Dispose()
  $bmp.Save((Join-Path $dir "ic_launcher.png"), [System.Drawing.Imaging.ImageFormat]::Png)
  $bmp.Dispose()

  # Round icon
  $bmpR = New-Object System.Drawing.Bitmap($sz, $sz)
  $gR = [System.Drawing.Graphics]::FromImage($bmpR)
  $gR.Clear([System.Drawing.Color]::Transparent)
  $clipPath = New-Object System.Drawing.Drawing2D.GraphicsPath
  $clipPath.AddEllipse(1, 1, $sz - 2, $sz - 2)
  $gR.SetClip($clipPath)
  $gR.Clear([System.Drawing.Color]::FromArgb(255, 255, 255, 255))
  Draw-KuroCat $gR ($sz / 2.0) ($sz / 2.0) ($sz * 0.92) $false
  $gR.ResetClip()
  $clipPath.Dispose()
  $gR.Dispose()
  $bmpR.Save((Join-Path $dir "ic_launcher_round.png"), [System.Drawing.Imaging.ImageFormat]::Png)
  $bmpR.Dispose()

  # Adaptive foreground (centered inside safe zone ~66% of 108dp)
  $bmpF = New-Object System.Drawing.Bitmap($fgSz, $fgSz)
  $gF = [System.Drawing.Graphics]::FromImage($bmpF)
  $gF.Clear([System.Drawing.Color]::Transparent)
  Draw-KuroCat $gF ($fgSz / 2.0) ($fgSz / 2.0) ($fgSz * 0.68) $false
  $gF.Dispose()
  $bmpF.Save((Join-Path $dir "ic_launcher_foreground.png"), [System.Drawing.Imaging.ImageFormat]::Png)
  $bmpF.Dispose()
}

# 2. Regenerate all splash.png files (white background #FFFFFF + centered Kuro mascot)
$splashFiles = Get-ChildItem -Path $ResDir -Filter "splash.png" -Recurse
foreach ($sf in $splashFiles) {
  $orig = [System.Drawing.Image]::FromFile($sf.FullName)
  $w = $orig.Width
  $h = $orig.Height
  $orig.Dispose()

  $bmpS = New-Object System.Drawing.Bitmap($w, $h)
  $gS = [System.Drawing.Graphics]::FromImage($bmpS)
  $gS.Clear([System.Drawing.Color]::FromArgb(255, 255, 255, 255))
  $catSize = [math]::Min($w, $h) * 0.34
  Draw-KuroCat $gS ($w / 2.0) ($h / 2.0) $catSize $true
  $gS.Dispose()
  $bmpS.Save($sf.FullName, [System.Drawing.Imaging.ImageFormat]::Png)
  $bmpS.Dispose()
}

Write-Output "Generated black cat mascot launcher icons and splash screens."

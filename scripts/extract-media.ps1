param(
  [string]$Deck1Path = "e:\download\download\project\Philia Space Bunpou Deck.apkg",
  [string]$Deck2Path = "e:\download\download\project\Philia Space Bunpou - 日本語の森 N3・N2・N1.apkg"
)

$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.IO.Compression.FileSystem
Add-Type -AssemblyName System.Web.Extensions

$RootDir = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$RawDeck1 = Join-Path $RootDir "data\raw\deck1"
$RawDeck2 = Join-Path $RootDir "data\raw\deck2"
$MediaDir = Join-Path $RootDir "data\media"
$FontsDir = Join-Path $RootDir "public\fonts"

New-Item -ItemType Directory -Force -Path $RawDeck1, $RawDeck2, $MediaDir, $FontsDir | Out-Null

$jsonSerializer = New-Object System.Web.Script.Serialization.JavaScriptSerializer
$jsonSerializer.MaxJsonLength = [int]::MaxValue

$stats = @{
  extractedMedia = 0
  skippedMedia = 0
  extractedFonts = 0
  skippedFonts = 0
}

function Process-Apkg {
  param(
    [string]$ApkgPath,
    [string]$RawDir,
    [string]$Label
  )

  if (-not (Test-Path -LiteralPath $ApkgPath)) {
    throw "Archive not found: $ApkgPath"
  }

  Write-Output "Extracting $Label from $ApkgPath ..."
  $zip = [System.IO.Compression.ZipFile]::OpenRead($ApkgPath)
  try {
    foreach ($metaName in @("collection.anki21", "media")) {
      $entry = $zip.GetEntry($metaName)
      if (-not $entry) {
        throw "Missing entry '$metaName' inside $ApkgPath"
      }
      $dest = Join-Path $RawDir $metaName
      [System.IO.Compression.ZipFileExtensions]::ExtractToFile($entry, $dest, $true)
    }

    $mediaJsonPath = Join-Path $RawDir "media"
    $mediaJsonRaw = [System.IO.File]::ReadAllText($mediaJsonPath, [System.Text.Encoding]::UTF8)
    $mediaMap = $jsonSerializer.DeserializeObject($mediaJsonRaw)

    foreach ($key in $mediaMap.Keys) {
      $fileName = [string]$mediaMap[$key]
      if ([string]::IsNullOrWhiteSpace($fileName)) { continue }

      $safeName = [System.IO.Path]::GetFileName($fileName)
      $ext = [System.IO.Path]::GetExtension($safeName).ToLowerInvariant()

      if ($ext -in @(".ttf", ".otf")) {
        $targetPath = Join-Path $FontsDir $safeName
        if ((Test-Path -LiteralPath $targetPath) -and ((Get-Item -LiteralPath $targetPath).Length -gt 0)) {
          $stats.skippedFonts++
          continue
        }
        $entry = $zip.GetEntry([string]$key)
        if (-not $entry) { throw "Missing zip entry '$key' for font '$safeName'" }
        [System.IO.Compression.ZipFileExtensions]::ExtractToFile($entry, $targetPath, $true)
        $stats.extractedFonts++
      }
      elseif ($ext -in @(".webp", ".mp3", ".ogg", ".png", ".jpg", ".jpeg")) {
        $targetPath = Join-Path $MediaDir $safeName
        if ((Test-Path -LiteralPath $targetPath) -and ((Get-Item -LiteralPath $targetPath).Length -gt 0)) {
          $stats.skippedMedia++
          continue
        }
        $entry = $zip.GetEntry([string]$key)
        if (-not $entry) { throw "Missing zip entry '$key' for media '$safeName'" }
        [System.IO.Compression.ZipFileExtensions]::ExtractToFile($entry, $targetPath, $true)
        $stats.extractedMedia++
      }
    }
  }
  finally {
    $zip.Dispose()
  }
}

Process-Apkg -ApkgPath $Deck1Path -RawDir $RawDeck1 -Label "Deck 1 (Philia Space Bunpou N5-N3)"
Process-Apkg -ApkgPath $Deck2Path -RawDir $RawDeck2 -Label "Deck 2 (Philia Space Bunpou Mori N3-N1)"

$totalMedia = (Get-ChildItem -LiteralPath $MediaDir -File).Count
$totalFonts = (Get-ChildItem -LiteralPath $FontsDir -File).Count

Write-Output ("Extraction complete: media extracted={0}, skipped={1}, total in data/media={2}" -f $stats.extractedMedia, $stats.skippedMedia, $totalMedia)
Write-Output ("Fonts extracted={0}, skipped={1}, total in public/fonts={2}" -f $stats.extractedFonts, $stats.skippedFonts, $totalFonts)

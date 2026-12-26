param(
  [switch]$SyncMedia,
  [string]$Branch = "gh-pages",
  [string]$Remote = "origin"
)

$ErrorActionPreference = "Stop"
$RootDir = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$DistDir = Join-Path $RootDir "dist"
$SourceMediaDir = Join-Path $RootDir "data\media"
$WorktreeDir = Join-Path $env:TEMP "easybunpou-gh-pages"

function Invoke-Git {
  param(
    [Parameter(ValueFromRemainingArguments = $true)]
    [string[]]$GitArgs
  )
  & git @GitArgs
  if ($LASTEXITCODE -ne 0) {
    throw "git $($GitArgs -join ' ') failed with exit code $LASTEXITCODE"
  }
}

Push-Location $RootDir
try {
  if ($SyncMedia -and -not (Test-Path -LiteralPath $SourceMediaDir)) {
    throw "Media directory not found at $SourceMediaDir"
  }

  Write-Output "1/5 Building web bundle..."
  & npm.cmd run build
  if ($LASTEXITCODE -ne 0) { throw "Web build failed with code $LASTEXITCODE" }

  Write-Output "2/5 Preparing temporary worktree for '$Branch'..."
  if (Test-Path -LiteralPath $WorktreeDir) {
    & git worktree remove --force $WorktreeDir 2>$null | Out-Null
    if (Test-Path -LiteralPath $WorktreeDir) {
      Remove-Item -LiteralPath $WorktreeDir -Recurse -Force
    }
  }
  & git worktree prune | Out-Null

  $remoteBranchExists = $false
  $null = & git ls-remote --exit-code --heads $Remote $Branch 2>$null
  if ($LASTEXITCODE -eq 0) {
    $remoteBranchExists = $true
  }

  if ($remoteBranchExists) {
    Invoke-Git fetch $Remote $Branch
    Invoke-Git worktree add -B $Branch $WorktreeDir "$Remote/$Branch"
  } else {
    Invoke-Git worktree add --detach $WorktreeDir
  }

  try {
    Push-Location $WorktreeDir
    try {
      if (-not $remoteBranchExists) {
        Invoke-Git checkout --orphan $Branch
        # Remove tracked files inherited from detached HEAD without deleting directory
        $tracked = & git ls-files
        if ($tracked) {
          Invoke-Git rm -rf --quiet .
        }
      }

      Invoke-Git config http.postBuffer 524288000

      Write-Output "3/5 Syncing dist/ bundle into worktree (preserving media/)..."
      # Remove old root items except .git and media so stale hashed assets are cleared
      Get-ChildItem -Force -LiteralPath $WorktreeDir | Where-Object {
        $_.Name -ne ".git" -and $_.Name -ne "media"
      } | Remove-Item -Recurse -Force

      # Copy dist/ contents into worktree root (excluding media/ if present in dist)
      & robocopy $DistDir $WorktreeDir /E /XD (Join-Path $DistDir "media") /NFL /NDL /NJH /NJS /NC /NS /NP | Out-Null
      if ($LASTEXITCODE -ge 8) { throw "robocopy dist/ failed with code $LASTEXITCODE" }

      # Ensure GitHub Pages serves static files directly without Jekyll processing
      New-Item -ItemType File -Path (Join-Path $WorktreeDir ".nojekyll") -Force | Out-Null

      Write-Output "4/5 Committing and pushing app bundle..."
      Invoke-Git add -A -- . ":!media"
      $appChanges = & git status --porcelain -- . ":!media"
      if ($appChanges) {
        $timestamp = Get-Date -Format "yyyy-MM-dd HH:mm"
        Invoke-Git commit -m "Deploy web bundle ($timestamp)"
        Invoke-Git push -u $Remote $Branch
      } else {
        Write-Output "No app bundle changes to commit."
        if (-not $remoteBranchExists) {
          Invoke-Git push -u $Remote $Branch
        }
      }

      if ($SyncMedia) {
        Write-Output "5/5 Syncing media/ in chunked commits..."
        $TargetMediaDir = Join-Path $WorktreeDir "media"
        New-Item -ItemType Directory -Force -Path $TargetMediaDir | Out-Null
        & robocopy $SourceMediaDir $TargetMediaDir /MIR /MT:16 /NFL /NDL /NJH /NJS /NC /NS /NP | Out-Null
        if ($LASTEXITCODE -ge 8) { throw "robocopy media/ failed with code $LASTEXITCODE" }

        $mediaPending = & git status --porcelain -- media
        if (-not $mediaPending) {
          Write-Output "No media changes to commit."
        } else {
          # Chunk 1: .webp images (~92 MB)
          Write-Output "  - Chunk 1/3: webp images..."
          & git add -- "media/*.webp"
          $webpStaged = & git diff --cached --name-only
          if ($webpStaged) {
            Invoke-Git commit -m "Add anime scene images (webp)"
            Invoke-Git push -u $Remote $Branch
          }

          # Chunk 2: First half of sorted .mp3 files (~100 MB)
          Write-Output "  - Chunk 2/3: mp3 audio (part 1/2)..."
          $mp3Files = Get-ChildItem -LiteralPath $TargetMediaDir -Filter "*.mp3" -File | Sort-Object Name
          $half = [math]::Ceiling($mp3Files.Count / 2)
          $part1 = $mp3Files | Select-Object -First $half
          if ($part1.Count -gt 0) {
            $batchSize = 250
            for ($i = 0; $i -lt $part1.Count; $i += $batchSize) {
              $slice = $part1[$i..([math]::Min($i + $batchSize - 1, $part1.Count - 1))] | ForEach-Object { "media/$($_.Name)" }
              Invoke-Git add -- @slice
            }
            $mp3Part1Staged = & git diff --cached --name-only
            if ($mp3Part1Staged) {
              Invoke-Git commit -m "Add anime scene audio (mp3 part 1/2)"
              Invoke-Git push -u $Remote $Branch
            }
          }

          # Chunk 3: Remaining files in media/ (part 2/2 mp3 + any deletions/others)
          Write-Output "  - Chunk 3/3: remaining media (mp3 part 2/2)..."
          Invoke-Git add -A -- media
          $restStaged = & git diff --cached --name-only
          if ($restStaged) {
            Invoke-Git commit -m "Add anime scene audio (mp3 part 2/2)"
            Invoke-Git push -u $Remote $Branch
          }
        }
      } else {
        Write-Output "5/5 Skipping media sync (pass -SyncMedia to update data/media)."
      }
    }
    finally {
      Pop-Location
    }
  }
  finally {
    Write-Output "Cleaning up temporary worktree..."
    & git worktree remove --force $WorktreeDir 2>$null | Out-Null
    if (Test-Path -LiteralPath $WorktreeDir) {
      Remove-Item -LiteralPath $WorktreeDir -Recurse -Force -ErrorAction SilentlyContinue
    }
  }

  Write-Output "Web deployment to branch '$Branch' completed successfully."
}
finally {
  Pop-Location
}

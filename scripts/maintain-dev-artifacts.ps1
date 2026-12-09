[CmdletBinding()]
param(
    [switch]$Apply,
    [ValidateRange(0, 3650)][int]$OlderThanDays = 2
)
$ErrorActionPreference = 'Stop'
$workspace = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..')).TrimEnd('\', '/')
$cutoff = (Get-Date).AddDays(-$OlderThanDays)

function Assert-ArtifactPath([string]$Path) {
    $absolute = [IO.Path]::GetFullPath($Path).TrimEnd('\', '/')
    if (-not $absolute.StartsWith($workspace + [IO.Path]::DirectorySeparatorChar, [StringComparison]::OrdinalIgnoreCase)) {
        throw 'Target cleanup berada di luar workspace atau merupakan root workspace.'
    }
    $cursor = $absolute
    while ($cursor.Length -ge $workspace.Length) {
        if ((Test-Path -LiteralPath $cursor) -and ((Get-Item -LiteralPath $cursor -Force).Attributes -band [IO.FileAttributes]::ReparsePoint)) {
            throw 'Target cleanup melewati reparse point.'
        }
        $cursor = Split-Path -Parent $cursor
    }
    return $absolute
}

function Get-ArtifactInventory([string]$Path) {
    $pending = [Collections.Generic.Stack[string]]::new()
    $pending.Push((Assert-ArtifactPath $Path))
    [long]$bytes = 0
    $newest = (Get-Item -LiteralPath $Path -Force).LastWriteTime
    while ($pending.Count) {
        foreach ($item in Get-ChildItem -LiteralPath $pending.Pop() -Force) {
            if ($item.Attributes -band [IO.FileAttributes]::ReparsePoint) { throw 'Artefak berisi reparse point; cleanup ditolak.' }
            if ($item.LastWriteTime -gt $newest) { $newest = $item.LastWriteTime }
            if ($item.PSIsContainer) { $pending.Push($item.FullName) } else { $bytes += $item.Length }
        }
    }
    return @{ Bytes = $bytes; Newest = $newest }
}

function Test-TestProfile([string]$Path) {
    return (Test-Path -LiteralPath (Join-Path $Path 'Local State') -PathType Leaf) -and
        (Test-Path -LiteralPath (Join-Path $Path 'Default') -PathType Container)
}

# Allowlist sengaja tidak mencakup storage, hasil/screenshot, scripts, atau build production.
$candidates = [Collections.Generic.List[string]]::new()
foreach ($relative in @('smartdoc-frontend/.next/cache', 'smartdoc-frontend/.next/dev')) {
    $candidate = Assert-ArtifactPath (Join-Path $workspace $relative)
    if (Test-Path -LiteralPath $candidate -PathType Container) { $candidates.Add($candidate) }
}
foreach ($relative in @(
    '.browser-test/guest-flow-profile',
    'logs/auth-navigation-browser-profile', 'logs/error-page-browser-profile',
    'logs/google-auth-browser-profile', 'logs/p1-accessibility-browser-profile',
    'logs/p2-design-browser-profile', 'logs/p3-styles-browser-profile',
    'logs/stage2-browser-profile', 'logs/success-feedback-browser-profile',
    'logs/refactor-browser-profile'
)) {
    $candidate = Assert-ArtifactPath (Join-Path $workspace $relative)
    if (Test-TestProfile $candidate) { $candidates.Add($candidate) }
}
# Profil test lama bercampur dengan harness di .browser-test: hapus hanya folder profil dikenal.
$legacy = Join-Path $workspace '.browser-test'
if (Test-TestProfile $legacy) {
    foreach ($name in @('Default', 'Crashpad', 'ShaderCache', 'GrShaderCache', 'GPUPersistentCache', 'component_crx_cache', 'extensions_crx_cache')) {
        $candidate = Assert-ArtifactPath (Join-Path $legacy $name)
        if (Test-Path -LiteralPath $candidate -PathType Container) { $candidates.Add($candidate) }
    }
}
if ($Apply) {
    $active = Get-CimInstance Win32_Process | Where-Object {
        ($_.Name -eq 'node.exe' -and $_.CommandLine -match 'next[\\/]dist[\\/]bin[\\/]next|next-server') -or
        ($_.Name -match '^(msedge|chrome)\.exe$' -and $_.CommandLine -match '--user-data-dir' -and $_.CommandLine -like "*$workspace*")
    }
    if ($active) { throw 'Hentikan frontend/browser pengujian sebelum menerapkan cleanup.' }
}
[long]$eligibleBytes = 0
[long]$removedBytes = 0
foreach ($candidate in $candidates | Sort-Object -Unique) {
    $absolute = Assert-ArtifactPath $candidate
    $inventory = Get-ArtifactInventory $absolute
    $eligible = $inventory.Newest -lt $cutoff
    if ($eligible) { $eligibleBytes += $inventory.Bytes }
    $action = if ($eligible) { 'candidate' } else { 'keep-recent' }
    if ($Apply -and $eligible) {
        # Path absolut sudah diperiksa; native PowerShell menangani seluruh operasi.
        Remove-Item -LiteralPath $absolute -Recurse -Force
        $removedBytes += $inventory.Bytes
        $action = 'removed'
    }
    [PSCustomObject]@{ Action = $action; MiB = [Math]::Round($inventory.Bytes / 1MB, 2); Path = $absolute }
}
Write-Output ("Eligible: {0:N2} MiB; removed: {1:N2} MiB; Apply: {2}" -f ($eligibleBytes / 1MB), ($removedBytes / 1MB), $Apply.IsPresent)

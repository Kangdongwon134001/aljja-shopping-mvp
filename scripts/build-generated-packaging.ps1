$ErrorActionPreference = "Stop"
$root = Split-Path -Parent $PSScriptRoot
$sourceDirectory = Join-Path $root "resources/packaging-sheets"
$destinationDirectory = Join-Path $root "public/generated-packaging"
$encoder = (Get-Command cwebp -ErrorAction Stop).Source
New-Item -ItemType Directory -Path $destinationDirectory -Force | Out-Null

# Each source sheet is a 1254px square with a 4 by 4 arrangement.
$edges = @(0, 314, 627, 941, 1254)
for ($sheet = 1; $sheet -le 11; $sheet++) {
    $source = Join-Path $sourceDirectory ("sheet-{0:D2}.png" -f $sheet)
    $bytes = [System.IO.File]::ReadAllBytes($source)
    if ($bytes.Length -lt 24 -or
        [System.Net.IPAddress]::NetworkToHostOrder([BitConverter]::ToInt32($bytes, 16)) -ne 1254 -or
        [System.Net.IPAddress]::NetworkToHostOrder([BitConverter]::ToInt32($bytes, 20)) -ne 1254) {
        throw "Unexpected PNG dimensions: $source"
    }
    for ($row = 0; $row -lt 4; $row++) {
        for ($column = 0; $column -lt 4; $column++) {
            $cell = $row * 4 + $column + 1
            $x = $edges[$column]
            $y = $edges[$row]
            $width = $edges[$column + 1] - $x
            $height = $edges[$row + 1] - $y
            $target = Join-Path $destinationDirectory ("sheet-{0:D2}-{1:D2}.webp" -f $sheet, $cell)
            & $encoder -quiet -crop $x $y $width $height -q 85 $source -o $target
            if ($LASTEXITCODE -ne 0) { throw "cwebp failed: $source, cell $cell" }
        }
    }
}
Write-Output "Created 176 WebP packaging examples."

# Send text or files to Telegram via pingdrop.  See USAGE.md.
#   "hello" | .\tg.ps1          .\tg.ps1 -Text "hello"          cmd 2>&1 | .\tg.ps1 -Tag job
#   .\tg.ps1 -File C:\path\report.pdf        (files over 4 MB are split into .partNN pieces)
param([string]$Text, [string]$File, [string]$Tag = "")
$h = @{ 'x-key' = $env:TG_KEY }
$q = if ($Tag) { "&tag=" + [uri]::EscapeDataString($Tag) } else { "" }
if ($File) {
  $bytes = [IO.File]::ReadAllBytes($File); $name = Split-Path $File -Leaf; $max = 4MB
  $parts = [Math]::Ceiling($bytes.Length / $max)
  for ($i = 0; $i -lt [Math]::Max($parts,1); $i++) {
    $chunk = [byte[]]$bytes[($i*$max)..([Math]::Min(($i+1)*$max, $bytes.Length)-1)]
    $n = if ($parts -gt 1) { "$name.part{0:D2}" -f ($i+1) } else { $name }
    Invoke-RestMethod -Method Post -Uri "$env:TG_URL/?name=$([uri]::EscapeDataString($n))$q" -Headers $h -ContentType 'application/octet-stream' -Body $chunk | Out-Null
  }
} else {
  if (-not $Text) { $Text = ($input | Out-String) }
  Invoke-RestMethod -Method Post -Uri "$env:TG_URL/?x=1$q" -Headers $h -ContentType 'text/plain; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($Text)) | Out-Null
}

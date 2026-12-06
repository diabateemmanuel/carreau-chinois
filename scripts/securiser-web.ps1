# Ajoute une politique de sécurité (CSP) à la page du site Web.
# Le navigateur n'exécutera alors que les scripts du site lui-même,
# et ne parlera qu'au serveur Supabase du jeu.
param([string]$Path = "docs\index.html")

$supabase = "lbekkewfpdktriirloga.supabase.co"
$csp = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
       "img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' data:; " +
       "connect-src 'self' https://$supabase wss://$supabase; worker-src 'self' blob:; " +
       "object-src 'none'; base-uri 'self'; form-action 'none'"
$meta = "<meta http-equiv=`"Content-Security-Policy`" content=`"$csp`" />" +
        "<meta name=`"referrer`" content=`"strict-origin-when-cross-origin`" />"

$html = [System.IO.File]::ReadAllText((Resolve-Path $Path), [System.Text.Encoding]::UTF8)
if ($html -notmatch "Content-Security-Policy") {
  $html = $html -replace "<head>", ("<head>" + $meta)
  [System.IO.File]::WriteAllText((Resolve-Path $Path), $html, (New-Object System.Text.UTF8Encoding($false)))
}
Write-Host "Protection CSP ajoutee a $Path"

# Finalise la page du site Web :
#  - sécurité : politique CSP (seuls les scripts du site, le serveur Supabase et le relais vocal) ;
#  - présentation : langue française, titre, description pour Google, aperçu pour les réseaux sociaux ;
#  - installation sur téléphone : manifeste et icônes.
param(
  [string]$Path = "docs\index.html",
  [string]$Base = ""          # ex. "/carreau-chinois" (vide si le site est à la racine)
)

$supabase = "lbekkewfpdktriirloga.supabase.co"
$csp = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
       "img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' data:; " +
       "connect-src 'self' https://$supabase wss://$supabase https://*.metered.live https://*.metered.ca; worker-src 'self' blob:; " +
       "manifest-src 'self'; object-src 'none'; base-uri 'self'; form-action 'none'"

$title = "Carreau Chinois - le morpion à deux, contre l'ordi ou en ligne"
$desc  = "Trois X ou trois O alignés, et c'est gagné. Joue au morpion à deux sur le même écran, contre l'ordinateur ou en ligne avec un ami, gratuitement dans ton navigateur."

$head = @"
<meta http-equiv="Content-Security-Policy" content="$csp" />
<script src="$Base/anti-cadre.js"></script>
<meta name="referrer" content="strict-origin-when-cross-origin" />
<meta name="description" content="$desc" />
<meta name="theme-color" content="#FFF7E8" />
<meta name="color-scheme" content="light" />
<meta property="og:type" content="website" />
<meta property="og:locale" content="fr_FR" />
<meta property="og:site_name" content="Carreau Chinois" />
<meta property="og:title" content="$title" />
<meta property="og:description" content="$desc" />
<meta property="og:image" content="$Base/og-image.png" />
<meta property="og:image:width" content="1200" />
<meta property="og:image:height" content="630" />
<meta name="twitter:card" content="summary_large_image" />
<link rel="manifest" href="$Base/manifest.webmanifest" />
<link rel="apple-touch-icon" href="$Base/apple-touch-icon.png" />
<meta name="apple-mobile-web-app-capable" content="yes" />
<meta name="apple-mobile-web-app-title" content="Carreau" />
"@

$full = Resolve-Path $Path
$html = [System.IO.File]::ReadAllText($full, [System.Text.Encoding]::UTF8)
if ($html -notmatch "Content-Security-Policy") {
  $html = $html -replace "<head>", ("<head>" + $head)
  $html = $html -replace '<html lang="[^"]*"', '<html lang="fr"'
  $html = $html -replace "<title>[^<]*</title>", "<title>$title</title>"
  [System.IO.File]::WriteAllText($full, $html, (New-Object System.Text.UTF8Encoding($false)))
}
Write-Host "Page finalisee : securite, referencement et installation ($Path)"

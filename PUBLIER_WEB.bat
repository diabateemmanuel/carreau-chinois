@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ==========================================
echo   Version Web pour GitHub Pages
echo ==========================================
if not exist node_modules (
  echo Lance d'abord INSTALLER.bat
  pause
  exit /b 1
)

echo.
echo Nom de ton depot GitHub (exemple : carreau-chinois)
echo Si ton depot s'appelle ton-compte.github.io, tape ce nom complet.
set "REPO=carreau-chinois"
set /p "REPO=Depot [carreau-chinois] : "

rem GitHub n'accepte pas les espaces : "carreau chinois" devient "carreau-chinois".
set "REPO=%REPO: =-%"
echo Depot utilise : %REPO%

set "EXPO_BASE_URL=/%REPO%"
if /i "%REPO:~-10%"==".github.io" set "EXPO_BASE_URL="

echo.
echo Verification des modules (installe ceux qui manquent)...
call npx expo install expo expo-router react react-dom react-native react-native-web expo-audio expo-linking expo-constants expo-status-bar react-native-safe-area-context react-native-screens react-native-svg expo-splash-screen expo-haptics @react-native-async-storage/async-storage @expo/metro-runtime @supabase/supabase-js react-native-url-polyfill expo-font @expo-google-fonts/bricolage-grotesque
if errorlevel 1 goto erreur

echo.
echo Construction de la version Web dans le dossier docs ...
if exist docs rmdir /s /q docs
call npx expo export -p web --output-dir docs
if errorlevel 1 goto erreur

rem Sécurité : politique CSP (seuls les scripts du site et le serveur Supabase sont autorisés).
powershell -NoProfile -ExecutionPolicy Bypass -File "scripts\securiser-web.ps1" -Path "docs\index.html" -Base "%EXPO_BASE_URL%"
if errorlevel 1 goto erreur

rem GitHub Pages : page 404 = l'appli (pour les liens directs) et pas de traitement Jekyll.
copy /y docs\index.html docs\404.html >nul
type nul > docs\.nojekyll

echo.
echo ==========================================
echo   Termine ! Le site est dans le dossier docs
echo ==========================================
echo  1. Envoie tout le projet sur GitHub (GitHub Desktop : Commit puis Push).
echo  2. Sur GitHub : Settings ^> Pages ^> Branch : main, dossier /docs ^> Save.
if "%EXPO_BASE_URL%"=="" (
  echo  3. Adresse du site : https://%REPO%/
) else (
  echo  3. Adresse du site : https://TON-COMPTE.github.io%EXPO_BASE_URL%/
)
echo  A chaque modification, relance ce fichier puis refais Commit et Push.
pause
exit /b 0

:erreur
echo.
echo Une erreur est survenue. Copie le message ci-dessus et envoie-le a Claude.
pause
exit /b 1

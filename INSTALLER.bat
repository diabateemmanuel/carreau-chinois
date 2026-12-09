@echo off
chcp 65001 >nul
cd /d "%~dp0"
echo ==========================================
echo   Installation de Carreau Chinois
echo ==========================================
where node >nul 2>nul
if errorlevel 1 (
  echo.
  echo Node.js n'est pas installe.
  echo Telecharge la version LTS sur https://nodejs.org puis relance ce fichier.
  pause
  exit /b 1
)
echo.
echo [1/3] Installation d'Expo...
call npm install expo@latest
if errorlevel 1 goto erreur
echo.
echo [2/3] Installation des modules compatibles...
call npx expo install react react-dom react-native react-native-web expo-router expo-audio expo-linking expo-constants expo-status-bar react-native-safe-area-context react-native-screens react-native-svg expo-splash-screen expo-haptics @react-native-async-storage/async-storage @expo/metro-runtime @supabase/supabase-js react-native-url-polyfill expo-font @expo-google-fonts/bricolage-grotesque
if errorlevel 1 goto erreur
echo.
echo [3/3] Installation de TypeScript...
call npx expo install typescript @types/react -- --save-dev
if errorlevel 1 goto erreur
echo.
echo ==========================================
echo   Termine ! Double-clique sur LANCER.bat
echo ==========================================
pause
exit /b 0

:erreur
echo.
echo Une erreur est survenue. Copie le message ci-dessus et envoie-le a Claude.
pause
exit /b 1

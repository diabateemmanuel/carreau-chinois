@echo off
chcp 65001 >nul
cd /d "%~dp0"
if not exist node_modules (
  echo Lance d'abord INSTALLER.bat
  pause
  exit /b 1
)
echo Verification des modules...
call npx expo install expo expo-router react react-dom react-native react-native-web expo-audio expo-linking expo-constants expo-status-bar react-native-safe-area-context react-native-screens react-native-svg expo-splash-screen expo-haptics @react-native-async-storage/async-storage @expo/metro-runtime @supabase/supabase-js react-native-url-polyfill expo-font @expo-google-fonts/bricolage-grotesque
echo Demarrage... Scanne le QR code avec Expo Go, ou appuie sur W pour le navigateur.
call npx expo start
pause

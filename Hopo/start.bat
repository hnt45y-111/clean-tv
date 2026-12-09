@echo off
chcp 65001 >nul
cd /d "%~dp0server"
where node >nul 2>nul || (echo ثبّت Node.js اولا من https://nodejs.org ثم شغّل الملف مرة ثانية & pause & exit /b)
if not exist node_modules call npm install --omit=dev
echo.
echo ===== اكتب هذا العنوان في تطبيق Hopo على الموبايل والشاشة =====
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4"') do echo    http://%%a:8080
echo ================================================================
echo (لا تغلق هذه النافذة اثناء الاستخدام)
node server.js
pause

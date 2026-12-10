@echo off
cd /d "%~dp0"
title Hungry Villains POS Development
if not exist node_modules\expo\package.json (
  echo Installing project dependencies...
  call npm ci
  if errorlevel 1 goto fail
)
call npm run web
goto end
:fail
echo Dependency installation failed. Check your Internet connection and try again.
:end
pause

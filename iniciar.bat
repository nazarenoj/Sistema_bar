@echo off
rem Arranca MySQL80, el sistema (API + web) y abre un cmd de administrador adicional.

rem net start necesita administrador: si no lo es, se relanza elevado.
net session >nul 2>&1
if errorlevel 1 (
  powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs"
  exit /b
)

rem Un proceso elevado arranca en System32.
cd /d "%~dp0"

sc query MySQL80 | find "RUNNING" >nul
if errorlevel 1 (
  net start MySQL80
  if errorlevel 1 (
    echo No se pudo iniciar MySQL80.
    pause
    exit /b 1
  )
)

start "Chepola - servidor" cmd /k npm run dev:all
start "Chepola - administrador" cmd /k

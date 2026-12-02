@echo off
setlocal
cd /d "%~dp0"
set "game_python=%USERPROFILE%\.cache\codex-runtimes\codex-primary-runtime\dependencies\python\python.exe"
if exist "%game_python%" (
  "%game_python%" scripts\play-local.py %*
) else (
  where py >nul 2>nul
  if errorlevel 1 (
    python scripts\play-local.py %*
  ) else (
    py -3 scripts\play-local.py %*
  )
)
if errorlevel 1 pause

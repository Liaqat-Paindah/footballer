@echo off
cd /d "%~dp0"
if not exist ".env.local" (
  echo Configure Supabase using SUPABASE.md before starting.
  pause
  exit /b 1
)
if not exist "node_modules\next\package.json" (
  call npm.cmd ci --legacy-peer-deps
  if errorlevel 1 goto failed
)
if not exist ".next\BUILD_ID" (
  call npm.cmd run build
  if errorlevel 1 goto failed
)
echo Open http://localhost:3001 after the server is ready.
call npm.cmd run start -- --hostname 127.0.0.1 --port 3001
if errorlevel 1 goto failed
exit /b 0
:failed
echo Startup failed. Check the message above. If already running, open http://localhost:3001
pause
exit /b 1

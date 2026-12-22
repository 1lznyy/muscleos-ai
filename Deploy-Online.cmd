@echo off
setlocal
cd /d "%~dp0"
echo MuscleOS AI - deploy latest release to the existing Worker
echo Target: https://muscleos-ai.1lznyy.workers.dev/
echo Database: muscleos-db (existing D1; additive migrations 0003 and 0004)
where node >nul 2>&1 || goto failed
where npm.cmd >nul 2>&1 || goto failed
if not exist src\ImportPanel.vue goto failed
if not exist wrangler.jsonc goto failed
call node -e "if(Number(process.versions.node.split('.')[0])<24)process.exit(1)"
if errorlevel 1 goto failed
call npm.cmd ci
if errorlevel 1 goto failed
call npm.cmd run test:coverage
if errorlevel 1 goto failed
call npm.cmd run build
if errorlevel 1 goto failed
call node_modules\.bin\wrangler.cmd deployments list --name muscleos-ai
if not errorlevel 1 goto ready
echo Sign in with the Cloudflare account that owns the existing Worker.
call node_modules\.bin\wrangler.cmd login
if errorlevel 1 goto failed
call node_modules\.bin\wrangler.cmd deployments list --name muscleos-ai
if errorlevel 1 goto failed
:ready
call node_modules\.bin\wrangler.cmd d1 migrations list muscleos-db --remote
if errorlevel 1 goto failed
echo Applying additive migrations to the existing D1.
call node_modules\.bin\wrangler.cmd d1 migrations apply DB --remote
if errorlevel 1 goto failed
echo Deploying the new build. Existing D1 user records are preserved.
call node_modules\.bin\wrangler.cmd deploy
if errorlevel 1 goto failed
echo Deployment command succeeded. Check the public URL below.
start "" "https://muscleos-ai.1lznyy.workers.dev/"
pause
exit /b 0
:failed
echo Deployment stopped. Review the output above. The script does not delete data.
pause
exit /b 1

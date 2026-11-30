@echo off
setlocal
cd /d "%~dp0.."
node_modules\@esbuild\win32-x64\esbuild.exe src\main.tsx --bundle --outdir=dist --entry-names=main --loader:.css=css --jsx=automatic --define:process.env.NODE_ENV=\"production\" --minify --target=es2020 --log-level=warning
if errorlevel 1 exit /b 1
node scripts\finalize-static-build.mjs

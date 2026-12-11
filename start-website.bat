@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Al Hamra Website - Local Server
echo ============================================================
echo   AL HAMRA NOORANI MADRASA - website cholse...
echo   Browser e khulun: http://localhost:8000
echo   (Sorasori HTML file double-click korben NA - kaj korbe na)
echo   Server bondho korte ei window te Ctrl+C chap din.
echo ============================================================
echo.
where python >nul 2>&1
if %ERRORLEVEL%==0 goto runpython
where py >nul 2>&1
if %ERRORLEVEL%==0 goto runpy
where node >nul 2>&1
if %ERRORLEVEL%==0 goto runnode
echo [!] Python ba Node konotai paini.
echo    Install korun: https://www.python.org/downloads/  (install er somoy "Add to PATH" tick din)
echo    Athoba VS Code er Live Server extension diye ei folder khulun.
goto end
:runpython
start "" http://localhost:8000
python -m http.server 8000
goto end
:runpy
start "" http://localhost:8000
py -m http.server 8000
goto end
:runnode
start "" http://localhost:8000
npx --yes serve -l 8000 .
goto end
:end
echo.
echo Server bondho hoyeche. Jekono key chaple window bondho hobe...
pause >nul

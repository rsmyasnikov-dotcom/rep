@echo off
setlocal
cd /d "%~dp0"

echo Starting FX Limit Planner Pro...

echo Trying: py serve.py
py serve.py
if %errorlevel%==0 goto :end

echo.
echo 'py' was not available. Trying: python serve.py
python serve.py
if %errorlevel%==0 goto :end

echo.
echo Could not start Python automatically.
echo You can still open index.html directly in your browser.
pause

:end
endlocal

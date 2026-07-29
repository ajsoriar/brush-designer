@echo off
setlocal

rem Select the Node.js version required by the project.
call nvm use 22.13.0
if errorlevel 1 goto :end

rem Start the development server.
call "%APPDATA%\nvm\v22.13.0\npm.cmd" run dev

:end
echo.
echo Press any key to close this window...
pause >nul

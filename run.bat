@echo off
chcp 65001 >nul 2>&1
title ED Auto Tool v1.1.0
echo.
echo   Make sure you have filled in your accounts in 'accounts.json'
echo   See 'accounts.example.json' for the format.
echo.
pause
echo.
echo   Installing dependencies if missing...
call npm install --quiet 2>nul
echo.
node ed_auto.js
echo.
echo   Finished! Please check 'report.txt' for the results.
echo.
pause

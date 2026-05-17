@echo off
title English Discoveries Auto-Solver
echo ====================================================
echo ENGLISH DISCOVERIES (ED) AUTO TOOL - PURE API VERSION
echo ====================================================
echo.
echo Make sure you have filled in your accounts in 'accounts.json'
echo.
pause
echo.
echo Installing dependencies if missing...
call npm install axios
echo.
echo Starting tool...
node ed_auto.js
echo.
echo ====================================================
echo Finished! Please check 'report.txt' for the results.
echo ====================================================
pause

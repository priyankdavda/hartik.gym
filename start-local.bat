@echo off
rem Pehle XAMPP Control Panel mein MySQL Start karein, phir yeh file chalayein.
rem App: http://localhost:8001    Database: http://localhost/phpmyadmin  (repbook)
rem Band karne ke liye chhoti "repbook-php" window band kar dein.
start "repbook-php" /min C:\laragon\bin\php\php-8.3.30-Win32-vs16-x64\php.exe -S localhost:8001 -t "%~dp0public"
timeout /t 3 >nul
start http://localhost:8001

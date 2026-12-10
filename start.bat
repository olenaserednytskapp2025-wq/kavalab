@echo off
rem Запуск локального сервера КаваЛаб: подвійний клік по цьому файлу.
chcp 65001 >nul
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0serve.ps1"

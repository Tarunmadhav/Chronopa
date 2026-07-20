@echo off
echo Starting ChronoPA v2...
cd /d E:\ChronoPA\infrastructure
docker compose down --remove-orphans
docker compose build --no-cache
docker compose up -d
echo.
echo ChronoPA is starting up...
timeout /t 10 /nobreak >nul
echo.
echo Checking health...
curl -sf http://localhost/api/v1/health && echo Backend: OK || echo Backend: starting...
echo.
echo ChronoPA v2 is running at:
echo   Web App:  http://localhost
echo   API:      http://localhost/api/v1
echo   WebSocket: ws://localhost/realtime
echo.
echo To find your LAN IP run: ipconfig
echo Then access from any device on your network at http://[YOUR-LAN-IP]
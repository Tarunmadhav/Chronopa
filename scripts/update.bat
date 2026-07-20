@echo off
echo Updating ChronoPA v2...
cd /d E:\ChronoPA
git pull
cd infrastructure
docker compose build --no-cache backend frontend
docker compose up -d --no-deps backend frontend
echo Update complete.
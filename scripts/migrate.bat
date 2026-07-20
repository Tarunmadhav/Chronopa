@echo off
echo Running database migrations...
cd /d E:\ChronoPA\infrastructure
docker compose exec backend npx tsx src/db/migrate.ts
echo Migrations complete.
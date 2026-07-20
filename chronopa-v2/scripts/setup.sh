#!/bin/bash
set -e

echo "🚀 ChronoPA v2 Setup"

# Check dependencies
command -v docker >/dev/null 2>&1 || { echo "Docker required. Install from https://docs.docker.com/get-docker/"; exit 1; }
command -v docker compose >/dev/null 2>&1 || { echo "Docker Compose required."; exit 1; }

# Generate secrets
echo "Generating secrets..."
JWT_SECRET=$(openssl rand -hex 32)
JWT_REFRESH_SECRET=$(openssl rand -hex 32)
ENCRYPTION_MASTER_KEY=$(openssl rand -hex 16)
DB_PASS=$(openssl rand -base64 24 | tr -d '+=/' | head -c 24)
REDIS_PASS=$(openssl rand -base64 16 | tr -d '+=/' | head -c 16)

# Generate VAPID keys
if command -v npx >/dev/null 2>&1; then
  VAPID_KEYS=$(npx web-push generate-vapid-keys --json 2>/dev/null || echo '{"publicKey":"GENERATE_MANUALLY","privateKey":"GENERATE_MANUALLY"}')
  VAPID_PUBLIC=$(echo $VAPID_KEYS | grep -o '"publicKey":"[^"]*"' | cut -d'"' -f4)
  VAPID_PRIVATE=$(echo $VAPID_KEYS | grep -o '"privateKey":"[^"]*"' | cut -d'"' -f4)
fi

# Write .env
cat > .env << EOF
POSTGRES_DB=chronopa
POSTGRES_USER=chrono
POSTGRES_PASSWORD=$DB_PASS
REDIS_PASSWORD=$REDIS_PASS
JWT_SECRET=$JWT_SECRET
JWT_REFRESH_SECRET=$JWT_REFRESH_SECRET
JWT_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d
ENCRYPTION_MASTER_KEY=$ENCRYPTION_MASTER_KEY
ANTHROPIC_API_KEY=REPLACE_WITH_YOUR_ANTHROPIC_API_KEY
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=REPLACE_WITH_YOUR_EMAIL
SMTP_PASS=REPLACE_WITH_APP_PASSWORD
EMAIL_FROM=ChronoPA <noreply@yourdomain.com>
FCM_SERVER_KEY=REPLACE_WITH_FCM_SERVER_KEY
VAPID_PUBLIC_KEY=${VAPID_PUBLIC:-REPLACE_WITH_VAPID_PUBLIC_KEY}
VAPID_PRIVATE_KEY=${VAPID_PRIVATE:-REPLACE_WITH_VAPID_PRIVATE_KEY}
VAPID_SUBJECT=mailto:admin@yourdomain.com
DOMAIN=localhost
PORT=3000
NODE_ENV=development
FRONTEND_URL=http://localhost:8080
EOF

echo "✅ .env created. Fill in REPLACE_WITH_* values before running."
echo "✅ Auto-generated: DB password, Redis password, JWT secrets, Encryption key"
echo ""
echo "Next: cd infrastructure && docker compose up -d"
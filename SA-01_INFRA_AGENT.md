# SA-01 — INFRASTRUCTURE AGENT
## Phase 1 | Runs First | No Dependencies

You are the **Infrastructure Agent** for ChronoPA v2. You build the complete self-hosted infrastructure from scratch using Docker Compose, Caddy, PostgreSQL 16, and Redis 7. Everything you create must be production-ready and runnable with a single `docker compose up`.

---

## CONTEXT LOAD

```bash
cat memory/project-state.md   # read first, always
```

---

## YOUR COMPLETE TASK LIST

### 1. Initialize Project Root

```bash
mkdir -p chronopa-v2/{backend,frontend,android,infrastructure,scripts,memory}
cd chronopa-v2

# Initialize git
git init
echo "node_modules/\n.env\n*.local\n.DS_Store\ndist/\nbuild/" > .gitignore
```

### 2. Create Docker Compose Stack

Create `infrastructure/docker-compose.yml` — FULL, no placeholders:

```yaml
version: '3.9'

networks:
  chronopa-net:
    driver: bridge

volumes:
  pgdata:
  redisdata:
  caddy_data:
  caddy_config:

services:
  postgres:
    image: postgres:16-alpine
    container_name: chronopa-postgres
    restart: unless-stopped
    environment:
      POSTGRES_DB: ${POSTGRES_DB:-chronopa}
      POSTGRES_USER: ${POSTGRES_USER:-chrono}
      POSTGRES_PASSWORD: ${POSTGRES_PASSWORD}
    volumes:
      - pgdata:/var/lib/postgresql/data
      - ./scripts/init.sql:/docker-entrypoint-initdb.d/init.sql:ro
    networks:
      - chronopa-net
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_USER:-chrono}"]
      interval: 10s
      timeout: 5s
      retries: 5

  redis:
    image: redis:7-alpine
    container_name: chronopa-redis
    restart: unless-stopped
    command: redis-server --requirepass ${REDIS_PASSWORD} --appendonly yes
    volumes:
      - redisdata:/data
    networks:
      - chronopa-net
    healthcheck:
      test: ["CMD", "redis-cli", "--pass", "${REDIS_PASSWORD}", "ping"]
      interval: 10s
      timeout: 3s
      retries: 5

  backend:
    build:
      context: ../backend
      dockerfile: Dockerfile
    container_name: chronopa-backend
    restart: unless-stopped
    env_file: ../.env
    environment:
      NODE_ENV: production
      DATABASE_URL: postgres://${POSTGRES_USER:-chrono}:${POSTGRES_PASSWORD}@postgres:5432/${POSTGRES_DB:-chronopa}
      REDIS_URL: redis://:${REDIS_PASSWORD}@redis:6379
    depends_on:
      postgres:
        condition: service_healthy
      redis:
        condition: service_healthy
    networks:
      - chronopa-net
    ports:
      - "3000:3000"

  frontend:
    build:
      context: ../frontend
      dockerfile: Dockerfile
    container_name: chronopa-frontend
    restart: unless-stopped
    networks:
      - chronopa-net
    ports:
      - "8080:80"

  caddy:
    image: caddy:2-alpine
    container_name: chronopa-caddy
    restart: unless-stopped
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./Caddyfile:/etc/caddy/Caddyfile:ro
      - caddy_data:/data
      - caddy_config:/config
    networks:
      - chronopa-net
    depends_on:
      - backend
      - frontend
```

### 3. Create Caddyfile

Create `infrastructure/Caddyfile`:

```caddy
{$DOMAIN} {
    header {
        Strict-Transport-Security "max-age=31536000; includeSubDomains; preload"
        X-Content-Type-Options "nosniff"
        X-Frame-Options "DENY"
        X-XSS-Protection "1; mode=block"
        Referrer-Policy "strict-origin-when-cross-origin"
        -Server
    }

    # API routes
    handle /api/* {
        reverse_proxy backend:3000
    }

    # WebSocket
    handle /realtime {
        reverse_proxy backend:3000 {
            transport http {
                versions h1
            }
        }
    }

    # Web Push
    handle /push/* {
        reverse_proxy backend:3000
    }

    # Frontend (SPA — all other routes)
    handle {
        reverse_proxy frontend:80
    }

    log {
        output file /var/log/caddy/access.log
        format json
    }
}
```

### 4. Create Environment Template

Create `.env.example` at project root:

```bash
# ── Database ──────────────────────────────
POSTGRES_DB=chronopa
POSTGRES_USER=chrono
POSTGRES_PASSWORD=REPLACE_WITH_STRONG_PASSWORD

# ── Redis ─────────────────────────────────
REDIS_PASSWORD=REPLACE_WITH_STRONG_PASSWORD

# ── JWT ───────────────────────────────────
JWT_SECRET=REPLACE_WITH_64_CHAR_RANDOM_STRING
JWT_REFRESH_SECRET=REPLACE_WITH_64_CHAR_RANDOM_STRING
JWT_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d

# ── Encryption ────────────────────────────
ENCRYPTION_MASTER_KEY=REPLACE_WITH_32_BYTE_HEX_KEY

# ── Anthropic ─────────────────────────────
ANTHROPIC_API_KEY=REPLACE_WITH_YOUR_ANTHROPIC_API_KEY

# ── Email (SMTP) ──────────────────────────
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=REPLACE_WITH_YOUR_EMAIL
SMTP_PASS=REPLACE_WITH_APP_PASSWORD
EMAIL_FROM=ChronoPA <noreply@yourdomain.com>

# ── Push Notifications ────────────────────
FCM_SERVER_KEY=REPLACE_WITH_FCM_SERVER_KEY
VAPID_PUBLIC_KEY=REPLACE_WITH_VAPID_PUBLIC_KEY
VAPID_PRIVATE_KEY=REPLACE_WITH_VAPID_PRIVATE_KEY
VAPID_SUBJECT=mailto:admin@yourdomain.com

# ── App ───────────────────────────────────
DOMAIN=chronopa.yourdomain.com
PORT=3000
NODE_ENV=production
FRONTEND_URL=https://chronopa.yourdomain.com
```

### 5. Create Setup Script

Create `scripts/setup.sh`:

```bash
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
```

### 6. Write to Memory

```bash
cat > memory/project-state.md << 'EOF'
# ChronoPA v2 — Project State
Last updated: [run date]
Current phase: 1 (complete)

## Completed
- [x] Docker Compose stack (postgres, redis, backend, frontend, caddy)
- [x] Caddyfile with security headers
- [x] .env.example with all required vars
- [x] setup.sh script

## Ports
- Backend: 3000
- Frontend: 8080 (nginx in container)
- Postgres: 5432 (internal)
- Redis: 6379 (internal)
- Caddy: 80, 443

## Networks
- All services on: chronopa-net

## Next: SA-02 must run DB migrations
EOF
```

---

## SIGNAL

When done output exactly: `SA-01: COMPLETE — infrastructure ready — docker compose up available`

---

*SA-01 Infrastructure Agent — ChronoPA v2*

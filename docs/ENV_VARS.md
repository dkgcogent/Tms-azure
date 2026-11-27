# Environment Variables — Cogent Suite

This file has **no real values**. Set them in the Vercel project settings, or in a local `.env` that is **never committed**.

⚠ The current DB password, Azure storage key and JWT secret are committed in `Finance-azure/finance_backend/.env` and appear in local env files. **Rotate all three before cutover.**

## Merged `.env.example`

```dotenv
# ---------- Database (shared tmsdatabase) ----------
DB_HOST=
DB_PORT=3306
DB_USER=
DB_PASSWORD=
DB_NAME=tmsdatabase
DB_SSL=true                    # Azure MySQL requires TLS
DB_SSL_CA=                     # optional: path or PEM of the Azure CA, enables certificate checks
DB_CONNECTION_LIMIT=5          # per serverless instance

# ---------- Auth ----------
JWT_SECRET=                    # REQUIRED, at least 64 random bytes; the server refuses to start without it
JWT_TTL=12h
PERMISSION_CACHE_TTL_SECONDS=60

# ---------- App ----------
NODE_ENV=production
PORT=5000                      # local only
TZ=Asia/Kolkata
FRONTEND_URL=                  # suite origin, used for CORS allow-list
CORS_ALLOWED_ORIGINS=          # comma-separated; the old app origins during the transition
LEGACY_HOST_TMS=               # old TMS hostname, for /api alias routing
LEGACY_HOST_HRMS=
LEGACY_HOST_FINANCE=

# ---------- Storage (Azure Blob) ----------
STORAGE_TYPE=AZURE
AZURE_STORAGE_CONNECTION_STRING=
AZURE_STORAGE_ACCOUNT_NAME=
AZURE_STORAGE_ACCOUNT_KEY=
AZURE_STORAGE_CONTAINER_NAME=
UPLOADS_DIR=                   # local dev only (TMS)
UPLOAD_BASE_DIR=               # local dev only (HRMS)

# ---------- Email (TMS notifications) ----------
EMAIL_USER=
EMAIL_PASS=

# ---------- Twilio (TMS SMS / WhatsApp) ----------
TWILIO_ACCOUNT_SID=
TWILIO_AUTH_TOKEN=
TWILIO_PHONE_NUMBER=
TWILIO_WHATSAPP_NUMBER=

# ---------- Cron ----------
CRON_SECRET=                   # Vercel sends it as a Bearer token to /api/cron/*

# ---------- Frontend (Vite, public — never put secrets here) ----------
VITE_API_BASE_URL=             # empty = same origin
```

## Mapping from the old variable names

| Old var | App | Suite var | Note |
|---|---|---|---|
| DB_HOST, DB_PORT, DB_USER, DB_PASSWORD, DB_NAME | all | the same names | — |
| DB_DATABASE | HRMS | DB_NAME | read through a shim in the HRMS db.ts |
| DB_SSL | Finance | DB_SSL | TMS currently turns SSL on when the host contains `azure.com`; that becomes explicit |
| JWT_SECRET | all | JWT_SECRET | **one value**; all fallbacks removed |
| JWT_TTL | HRMS | JWT_TTL | TMS and Finance had 24h hardcoded |
| AZURE_CONTAINER_NAME | TMS, HRMS, Finance | AZURE_STORAGE_CONTAINER_NAME | read through a shim, so both names work |
| AZURE_STORAGE_CONNECTION_STRING / _ACCOUNT_NAME / _ACCOUNT_KEY | all | the same names | — |
| STORAGE_TYPE, UPLOADS_DIR | TMS | the same names | — |
| UPLOAD_BASE_DIR | HRMS | the same name | — |
| EMAIL_USER, EMAIL_PASS | TMS | the same names | — |
| TWILIO_* (4) | TMS | the same names | — |
| FRONTEND_URL, TZ | HRMS | the same names | — |
| NOW_REGION, VERCEL | HRMS, all | set by Vercel | not set by hand |
| REACT_APP_API_URL | HRMS frontend | VITE_API_BASE_URL | through the env shim |
| VITE_API_URL | Finance frontend | VITE_API_BASE_URL | through the env shim |
| VITE_API_BASE_URL | TMS, Finance frontends | the same name | — |

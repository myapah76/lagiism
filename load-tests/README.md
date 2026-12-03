# LAGIISM Grafana k6 Load-Testing Suite

Production-ready Grafana k6 load tests for the **LAGIISM** Spring Boot + PostgreSQL backend to benchmark capacity and find the exact breaking point between **XVPS Plan 2-2-30 (2 GB RAM)** and **Plan 4-4-40 (4 GB RAM)**.

---

## Scripts Included

1. **`load-tests/lagiism-stress.js`** — Staged Instagram drop simulation (`15 → 40 → 80 → 150 → 250 → 0 VUs`) with strict SLA thresholds (`http_req_failed < 1%`, `p(95) < 800ms`).
2. **`load-tests/lagiism-breakpoint.js`** — Continuous linear ramp (`1 → 500 VUs` over `3m`, no ramp-down) with **`abortOnFail: true`** (`rate < 5%` or `p(95) < 2000ms`, `delayAbortEval: 15s`) and a custom **`handleSummary`** terminal box reporting exact crash VUs, RPS, p95 latency, 70% safe operating limit, and XVPS tier verdict.

### Tested Backend Endpoints
- `GET /api/public/catalog/products` (Browse catalog)
- `GET /api/public/catalog/products/{slug}` (Product Detail Page — auto-picks an active product from the catalog or uses `PRODUCT_SLUG`)
- `POST /api/public/orders` *(optional, enabled with `ENABLE_CHECKOUT=true`)* — tags requests with `X-Load-Test: true` and note prefix `[LOAD_TEST]` for easy cleanup.

---

## Prerequisites

Install [Grafana k6](https://grafana.com/docs/k6/latest/set-up/install-k6/):
- **Windows (winget):** `winget install k6 --source winget`
- **macOS (Homebrew):** `brew install k6`
- **Ubuntu/Debian:** `sudo apt-get install k6`

---

## 1. Run Breakpoint Test (Auto-Abort + Capacity Verdict)

### Windows PowerShell — Terminal Only
```powershell
$env:BASE_URL="http://<VPS_IP>:8080"; k6 run load-tests/lagiism-breakpoint.js
```

### Windows PowerShell — Live Browser Dashboard (`http://127.0.0.1:5665`)
```powershell
$env:BASE_URL="http://<VPS_IP>:8080"; $env:K6_WEB_DASHBOARD="true"; k6 run load-tests/lagiism-breakpoint.js
```

### macOS / Linux — Terminal Only
```bash
BASE_URL=http://<VPS_IP>:8080 k6 run load-tests/lagiism-breakpoint.js
```

### macOS / Linux — Live Browser Dashboard (`http://127.0.0.1:5665`)
```bash
BASE_URL=http://<VPS_IP>:8080 K6_WEB_DASHBOARD=true k6 run load-tests/lagiism-breakpoint.js
```

*(Append `ENABLE_CHECKOUT=true` / `$env:ENABLE_CHECKOUT="true"` to include real `POST /api/public/orders` database writes.)*

---

## 2. Run Staged Drop Stress Test (`lagiism-stress.js`)

### Windows PowerShell
```powershell
# Terminal only
$env:BASE_URL="http://<VPS_IP>:8080"; k6 run load-tests/lagiism-stress.js

# With Live Browser Dashboard (http://127.0.0.1:5665)
$env:BASE_URL="http://<VPS_IP>:8080"; $env:K6_WEB_DASHBOARD="true"; k6 run load-tests/lagiism-stress.js
```

### macOS / Linux
```bash
# Terminal only
BASE_URL=http://<VPS_IP>:8080 k6 run load-tests/lagiism-stress.js

# With Live Browser Dashboard (http://127.0.0.1:5665)
BASE_URL=http://<VPS_IP>:8080 K6_WEB_DASHBOARD=true k6 run load-tests/lagiism-stress.js
```

---

## 3. Monitor XVPS RAM & CPU Simultaneously

SSH into your XVPS in a second terminal while k6 is running:

```bash
# Live RAM usage every 1 second
watch -n 1 free -m

# Interactive CPU/RAM process monitor
htop

# Per-container Docker memory & CPU limits (Postgres + Spring Boot)
docker stats
```

---

## 4. Clean Up Dummy Load-Test Orders in PostgreSQL

If you ran with `ENABLE_CHECKOUT=true`, remove all synthetic test orders cleanly after the run:

```bash
docker exec -it lagiism-postgres-prod psql -U postgres -d lagiism -c "DELETE FROM orders WHERE note LIKE '[LOAD_TEST]%';"
```

*(For local dev, replace `lagiism-postgres-prod` with `lagiism-postgres-dev`.)*

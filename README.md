# LAGIISM

Full-stack e-commerce storefront and Admin Portal for **LAGIISM** (monorepo containing the Spring Boot backend in `lagiism-be/` and React + Vite frontend in `lagiism-fe/`).

---

## Tech Stack

- **Frontend (`lagiism-fe/`):** React 19, TypeScript, Vite, Tailwind CSS v4, Zustand, Axios, GSAP, Lucide Icons
- **Backend (`lagiism-be/`):** Java 21, Spring Boot 4.1, Maven, Spring Security (JWT + Redis blacklist + Hybrid CSRF), Spring Data JPA, Spring Cache (Redis), Flyway, Spring Mail + Thymeleaf, SpringDoc OpenAPI
- **Data & Infrastructure:** PostgreSQL 16, Redis 7, Cloudinary CDN, Docker Compose, Cloudflare Workers Static Assets (`wrangler.toml` + `worker.js`), GitHub Actions

---

## Monorepo Layout

```text
lagiism/
├── lagiism-be/                   # Spring Boot 4.1 backend (Java 21)
│   └── src/main/
│       ├── java/com/lagiism/
│       │   ├── account/          # Admin/Staff account CRUD & audit logs
│       │   ├── auth/             # JWT, Redis blacklist, OTP recovery, Google OAuth, CSRF
│       │   ├── catalog/          # Products & categories CRUD
│       │   ├── catalog/          # Products, categories & collections/drops CRUD
│       │   ├── cloudinary/       # Dynamic AES-256-GCM Cloudinary config & safe image upload
│       │   ├── cms/              # Public homepage aggregate & Admin CMS
│       │   ├── database/         # Admin DB status, pg_dump export, preview & restore
│       │   ├── email/            # Dynamic AES-256-GCM SMTP config & bilingual order/OTP emails
│       │   ├── location/         # Vietnam & global address autocomplete, verified_addresses cache & geocoder
│       │   ├── payment/          # PayOS bank-transfer QR creation, status sync & HMAC webhook
│       │   ├── platform/         # Order sales channel / platform CRUD
│       │   ├── shared/           # ApiResponse<T>, GlobalExceptionHandler, OpenAPI, health
│       │   └── user/             # Customer profile, storefront checkout, admin order & tracking
│       └── resources/db/migration/  # Flyway SQL migrations (V1–V15)
│       └── resources/db/migration/  # Flyway SQL migrations (V1–V21; PostgreSQL V18 in db/vendor/postgresql/)
├── lagiism-fe/                   # React 19 + Vite storefront & Admin Portal
│   └── src/
│       ├── app/routes/           # Centralized lazy-loaded router (AppRoutes.tsx)
│       ├── components/common/    # Shared chrome (Header, Footer, RouteFallback)
│       ├── components/common/    # Shared chrome (Header mega-menu, 2-column Footer, RouteFallback)
│       ├── features/
│       │   ├── about/            # Brand story section
│       │   ├── admin/            # Admin Portal (pages/ + components/{common,overview,orders,catalog,accounts,cms,integrations,database})
│       │   ├── auth/             # AuthModal + UserAuthPage
│       │   ├── bag/              # Shopping bag drawer + cookie/localStorage persistence
│       │   ├── checkout/         # Dedicated /checkout page + VN/global address autocomplete
│       │   ├── home/             # StorefrontPage + homepage sections & GSAP hooks
│       │   ├── order/            # Public token-gated /order/:orderCode details page
│       │   ├── payment/          # Scannable bank-transfer PaymentQrCard
│       │   ├── policies/         # Storefront policy & guide pages (/policies/:slug)
│       │   ├── profile/          # Member /profile page + ProfileInfoForm, PasswordChangeForm, OrderHistoryList
│       │   └── shop/             # ProductCard, ProductDetailView, ShopAllView, ShopTheSet
│       ├── lib/                  # Axios client (withCredentials, JWT auto-refresh & CSRF interceptors)
│       ├── services/             # Typed API service adapters
│       ├── stores/               # Zustand stores (auth, ui)
│       └── utils/                # Bag storage, productCache/Mapper, CMS socialLinks, store formatting & status colors
├── load-tests/                   # Grafana k6 stress & breakpoint load-testing suite
├── docker-compose.yml            # Local full-stack dev (Postgres 16, Redis 7, Backend)
├── docker-compose.prod.yml       # Production VPS stack (memory-constrained)
├── wrangler.toml / worker.js     # Cloudflare Workers Static Assets + /api/* edge proxy
├── .env.example                  # Environment variable template
└── RULES.md / AGENTS.md          # Architecture contract & agent rules
```

---

## Key Features

### Public Storefront
- **Editorial Homepage & Catalog:** Full-bleed edge-to-edge zero-gap architectural layout, custom `Terminatest` brand font & tightly cropped brand icon favicons, hover category & dynamic `NEW ARRIVALS` mega-menu header, dynamic homepage collection grid filtered by Admin-featured `NEW ARRIVALS` collections, uniform 4-column Archive By Category grid, borderless scroll-direction sticky filter bar on `/shop`, instant product navigation (lightweight `ProductCardResponse` grids, Redis-cached `ProductDetailResponse` on `GET /api/public/products/{slug}`, hover/touch detail & gallery image prefetching via in-memory `detailCache`/`prefetchedSlugs`, `fetchPriority="high"` hero preload, and 60s `stale-while-revalidate` caching), live **Shop The Set** modular kit builder (toggleable on/off in CMS), `OUT OF STOCK` badges & checkout guards, 2D Product Detail view with free-scrolling stacked editorial gallery, sticky details panel with numeric `1–4` sizing, collapsible category-aware **Size Guide** (`cm` measurements & fit guide), and **Buy Now** checkout shortcut, About Us manifesto with Vision, Mission & 4 Core Values, and 2-column architectural footer with 6 official `/policies/:slug` pages and CMS-managed social links.
- **Editorial Homepage & Catalog:** Full-bleed edge-to-edge zero-gap architectural layout, `Archivo` (`Archivo-Medium.ttf`) storefront typography & tightly cropped brand icon favicons, hover category & dynamic `NEW ARRIVALS` mega-menu header, dynamic homepage collection grid filtered by Admin-featured `NEW ARRIVALS` collections, uniform 4-column Archive By Category grid, borderless scroll-direction sticky filter bar on `/shop`, instant product navigation (lightweight `ProductCardResponse` grids, Redis-cached `ProductDetailResponse` on `GET /api/public/products/{slug}`, hover/touch detail & gallery image prefetching via in-memory `detailCache`/`prefetchedSlugs`, `fetchPriority="high"` hero preload, and 60s `stale-while-revalidate` caching), live **Shop The Set** modular kit builder (toggleable on/off in CMS), `OUT OF STOCK` badges & checkout guards, 2D Product Detail view with free-scrolling stacked editorial gallery, sticky details panel with numeric `1–4` sizing, collapsible category-aware **Size Guide** (`cm` measurements & fit guide), and **Buy Now** checkout shortcut, full-screen borderless CMS-driven About Us page, and 2-column architectural footer with borderless left-sidebar `/policies/:slug` pages and CMS-managed social links.
- **Customer Accounts & Profile (`/profile`):** Email/password registration & login, Google OAuth, OTP password recovery, brand icon Profile tab, dedicated profile & password management, and order history (filtering out cancelled unpaid orders) with payment QR codes, shipping codes, and clickable tracking links.
- **Dedicated Checkout (`/checkout`) & Vietnam/Global Address Autocomplete:** Borderless `JetBrains Mono` two-column checkout page with global country selector, cascading Vietnam 2-level administrative picker (34 provinces / 3,321 wards) + debounced street autocomplete backed by `/api/v1/locations/autocomplete` and self-growing `verified_addresses`, server-validated shipping fees (respecting Admin Free Shipping toggle), right-column inline Bank Transfer (VietQR) with real PayOS beneficiary account details, live 10-minute (`MM:SS`) QR expiration countdown, QR recreation & unpaid order cancellation, bilingual (VN + EN) order confirmation & cancellation emails, and private guest order lookup (`/order/:orderCode?token=...`).

### Admin Portal (`/admin`)
- **Overview (`/admin/overview`):** Realized revenue (`DELIVERED` only) vs. `ON HOLD` (`PENDING`, `CONFIRMED`, `SHIPPING`) KPIs, `WEEK` / `MONTH` / `YEAR` / `ALL` range filters, and stacked channel timelines (`ORDERS` / `REVENUE` toggle).
- **Orders & Platforms (`/admin/orders`, `/admin/orders/platforms`):**
  - Paginated & searchable orders list (`10 / 20 / 50` per page) with custom colored status & platform channel filter dropdowns, color-coded status badges, one-click colored next-status buttons (`PENDING → CONFIRMED → SHIPPING → DELIVERED`), and a 1-click **FREE SHIPPING (`0₫`)** toggle synced to checkout and backend order calculation.
  - Order Detail modal with editable customer & shipping info (with optional linked user-profile sync toggle and confirmation warning), shipping code & tracking URL editor, status progression rules, and cancel confirmation.
  - Manual order creation for registered users (auto-syncing missing profile defaults) or social/guest orders (defaulting to `BANK` payment).
  - Full CRUD for sales channels/platforms (`WEBSITE` and `INSTAGRAM` seeded as locked defaults) with brand logo color themes and order counts.
- **Catalog (`/admin/catalog/products`, `/admin/catalog/categories`, `/admin/catalog/collections`):** Paginated product CRUD with drag-and-drop Front, Back, and Extra Detail Gallery multi-image uploaders (auto-compressed client-side for large images), prominent **Storefront Visibility (`ACTIVE` / `INACTIVE`)** and **Stock Status (`IN STOCK` / `OUT OF STOCK`)** toggles with confirmation warning popups, colorway switcher + `+ ADD COLOR`, inline HEX color picker, live dot-formatted VND pricing, category management, and **Collections** management with `NEW ARRIVALS` / `ARCHIVE` status toggles and direct product assignment.
- **CMS (`/admin/cms`, `/admin/cms/shop-the-set`):**
  - **Homepage CMS (`/admin/cms`):** Hero, sections, reviews, site settings, interactive HTML5 canvas image cropper (`ImageCropModal`), 1-click **Homepage Section Visibility** toggles (`Shop The Look / Set`, `Origin Story`, `Archive By Category`), and dynamic **Footer Social Media Links** management (`social_links`).
  - **Homepage CMS (`/admin/cms`):** Hero, Origin Story, **About Us Page (`/about`)** hero & split story editor (with Cloudinary upload + interactive cropper), reviews, site settings, 1-click **Homepage Section Visibility** toggles (`Shop The Look / Set`, `Origin Story`, `Archive By Category`), and dynamic **Footer Social Media Links** management (`social_links`).
  - **Shop The Set (`/admin/cms/shop-the-set`):** Dedicated management page to assign, swap, and remove catalog products across the `TOP` and `BOTTOM` layers of the homepage Shop The Set builder, plus a direct homepage visibility toggle.
- **Integrations (`/admin/integrations/smtp`, `/admin/integrations/cloudinary`):** Dynamic SMTP and Cloudinary credentials stored encrypted in PostgreSQL using AES-256-GCM.
- **Users & Database (`/admin/users`, `/admin/database`):** Account management, audit logs, and PostgreSQL status, `pg_dump` export, preview, and restore.

---

## Local Development

### Prerequisites
- Docker & Docker Compose
- Node.js 20+ and npm

### 1. Configure Environment Variables
Copy `.env.example` to `.env` and fill in your local values (never commit `.env`):

```bash
cp .env.example .env
```

Key variables in `.env.example`:
- **Database:** `POSTGRES_DB`, `POSTGRES_USER`, `POSTGRES_PASSWORD`, `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`
- **Redis:** `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD`
- **Auth & Security:** `JWT_SECRET`, `JWT_ACCESS_EXPIRATION_MS`, `JWT_REFRESH_EXPIRATION_MS`, `ENCRYPTION_KEY`, `CORS_ALLOWED_ORIGINS`, `GOOGLE_CLIENT_ID`, `VITE_GOOGLE_CLIENT_ID`
- **Admin Bootstrap:** `ADMIN_EMAIL`, `ADMIN_PASSWORD` (seeded on startup only if no admin exists)
- **Media (optional env fallback; can also be configured in Admin UI):** `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`
- **Payments (PayOS):** `PAYOS_CLIENT_ID`, `PAYOS_API_KEY`, `PAYOS_CHECKSUM_KEY`, `PAYOS_RETURN_URL`, `PAYOS_CANCEL_URL`
- **Frontend:** `FRONTEND_URL`, `VITE_API_BASE_URL` (defaults to `http://localhost:8080/api` in dev)

### 2. Start Backend, PostgreSQL & Redis

```bash
docker compose up -d --build
```

Flyway automatically applies migrations `V1`–`V21` on startup. Swagger UI is available at `http://localhost:8080/swagger-ui.html` (dev profile; disabled in production).

### 3. Run Frontend Dev Server

```bash
npm --prefix lagiism-fe install
npm run dev:fe
```

### Root npm Scripts

```bash
npm run dev:fe      # Start Vite dev server (lagiism-fe)
npm run lint:fe     # Run TypeScript check (tsc --noEmit)
npm run build:fe    # Production Vite build (lagiism-fe/dist)
npm run preview:fe  # Preview production build
```

---

## API Overview

All REST endpoints return the unified `ApiResponse<T>` envelope (`{ success, message, data, timestamp }`).

| Area | Endpoints |
| :--- | :--- |
| **Auth** | `GET /api/auth/csrf`, `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/google`, `POST /api/auth/refresh`, `GET /api/auth/me`, `POST /api/auth/logout`, `POST /api/auth/change-password`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password` |
| **Public** | `GET /api/public/health`, `GET /api/public/homepage`, `GET /api/public/products` (lightweight `ProductCardResponse`), `GET /api/public/products/new-arrivals`, `GET /api/public/products/{slug}` (Redis-cached `ProductDetailResponse`), `GET /api/public/catalog/products`, `GET /api/public/catalog/categories`, `POST /api/public/orders`, `GET /api/public/orders/{orderCode}?token=...`, `POST /api/public/payments/payos/webhook`, `POST /api/public/payments/payos/{orderCode}/sync` |
| **Public** | `GET /api/public/health`, `GET /api/public/homepage`, `GET /api/public/catalog/products`, `GET /api/public/catalog/categories`, `GET /api/public/catalog/drops`, `GET /api/public/catalog/new-arrivals`, `GET /api/v1/locations/autocomplete`, `POST /api/public/orders`, `GET /api/public/orders/{orderCode}?token=...`, `POST /api/public/orders/{orderCode}/cancel?token=...`, `POST /api/public/payments/payos/webhook`, `POST /api/public/payments/payos/{orderCode}/sync`, `POST /api/public/payments/payos/{orderCode}/recreate` |
| **User** | `GET/PUT /api/user/profile`, `GET/POST /api/user/orders` |
| **Admin** | `/api/admin/cms/*`, `/api/admin/catalog/products`, `/api/admin/catalog/categories`, `/api/admin/accounts`, `/api/admin/orders` (+ `/{id}/status`, `/{id}/tracking`, `/{id}/customer-info`, `/{id}/payment/sync`), `/api/admin/platforms`, `/api/admin/audit-logs`, `/api/admin/smtp`, `/api/admin/cloudinary`, `/api/admin/media/upload`, `/api/admin/database/*` |
| **Admin** | `/api/admin/cms/*`, `/api/admin/catalog/products`, `/api/admin/catalog/categories`, `/api/admin/catalog/drops` (+ `/{id}/new-arrival`), `/api/admin/accounts`, `/api/admin/orders` (+ `/{id}/status`, `/{id}/tracking`, `/{id}/customer-info`, `/{id}/payment/sync`), `/api/admin/platforms`, `/api/admin/audit-logs`, `/api/admin/smtp`, `/api/admin/cloudinary`, `/api/admin/media/upload`, `/api/admin/database/*` |

---

## Database Migrations (Flyway)

Migrations live in `lagiism-be/src/main/resources/db/migration/` (`V1` through `V15`):
Migrations live in `lagiism-be/src/main/resources/db/migration/` (`V1` through `V21`, plus PostgreSQL-specific `db/vendor/postgresql/V18`):
- `V1`–`V2`: Initial schema & seed data
- `V3`–`V4`: User auth, Google OAuth, role refactoring
- `V5`–`V6`: User profiles, member & guest/admin orders
- `V7`: Site visit analytics (`site_visits`)
- `V8`: Updated homepage hero banner asset
- `V9`: Encrypted dynamic Cloudinary configuration (`cloudinary_configs`)
- `V10`: Order shipping code & tracking URL columns
- `V11`: Order platforms table (`order_platforms`, seeding `WEBSITE` & `INSTAGRAM`)
- `V12`: Bank-transfer payment status & QR fields on `orders`
- `V13`: Guest `recipient_email` and `public_access_token` on `orders`
- `V14`: Product `gallery_images_json` for multi-image product details
- `V15`: Product `out_of_stock` availability flag
- `V16`–`V17`: Vietnam administrative tables (`provinces`, `wards`, `verified_addresses`) & official dataset seed (34 provinces, 3,321 wards)
- `db/vendor/postgresql/V18`: PostgreSQL `pg_trgm` extension & GIN trigram indexes on `verified_addresses`
- `V19`: Drops/Collections table (`drops` with `is_new_arrival`) & `products.drop_code`
- `V20`: PayOS beneficiary account fields (`payos_account_name`, `payos_account_number`, `payos_bank_bin`) on `orders`
- `V21`: PayOS 10-minute QR expiration timestamp (`payos_expired_at`) on `orders`

---

## Deployment

- **Frontend:** Deployed to Cloudflare Workers Static Assets using root `wrangler.toml` and `worker.js` (proxies `/api/*` and `/actuator/*` to `env.API_ORIGIN`, and edge pre-fetches `/api/public/homepage` & `/api/public/catalog/products` directly into storefront HTML routes so public pages hydrate without client-side JSON calls). Set `API_ORIGIN` in Cloudflare Worker Variables & Secrets.
- **Backend:** Built and deployed via Docker Compose (`docker-compose.prod.yml`) and `.github/workflows/deploy-backend.yml` with `/actuator/health` verification and automatic `:previous` rollback.
 via Docker Compose (`docker-compose.prod.yml`) and `.github/workflows/deploy-backend.yml` with `/actuator/health` verification and automatic `:previous` rollback.

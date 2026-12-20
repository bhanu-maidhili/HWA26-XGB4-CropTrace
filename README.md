![CropTrace logo](frontend/public/icons/logo.png)

# CropTrace

**Tamper-evident produce traceability and a direct farmer-to-buyer marketplace for Andhra Pradesh agriculture.**

Team Root Rangers · Team ID HWA26-XGB4 · HackWithAditya 2026 · Aditya University · AgriTech

![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white) ![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white) ![Vite](https://img.shields.io/badge/Vite-build-646CFF?logo=vite&logoColor=white) ![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwindcss&logoColor=white) ![Supabase](https://img.shields.io/badge/Supabase-backend-3ECF8E?logo=supabase&logoColor=white)

---

## 📑 Table of Contents

1. [Project Overview](#1-project-overview)
2. [Problem Statement](#2-problem-statement)
3. [Proposed Solution](#3-proposed-solution)
4. [Key Features](#4-key-features)
5. [How CropTrace Works](#5-how-croptrace-works)
6. [Technology Stack](#6-technology-stack)
7. [System Architecture](#7-system-architecture)
8. [Project Folder Structure](#8-project-folder-structure)
9. [Installation and Setup](#9-installation-and-setup)
10. [Environment Variables and Configuration](#10-environment-variables-and-configuration)
11. [Running the Application](#11-running-the-application)
12. [API Documentation](#12-api-documentation)
13. [Database and Data Management](#13-database-and-data-management)
14. [Testing](#14-testing)
15. [Future Enhancements](#15-future-enhancements)
16. [Team Information](#16-team-information)
17. [Acknowledgements](#17-acknowledgements)

---

## 1. Project Overview

CropTrace is a multilingual single-page web application that follows a harvest lot from the farm gate to the retail shelf. Farmers register land, crops and harvests and generate a QR code for each batch. Buyers verify a batch by scanning its QR code, negotiate prices on a marketplace and place orders. Transporters log custody handovers along the way, and every handover is written to a SHA-256 hash-chained ledger that anyone can verify from the public trace page. Administrators monitor chain integrity and audit activity.

| Item | Detail |
| --- | --- |
| Project | CropTrace |
| Team | Root Rangers |
| Team ID | HWA26-XGB4 |
| Event | HackWithAditya 2026 |
| Institution | Aditya University |
| Domain | Agriculture Technology (AgriTech) |
| Target region | Andhra Pradesh, India |
| Portals | Farmer, Buyer, Transporter, Admin |
| Languages | English, Telugu, Hindi |
| Application type | React single-page application with a Supabase backend |

---

## 2. Problem Statement

Buyers of agricultural produce often cannot verify where a lot was grown, who handled it, or whether its records were altered along the supply chain. Farmers, in turn, lack a direct channel to buyers and a clear view of how the final price is shared between each stage of the chain. Both gaps weaken trust and reduce the value that reaches the farmer.

---

## 3. Proposed Solution

CropTrace gives every harvest batch a QR-linked public record that covers its land, crop, harvest details and a timeline of events. Each custody handover (harvest, aggregator, transporter, retailer) is appended to a SHA-256 hash chain, so any later edit to a price, date, location or handler name is detected when the chain is re-verified. A built-in marketplace connects farmers directly with buyers through requests, counter-offers and orders, and a Fair Income dashboard shows how the price grows at each stage.

---

## 4. Key Features

| Feature | Description | Main source files |
| --- | --- | --- |
| Registration and sign-in | Email or 10-digit mobile number, role selection, email OTP verification when enabled, password reset | `services/authService.ts`, `features/landing/LandingAuthPage.tsx` |
| Land registration | Plots with survey number, area, soil type, irrigation type, photos and documents | `features/farmer/LandsPage.tsx` |
| Crop tracking | Crops per plot with variety, sowing and expected harvest dates, growth status and cultivation records | `features/farmer/CropsPage.tsx` |
| Harvest batches | Batch ID, quantity, grade (A, B or C), moisture, organic flag, photos and timeline | `features/farmer/HarvestsPage.tsx` |
| QR code generation | QR per batch, downloadable as PNG and printable as a label | `components/QRModal.tsx`, `features/farmer/QRManagementPage.tsx` |
| QR code scanning | Camera scan, QR image upload or manual batch code on the buyer Verify page and the transporter handover page | `features/buyer/BuyerVerificationPage.tsx`, `features/trace/LogHandoverPage.tsx` |
| Public trace page | Origin, timeline, custody ledger and integrity status at `/trace/:batchId` | `features/trace/PublicTracePage.tsx` |
| Hash-chained custody ledger | Append-only handover records linked by SHA-256 hashes, verified in the browser | `utils/hashChain.ts`, `services/handoverService.ts` |
| Transporter portal | Dashboard, pickup queue, handover logging with optional photo, and handover history | `features/transporter/*`, `features/trace/HandoverForm.tsx` |
| Admin portal | Chain-integrity dashboard, audit log viewer with filters, integrity checks and a 5-case tamper detection demo | `features/admin/*` |
| Audit logging | Handover events, denied-access (403) events and rate-limit (429) events | `services/handoverService.ts`, `components/ProtectedRoute.tsx`, `utils/rateLimiter.ts` |
| Marketplace | Farmer listings with price and mandi reference price; buyer browsing, filtering and a nearby-distance filter | `features/farmer/ListingsPage.tsx`, `features/buyer/Marketplace.tsx` |
| Buyer connection | Purchase requests, counter-offers, revised offers, acceptance and rejection | `features/buyer/BuyerRequests.tsx`, `features/farmer/ProcurementPage.tsx` |
| Orders and payment method | Fulfilment tracking (Confirmed, Packed, In Transit, Delivered), payment method selection (Online UPI / NetBanking or Pay on Delivery) and an order invoice view | `features/farmer/OrdersPage.tsx`, `features/buyer/BuyerOrders.tsx` |
| Market price information | Dashboard price widget and a Market Tracker with crop, mandi, price per kg and quintal, range and weekly change | `components/MarketPriceWidget.tsx`, `features/farmer/LiveMarketTrackerPage.tsx` |
| Quality-based fair pricing | Fair price range derived from the mandi reference and the batch grade, shown as a badge | `utils/qualityPricing.ts`, `components/QualityFairPriceBadge.tsx` |
| Fair Income dashboard | Price at each stage (farm gate, aggregator, transporter, retailer), the farmer's share of the consumer price, print and CSV export | `features/farmer/FarmerIncomePage.tsx` |
| Buyer ratings and issue reports | Star ratings and quality issue reports per batch | `utils/buyerFeedback.ts` |
| AI crop disease detection | Leaf image analysis with disease name, confidence, severity and step-by-step advice, plus saved history | `features/farmer/DiseaseDetectPage.tsx`, `backend/supabase/functions/analyze-disease/index.ts` |
| Guest leaf check | Two free leaf analyses from the landing page without an account | `features/landing/GuestAIDetectModal.tsx` |
| Multilingual interface and voice | English, Telugu and Hindi, with read-aloud through the browser speech synthesis API and an onboarding guide | `data/translations.ts`, `utils/speakText.ts`, `components/PageVoiceButton.tsx` |
| Demo mode | Complete walkthrough with sample data and Demo Sign In for every role, no backend required | `data/mockData.ts`, `services/*` |
| Installable web app metadata | Web app manifest with name, theme colour and icon | `public/manifest.json` |

### Feature workflows

#### Farmer registration

1. Choose a role on the landing page and register with an email address or a 10-digit Indian mobile number (optional `+91`). Mobile numbers are mapped internally to `<digits>@phone.croptrace.app` for authentication.
2. With Supabase configured, sign-up uses Supabase Auth and, when email confirmation is enabled, a 6-digit code that is verified in the app.
3. A database trigger creates the matching `profiles` row, and the user lands on the dashboard for their role.
4. **Demo Sign In** opens a sample Farmer, Buyer, Transporter or Admin account without a backend.

#### Crop tracking

1. Register a **land plot** with survey number, area, soil and irrigation details.
2. Add a **crop** on the plot. Status moves through `Growing`, `Flowering`, `Ready to Harvest` and `Harvested`.
3. Append **cultivation records** to the crop.
4. At harvest, create a **harvest batch** with quantity, grade, moisture, organic flag and photos.

#### QR code generation and scanning

1. Each batch is assigned a trace URL of the form `<site-origin>/trace/<batchId>`, stored as the batch's QR payload.
2. The farmer opens the QR dialog to download a PNG or print a label.
3. A buyer opens **Verify** and scans the QR with the camera, uploads a QR image or types the batch code.
4. The code opens the public trace page, which loads the batch through the `get_public_trace` database function together with its handover ledger.

#### Custody handover and tamper detection

1. A transporter opens **Log Handover**, scans the batch QR or enters the batch code, and records the stage, handler, location, price per kg, notes and an optional photo.
2. CropTrace assigns the next sequence number and computes a SHA-256 hash over the event fields and the previous event's hash. The first record links to the literal value `GENESIS`.
3. The record is saved to `batch_handovers` and an audit entry is written.
4. Whenever the trace page, admin dashboard or integrity page loads a batch, the chain is re-verified. A changed field or broken link flags the batch and identifies the first affected step.

#### Marketplace and buyer connection

1. The farmer lists a batch with a price per kg and a mandi reference price.
2. The buyer sends a purchase request with quantity and offered price.
3. The farmer accepts, rejects or counters. The buyer can accept a counter-offer or revise the request.
4. On acceptance, an order is created, listing stock is reduced and a "Buyer Order Confirmed" event is added to the batch timeline by a database trigger.
5. The farmer advances the fulfilment status, and each change is added to the timeline.

#### Market price information

The farmer dashboard shows a price widget, and the **Market Tracker** page lists crops by mandi with price per kg and quintal, minimum and maximum price and weekly change. Listings compare the asking price with the mandi reference price, and the quality-based fair price badge turns that reference into a grade-adjusted range.

---

## 5. How CropTrace Works

```mermaid
flowchart LR
    A[Farmer registers] --> B[Adds land and crop]
    B --> C[Creates harvest batch]
    C --> D[QR code generated<br/>/trace/BATCH-ID]
    C --> E[Lists batch on marketplace]
    E --> F[Buyer sends purchase request]
    F --> G{Farmer decision}
    G -->|Counter-offer| F
    G -->|Accept| H[Order created]
    H --> I[Fulfilment updates]
    C --> L[Custody handovers logged<br/>SHA-256 hash chain]
    L --> M[Transporter and retailer<br/>scan QR and log handover]
    D --> J[Buyer or public scans QR]
    M --> K[Public trace page<br/>timeline, ledger, integrity check]
    J --> K
    L --> N[Admin integrity dashboard<br/>and audit logs]
```

---

## 6. Technology Stack

| Layer | Technology |
| --- | --- |
| Language | TypeScript 5 |
| UI framework | React 18 |
| Routing | React Router DOM 6 with lazy-loaded routes |
| Build tool | Vite with `@vitejs/plugin-react` and manual vendor chunks |
| Styling | Tailwind CSS 3, PostCSS, Autoprefixer |
| Charts | Recharts |
| Icons | lucide-react |
| QR generation | qrcode.react |
| QR scanning | jsQR with the browser `getUserMedia` camera API |
| Integrity hashing | Web Crypto API (SHA-256) |
| Voice output | Browser Speech Synthesis API |
| Backend platform | Supabase: Auth, PostgreSQL, Storage, Edge Functions |
| Supabase client | `@supabase/supabase-js` 2 |
| Edge Function runtime | Deno |
| AI | Google Gemini API (vision), called from the `analyze-disease` Edge Function |
| Testing | Vitest |
| Hosting configuration | Firebase Hosting (`firebase.json`) with single-page-app rewrites, and a `public/_redirects` fallback |
| Fonts | Inter and Plus Jakarta Sans (Google Fonts) |

---

## 7. System Architecture

CropTrace is a client-side React application that selects its data source at runtime.

| Mode | Condition | Data storage |
| --- | --- | --- |
| Backend mode | Supabase variables are set and the user is not a demo user | Supabase PostgreSQL, Storage and Edge Functions |
| Demo mode | Supabase variables are not set, or the user signed in through Demo Sign In | Browser `localStorage`, seeded from `data/mockData.ts` |

```mermaid
flowchart TB
    subgraph Browser["Browser: React + Vite SPA"]
        UI[Pages and components<br/>features/ and components/]
        CTX[Context providers<br/>Auth, AppData, Language]
        SVC[Services<br/>authService, farmService, marketService,<br/>handoverService, supabaseDataService]
        UTL[Utilities<br/>hashChain, rateLimiter,<br/>qualityPricing, speakText]
    end

    subgraph Supabase["Supabase project"]
        AUTH[Auth]
        DB[(PostgreSQL<br/>tables, RLS, triggers, RPC)]
        STO[Storage bucket<br/>croptrace-media]
        EDGE[Edge Function<br/>analyze-disease]
    end

    GEM[Google Gemini API]

    UI --> CTX --> SVC
    SVC --> UTL
    SVC -->|supabase-js| AUTH
    SVC -->|supabase-js| DB
    SVC -->|upload| STO
    SVC -->|functions.invoke| EDGE
    EDGE -->|vision request| GEM
    EDGE -->|insert report| DB
    SVC -. demo mode .-> LS[(localStorage)]
```

### Roles and routes

| Route | Access | Purpose |
| --- | --- | --- |
| `/` | Public | Landing page, sign in, registration, guest leaf check |
| `/trace/:batchId` | Public | Public traceability page with custody ledger and integrity status |
| `/farmer/*` | Farmer | `dashboard`, `profile`, `lands`, `crops`, `disease-detect`, `harvests`, `qr`, `listings`, `market-tracker`, `procurement`, `orders`, `income`, `settings` |
| `/buyer/*` | Buyer | `dashboard`, `marketplace`, `verify`, `disease-detect`, `requests`, `orders`, `profile`, `settings` |
| `/transporter/*` | Transporter | `dashboard`, `pickups`, `handover`, `history` |
| `/admin/*` | Admin | `dashboard`, `audit-logs`, `integrity` |

`ProtectedRoute` restricts each portal to its role, shows a 403 screen to other roles and writes an `ACCESS_DENIED_403` audit entry. In the database, Row Level Security governs data access.

### Operating notes

- The shipped SQL provisions Farmer and Buyer profiles. The Transporter and Admin portals are available through Demo Sign In, and handover records created there are kept in browser storage.
- Market price figures come from reference data bundled with the application and do not call an external price service.
- Payment selection records the chosen method on the order. No external payment gateway is integrated.
- Buyer ratings and issue reports are stored in the browser's `localStorage`.

---

## 8. Project Folder Structure

```text
.
├── README.md
├── .gitignore
├── backend/
│   └── supabase/
│       ├── schema.sql                     # Core tables, RLS, triggers, RPC, storage bucket
│       ├── r1_r2_phase2.sql               # Handover hash-chain ledger, audit logs, CT-104 seed
│       └── functions/
│           └── analyze-disease/
│               └── index.ts               # Edge Function: Gemini leaf-image diagnosis
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.ts
    ├── tailwind.config.js
    ├── postcss.config.js
    ├── tsconfig.json
    ├── tsconfig.app.json
    ├── firebase.json                      # Firebase Hosting config (SPA rewrite)
    ├── .env.example                       # Template for frontend variables
    ├── public/
    │   ├── manifest.json
    │   ├── _redirects                     # SPA fallback
    │   ├── icons/                         # Logo and favicon
    │   └── images/                        # Landing page and sample-data imagery
    ├── tests/
    │   └── tamperDetection.test.ts        # Hash chain and tamper detection tests
    └── src/
        ├── main.tsx                       # Entry point
        ├── App.tsx                        # Route table
        ├── components/                    # Layouts, sidebar, QRModal, MarketPriceWidget, voice button, ...
        ├── context/                       # AuthContext, AppDataContext, LanguageContext
        ├── data/                          # types.ts, mockData.ts, translations.ts (en/te/hi)
        ├── features/
        │   ├── landing/                   # Landing, auth forms, how-it-works, guest leaf check
        │   ├── farmer/                    # Lands, crops, harvests, QR, listings, orders, income, disease, market tracker
        │   ├── buyer/                     # Marketplace, QR verification, requests, orders
        │   ├── transporter/               # Dashboard, pickup queue, history
        │   ├── admin/                     # Dashboard, audit logs, integrity
        │   └── trace/                     # Public trace page, handover form and page
        ├── lib/supabaseClient.ts          # Supabase client and configuration flag
        ├── services/
        │   ├── authService.ts             # Demo-mode and Supabase authentication
        │   ├── farmService.ts             # Demo-mode farm logic
        │   ├── marketService.ts           # Demo-mode marketplace and order logic
        │   ├── handoverService.ts         # Custody ledger and audit log reads and writes
        │   ├── supabaseDataService.ts     # Supabase reads, writes, storage, RPC, Edge Function call
        │   └── __tests__/croptrace.test.ts
        └── utils/                         # hashChain, rateLimiter, qualityPricing, buyerFeedback,
                                           # speakText, translateData, apLocation, format, imageCompress, ...
```

---

## 9. Installation and Setup

### Prerequisites

| Requirement | Purpose |
| --- | --- |
| Node.js (LTS) and npm | Install dependencies and run the frontend |
| Supabase project | Accounts, shared data, storage, custody ledger and AI detection (demo mode runs without it) |
| Supabase CLI | Deploy the Edge Function |
| Google AI Studio API key | AI disease detection |

### Frontend

Clone the repository, then from the project root:

```bash
cd frontend
npm install
cp .env.example .env
```

Set the values in `frontend/.env` as described in [Environment Variables and Configuration](#10-environment-variables-and-configuration).

### Backend (Supabase)

1. Create a project at [supabase.com](https://supabase.com).
2. Open **SQL Editor → New query**, paste the contents of `backend/supabase/schema.sql` and run it. This creates the profiles, lands, crops, harvest batches, listings, orders and disease report tables, Row Level Security policies, triggers, the `get_public_trace` function, the `public_profiles` view and the `croptrace-media` storage bucket.
3. In a new query, run `backend/supabase/r1_r2_phase2.sql`. This creates the `batch_handovers` and `audit_logs` tables with their policies and seeds the sample batch `CT-104` with a four-stage hash chain.
4. Copy the project URL and the anon (publishable) key from **Project Settings → API** into `frontend/.env`.
5. For mobile-number sign-up, email confirmation must be disabled in Supabase Auth settings. With confirmation enabled, users register with an email address.
6. Deploy the AI Edge Function from the `backend` directory, using the project reference shown in the Supabase dashboard:

```bash
cd backend
supabase link --project-ref <project-ref>
supabase secrets set GEMINI_API_KEY=<your-google-ai-studio-key>
supabase functions deploy analyze-disease
```

---

## 10. Environment Variables and Configuration

### Frontend (`frontend/.env`)

| Variable | Description |
| --- | --- |
| `VITE_SUPABASE_URL` | Supabase project URL, for example `https://<project-id>.supabase.co` |
| `VITE_SUPABASE_ANON_KEY` | Supabase anon or publishable key; safe for the browser because access is governed by Row Level Security |

When either variable is empty, the application runs in demo mode.

### Edge Function secrets (configured in Supabase)

| Secret | Description |
| --- | --- |
| `GEMINI_API_KEY` | Google AI Studio key read by the `analyze-disease` function |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | Provided automatically by the Supabase Edge runtime |

Keep `GEMINI_API_KEY` and any Supabase service-role key out of `VITE_*` variables, which Vite embeds in the public JavaScript bundle. The repository's `.gitignore` excludes `.env` files while keeping `.env.example`.

---

## 11. Running the Application

Run all commands from the `frontend/` directory.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Type-check with `tsc -b` and build to `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm test` | Run the full Vitest suite once |
| `npm run test:tamper` | Run only the hash chain tamper detection tests |

```bash
cd frontend
npm run dev
```

Open the local address printed by Vite.

### Demo mode

Leave the Supabase variables empty, pick a role on the landing page and select **Demo Sign In**. The application loads sample data from `data/mockData.ts`, including the sample batch `CT-104` with a four-stage custody chain. Open it from the Verify page or at `/trace/CT-104`. AI leaf analysis requires Supabase and the deployed Edge Function.

### Production build and hosting

`npm run build` writes static files to `frontend/dist/`. `firebase.json` serves `dist` and rewrites all paths to `/index.html`, and `public/_redirects` provides the same single-page fallback for hosts that read that file.

---

## 12. API Documentation

CropTrace has no custom REST server. The frontend talks to Supabase directly, and the custom endpoints are one database function and one Edge Function.

### Database function: `get_public_trace`

Callable by anonymous and authenticated users. Looks up a harvest batch by code, case-insensitively, and returns non-sensitive origin data.

```ts
supabase.rpc('get_public_trace', { p_code: 'CT-104' })
```

Returns `null` when no batch matches. Otherwise it returns JSON containing `batch`, `land`, `farmer` (id, name, village, district, state), `listing` and `diseaseReports`. The custody ledger is read separately from `batch_handovers`, which is publicly readable.

### Edge Function: `analyze-disease`

`POST` with CORS enabled. Sends a leaf image to the Gemini API and returns a structured diagnosis.

```ts
supabase.functions.invoke('analyze-disease', { body: { /* fields below */ } })
```

| Request field | Type | Notes |
| --- | --- | --- |
| `image_base64` | string | Base64 image data; alternatively provide `image_url` |
| `mime_type` | string | Defaults to `image/jpeg` |
| `image_url` | string | `data:` or `http(s)` URL; required for a report to be saved |
| `crop_name` | string | Optional crop hint |
| `crop_id`, `land_id`, `land_name` | string | Optional; linked to the saved report |
| `save_report` | boolean | `true` requires an authenticated user; a report is saved for signed-in users unless set to `false` |

Success response:

```json
{
  "detected_crop": "string",
  "disease_name": "string",
  "confidence": 0,
  "severity": "Healthy | Moderate | Alert",
  "prevention_steps": ["string"],
  "treatment_advice": "string",
  "report": null
}
```

`report` holds the saved `disease_reports` row when a report was stored. Errors return `{ "error": "..." }` with status 400, 401, 405, 500 or 502. Treatment advice is guidance, and confirming it with a local agriculture officer before spraying is recommended.

---

## 13. Database and Data Management

Defined in `backend/supabase/schema.sql` and `backend/supabase/r1_r2_phase2.sql` (PostgreSQL on Supabase).

| Table or object | Purpose |
| --- | --- |
| `profiles` | Extends `auth.users`; role, contact details, village, district and language (`en`, `te`, `hi`) |
| `public_profiles` (view) | Non-sensitive profile fields for marketplace and QR lookups |
| `lands` | Farmer land plots with survey number, area, soil, irrigation, photos and documents |
| `crops` | Crops per plot with dates, status and cultivation `records` (JSONB) |
| `harvest_batches` | Harvest lots with unique `batch_id`, quantity, `timeline` (JSONB) and `qr_payload` |
| `marketplace_listings` | Price, mandi reference price, available kg and status (`active`, `sold`, `paused`) |
| `orders` | Purchase requests and orders with status, fulfilment status and `negotiation_history` (JSONB) |
| `disease_reports` | AI diagnoses with confidence, severity and treatment advice |
| `batch_handovers` | Append-only custody ledger: stage, handler, location, price, notes, `prev_hash` and `event_hash` |
| `audit_logs` | Activity trail with user, role, action, batch and JSON details |

```mermaid
erDiagram
    profiles ||--o{ lands : owns
    profiles ||--o{ crops : grows
    lands ||--o{ crops : hosts
    crops ||--o{ harvest_batches : yields
    harvest_batches ||--o{ marketplace_listings : "listed as"
    marketplace_listings ||--o{ orders : receives
    profiles ||--o{ orders : "buyer and farmer"
    crops ||--o{ disease_reports : has
    harvest_batches ||--o{ batch_handovers : "custody chain"
    harvest_batches ||--o{ audit_logs : "activity"
```

### Tamper-evident hash chain

Each ledger row stores the hash of the previous row (`prev_hash`) and its own hash (`event_hash`). The hash is a SHA-256 digest of this canonical string:

```text
batch_id | sequence_no | stage | handler_name | location | price_per_kg (2 decimals) | notes | prev_hash
```

- The first record of a batch uses `GENESIS` as its `prev_hash`.
- Valid stages are `harvest`, `aggregator`, `transporter` and `retailer`.
- Verification runs in the browser with the Web Crypto API and reports the first step whose link or hash does not match.
- The admin integrity page includes a five-case demo that alters a price, a date note, a location, a handler name and a chain link, and reports how many alterations were detected.
- `batch_handovers` defines only read and insert policies, so rows cannot be updated or deleted through the API.

### Triggers, policies and storage

- `on_auth_user_created` creates a `profiles` row on sign-up.
- `trg_sync_order_side_effects` reduces listing stock when an order is accepted and appends events to the batch timeline.
- Row Level Security is enabled on every table. Farmers manage their own records, order participants see their own orders, and active listings and harvest batches are publicly readable.
- The `croptrace-media` storage bucket is publicly readable and limited to 2 MB per file (JPEG, PNG, WebP, PDF). Uploads are restricted to a folder named after the user's ID, and the client compresses images before upload.
- A client-side sliding-window rate limiter (5 requests per 10 seconds by default) protects handover recording, buyer bids and integrity checks, and blocked attempts are written to the audit log as `RATE_LIMIT_429_*` events.

---

## 14. Testing

Vitest suites live in `frontend/src/services/__tests__/croptrace.test.ts` and `frontend/tests/tamperDetection.test.ts`. They cover:

- Authentication flows for email and mobile identifiers
- Land, crop, harvest and QR timeline creation
- Buyer bids, counter-offers, order acceptance and status updates
- Rate limiting and its audit logging
- Quality-based fair pricing, buyer ratings and issue reports
- English, Telugu and Hindi translations, speech fallback and onboarding persistence
- SHA-256 hash chain verification, including the seeded `CT-104` hashes and detection of all five tamper cases

```bash
cd frontend
npm test
```

---

## 15. Future Enhancements

The items below are proposed improvements and are not part of the current implementation.

- Connect the Market Tracker and price widget to a live mandi price source.
- Integrate a payment gateway and store payments in a dedicated database table.
- Extend database role support and Row Level Security policies to Transporter and Admin accounts, with role-restricted write access to the custody ledger.
- Move rate limiting from the browser to the server.
- Add offline support with a service worker for low-connectivity areas.
- Add end-to-end tests and a continuous integration pipeline.
- Extend location, crop and mandi data beyond Andhra Pradesh.

---

## 16. Team Information

**Team Name:** Root Rangers\
**Team ID:** HWA26-XGB4\
**Hackathon:** HackWithAditya 2026\
**Institution:** Aditya University

---

## 17. Acknowledgements

- **HackWithAditya 2026** and **Aditya University** for hosting the hackathon.
- [Supabase](https://supabase.com) for authentication, database, storage and Edge Functions.
- [Google Gemini API](https://ai.google.dev) for leaf image analysis.
- The open-source projects used in this application: React, React Router, Vite, Tailwind CSS, Recharts, lucide-react, qrcode.react, jsQR and Vitest.
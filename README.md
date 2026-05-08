# InView — Immersive 360° Property Tours

A SaaS platform for creating navigable 360° virtual property tours using only a smartphone. Built for real estate agencies, short-term rental hosts, and construction companies.

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend Web | React + Vite + TypeScript |
| Mobile Capture | React Native + Expo |
| 3D Rendering | React Three Fiber + Three.js |
| Backend + Auth | Supabase (PostgreSQL + Auth + Storage) |
| Styling | Tailwind CSS |
| Data Fetching | TanStack Query |

## Monorepo Structure

```
inview/
├── apps/
│   ├── web/          # Agency dashboard + public tour viewer
│   └── mobile/       # Guided panorama capture app
└── packages/
    └── shared/       # TypeScript types shared across apps
```

## Getting Started

### Prerequisites
- Node.js 20+
- npm 10+
- Supabase project (see [supabase.com](https://supabase.com))
- Expo CLI: `npm install -g expo-cli`

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables

**Web app** (`apps/web/.env`):
```
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-anon-key
```

**Mobile app** (`apps/mobile/.env`):
```
EXPO_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

### 3. Set up Supabase
Run the migrations in `supabase/migrations/` in order via the Supabase SQL editor or CLI:
```bash
supabase db push
```

### 4. Run the web app
```bash
npm run dev:web
```

### 5. Run the mobile app
```bash
npm run dev:mobile
```

## Architecture

### Multi-tenancy
Every agency gets isolated data via Supabase Row Level Security (RLS). All queries are automatically scoped to the authenticated user's agency.

### Panorama Format
Panoramas must be equirectangular (2:1 aspect ratio), minimum 4096×2048px. WebP is recommended for performance.

### Public Tour Links
Tours are accessible via `/tour/:slug` — no login required. Slugs are generated automatically when a tour is published.

## MVP Scope

- [x] Agency login / signup
- [x] Dashboard: create & manage properties
- [x] Upload 360° panoramas per room
- [x] Connect rooms via navigation hotspots
- [x] Immersive browser-based tour viewer (WebGL, gyroscope)
- [x] Public shareable tour links

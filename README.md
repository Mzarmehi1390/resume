# Portfolio — Liquid Glass, full stack

A bilingual (فارسی / English) portfolio and résumé platform: a Liquid Glass
frontend built with React Server Components, a CMS that edits the site's content,
a contact inbox with an admin panel, session-based authentication, search, and a
journal — all of it running on zero database dependencies.

This branch replaces the previous v1.2 implementation. The content, the API
surface and the security rules were carried over; the frontend and the whole
source structure were rebuilt on Next.js and TypeScript. The previous code is
still in `main`'s history and on the archived branches.

---

## What it does

**Public**

| Page | Path | Notes |
| --- | --- | --- |
| Home | `/` | Hero, about, services, skills, experience, projects, testimonials, contact |
| Home (EN) | `/en` | Same content from the `i18n.en` overlay, `lang="en"`, LTR |
| Journal | `/journal`, `/en/journal` | Posts from the content file, `BlogPosting` JSON-LD |
| Post | `/journal/[slug]` | Static params generated from the CMS content |
| Search | `/search` | Server-rendered, type filters, pagination, Persian-aware normalisation |
| Sign in | `/login`, `/en/login` | Plain form + server action, no client JS required |

**Platform**

- **Contact inbox** — the form validates on both sides, is rate limited, and the
  message is stored in `data/runtime/messages.ndjson` before any mail is sent.
  Optional Resend delivery: a mail failure never loses the message. Admins can
  export CSV and create checksummed message snapshots with a guarded, two-step restore.
- **Admin panel** (`/admin`) — inbox with read/archive/delete, content editor for
  both JSON files with revision-guarded saves, account creation and role changes,
  and an audit trail.
- **Auth** — scrypt password hashes, opaque 256-bit session tokens stored as
  SHA-256 digests, eight-hour `HttpOnly` `SameSite=Strict` cookie, capability
  checks on every mutation, and a login rate limit.
- **Roles** — `admin`, `editor`, `member` with an explicit capability matrix.
- **Audit** — append-only NDJSON of sign-ins, failed and rate-limited attempts,
  contact submissions, message changes and content saves. Never a password, never
  a token.
- **Health** — `/api/health` reports status, uptime and store counts.
- **SEO** — per-locale metadata, hreflang alternates, `sitemap.xml` with
  language alternates, `robots.txt` that keeps `/admin`, `/login` and `/api` out,
  a web manifest, a build-time social card, and `Person` / `WebSite` /
  `ProfilePage` / `BlogPosting` JSON-LD built from the same content.

---

## Stack, and why

| Layer | Choice | Reason |
| --- | --- | --- |
| Framework | **Next.js 14, App Router** | Server rendering for every page (first paint + SEO), route handlers for the API, server actions for the panel |
| Language | **TypeScript, strict** | `strict` + `noUncheckedIndexedAccess`: content, sessions and messages are typed end to end |
| UI | **React Server Components** | Only the header, filters/dialog, contact form, theme toggle, reveal and print button are client islands |
| Styling | **Tailwind CSS + CSS custom properties** | Utilities for layout, tokens for the material — one glass recipe, re-tuned from one file |
| Motion | **CSS + one IntersectionObserver** | No motion library: compositor-only transforms, `prefers-reduced-motion` honoured in CSS |
| Forms | **React Hook Form + Zod** | One schema validates in the browser *and* in the route; no copy in the schema, only keys |
| Persistence | **File-backed store** | `data/*.json` for content, NDJSON for messages and audit; atomic writes, per-key locks, zero dependencies |
| Passwords | **`node:crypto` scrypt** | No native module, no external service; timing-safe verification |
| Fonts | **Vazirmatn + Inter, self-hosted** | Persian and Latin metrics, preloaded, no third-party request, no layout shift |
| Deployment | **Docker → Cloud Run / Render** | `output: 'standalone'`, non-root user, `$PORT`, `data/` mounted as a volume |

Deliberately not used: a database server (the store is files — see the roadmap),
Framer Motion, a UI kit, and a mail SDK (Resend is one `fetch`).

---

## Architecture

```
data/
├─ profile.json          content: name, bio, skills, projects, experience, socials
├─ site.json             content: settings, navigation, services, posts, testimonials
└─ runtime/              gitignored: messages, message backups, users, sessions, audit, content-meta
src/
├─ app/
│  ├─ layout.tsx         root shell: fonts, metadata, JSON-LD, theme bootstrap
│  ├─ page.tsx           fa home          en/page.tsx       en home
│  ├─ journal/…          fa journal       en/journal/…      en journal
│  ├─ search/…           fa search        en/search/…       en search
│  ├─ login/…            sign in          en/login/…        sign in (EN)
│  ├─ admin/page.tsx     the panel (capability-checked)
│  ├─ api/contact        public contact endpoint
│  ├─ api/health         liveness + store counts
│  └─ sitemap, robots, manifest, opengraph-image
├─ components/
│  ├─ layout/            header (scroll, active section, mobile sheet), footer
│  ├─ sections/          hero, about, skills, experience, projects, contact…
│  ├─ ui/                glass material, button, section, heading, icon, reveal…
│  └─ views/             one server view per page, shared by both locales
├─ lib/
│  ├─ content.ts         read + localise the content, derive the view models
│  ├─ i18n.ts            FA/EN dictionaries, locale paths, direction
│  ├─ search.ts          Persian-aware index, filters, pagination
│  ├─ seo.ts             JSON-LD built from content
│  ├─ actions/           server actions (auth, admin mutations)
│  └─ server/            store, auth, rate limit, audit
└─ types/                the content model, roles and capabilities
```

Rules the code follows: server by default; one direction of dependency
(`types → lib → components → app`); content never hard-coded in a component;
every admin mutation re-checks its capability on the server.

### Content model

`profile.json` and `site.json` keep the v1.2 shape: the Persian content is
canonical and every locale lives in an `i18n` overlay beside it. A locale merge
is a shallow overlay, so a missing translation falls back to Persian instead of
rendering an empty page. Skills are a flat list and project highlights/links may
be empty — the interface renders what exists rather than inventing numbers.

### Concurrency and safety

`withLock` serialises read-modify-write per key inside the process. Content saves
carry the revision the editor read, so two tabs cannot overwrite each other.
Writes go to a temporary file and are renamed into place: a reader never sees a
half-written file.

---

## Running it

```bash
npm install
npm run dev          # http://localhost:3000
npm run typecheck    # strict TypeScript, no emit
npm run build
npm start
```

Docker (what the preview and production run):

```bash
docker build -t portfolio .
docker run -p 8080:3000 -e PORT=3000 \
  -e ADMIN_EMAIL=you@example.com -e ADMIN_PASSWORD='a-long-password' \
  -v "$PWD/data:/app/data" portfolio
```

### Environment

| Key | Purpose |
| --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Canonical origin for metadata, sitemap, robots, JSON-LD |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | The first administrator, created on the first sign-in attempt |
| `DATA_DIR` | Where the store lives (default `./data`) |
| `RESEND_API_KEY`, `CONTACT_TO_EMAIL`, `CONTACT_FROM_EMAIL` | Optional mail delivery |

**Change the default credentials before the site is public.** Without
`ADMIN_EMAIL`/`ADMIN_PASSWORD` the panel boots with `admin@portfolio.local` /
`portfolio-admin`.

**The store is a volume, not a database.** Mount `data/` or a restart takes the
inbox, sessions and audit trail with it. The Content and runtime files are
written with atomic renames, but one server process is the supported topology —
in-memory rate limits and locks are not a multi-replica solution.

---

## Design system

The material is four layers — tint and vertical sheen, backdrop frost
(`blur(26px) saturate(190%)`), a lit rim, and a masked bevel that re-filters the
backdrop at the edge. Two glass types (`regular`, `clear`), squircle corners,
concentric radii, a spring press, and a pointer-driven specular highlight from a
single document listener. `prefers-reduced-transparency` makes it opaque,
`prefers-contrast: more` sharpens the rim, and `prefers-reduced-motion` removes
the spring. It follows iOS 26 and [`0kzh/glisse`](https://github.com/0kzh/glisse)
without taking on a component library.

---

## Carried over, and not yet carried over

Carried over from v1.2: the content files and their overlay model, the contact
inbox and its states, session-based authentication and roles, capability checks,
rate limiting, multilingual content, server-rendered pages, the audit trail,
health output, the sitemap and crawler policy, and the Docker deployment.

Not yet carried over, and the order I would do it in:

1. **Uploads** — an image store with magic-byte validation for project covers.
2. **A real database** — move `runtime/` to Postgres behind the same repository
   interface when the site needs more than one process.
3. **Tests** — port the v1.2 suites to TypeScript (Vitest) and run them in CI.
4. **Analytics** — cookieless page views, and measuring the contact form rather
   than vanity metrics.

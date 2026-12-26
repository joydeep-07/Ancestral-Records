# Family Tree & Ancestry Explorer

A full-stack, responsive **Family Tree & Ancestry Explorer** built with JavaScript (no TypeScript), featuring passwordless **Email + 6-digit OTP** and **Google OAuth 2.0** sign in, real-time **Socket.IO** collaboration, dynamic graph-based relationship calculation, an interactive zoomable mind map tree with drag-and-drop sibling reordering, and Compass-friendly MongoDB collections.

It starts with **completely empty collections** no hardcoded sample people, mock families, or seed scripts.

---

## Features

### Interactive Family Tree Canvas
- **Horizontal left-to-right mind-map layout** with smooth cubic Bézier curves connecting generations and inline couple units where each person remains individually clickable.
- **Full Tree view & smart root selection:**
  - Automatically identifies the **oldest available ancestor from the paternal lineage** when clicking **Full Tree** (preferring the direct agnatic paternal chain, lowest/most-negative generation, male, then earliest birth year; falling back to maternal/other ancestors only if no paternal ancestors exist).
  - Positions the active root node toward the **center-left** of the viewport so subsequent generations have maximum room to expand to the right.
  - Default load anchors on the paternal Grandfather (`findDefaultRootPersonId`); clicking any name re-roots the tree smoothly, and clicking the active root opens their profile drawer.
- **Pinch-to-zoom, pan & responsive default zoom:**
  - Default zoom is **60% on laptops & desktops** (`>= 640px`) and **40% on mobile phones** (`< 640px`), updating cleanly across the breakpoint.
  - **Two-finger touch pinch-to-zoom** (and simultaneous two-finger pan), **single-finger touch panning**, mouse click-and-drag panning, double-tap/double-click local focus zoom, and **cursor-anchored trackpad / `Ctrl+wheel` zoom**.
  - Canvas-locked zoom guards prevent accidental whole-website zoom on mobile and trackpad gestures.
  - Clean full-canvas aesthetic with **hidden scrollbars/thumbs** (scrolling and panning remain fully active) and the tree search bar **hidden on mobile phones** (`< 640px`).
- **Drag-and-drop sibling reordering (persisted to MongoDB):**
  - Revealable **`grip-vertical` handle** immediately before every node name (`opacity-0` by default, smoothly shown on hover with `grab` / `grabbing` cursors).
  - Strictly constrained to **vertical reordering (`Y` axis) within the same exact sibling group** (matching `parentIds` set); never conflicts with node clicks, canvas panning, or zooming.
  - Smooth **Framer Motion** spring reflow for displaced siblings and their descendant subtrees, elevated dragged node styling, and **real-time SVG Bézier curve tracking**.
  - Persists sequential integer `sort_order` values via `PATCH /api/people/reorder` with **optimistic UI updates**, **real-time Socket.IO sync**, and **automatic rollback + error toast** on failure.
- **Animated hover tooltip & lineage highlighting:**
  - Hovering or focusing a name highlights its full ancestor-to-descendant lineage and displays a floating tooltip with relationship label, lifespan, ancestral village, and action hint.
  - Powered by **Framer Motion** (`AnimatePresence` + spring positioning) so the single tooltip glides smoothly from one name to the next and crossfades its details instead of flashing.
- **Filtering & navigation:**
  - Live search across name, village, birthplace, gotra, and dynamically computed relationship labels, plus branch filters (`All`, paternal/maternal) in full-tree mode.
  - Root navigation pill with previous-generation shortcut (`<`), quick details button, and **Full Tree** button.
  - Smooth left-to-right **GSAP** entrance animations on load and root switches, plus **Lenis** smooth scrolling.

### Dynamic Relationship Engine & Collaboration
- **Graph-based BFS / LCA relationship engine** (`getRelationship`, `getBranch`, `computeGenerations`): calculates exact relationship labels (ancestors, descendants, siblings, cousins with removals, aunts/uncles, nieces/nephews, spouses, in-laws) dynamically from the **logged-in user's perspective** — no hardcoded relationship labels stored in the database.
- **Real-time multi-user sync** via **Socket.IO** for person creates/updates/deletes/reorders, checklists, workspace refreshes, and user role updates.
- **Generation Ledger:** searchable, sortable table view filtered by status (`All`, `Verified`, `Pending`) with quick actions to edit, invite, or focus a person as root.
- **Research Checklist:** shared family to-do list for tracking archival leads and open questions.
- **Email invitations & auto-linking:** attach `linkedEmail` to any person node and optionally send a formatted invite email via Nodemailer; signing in with that email binds the user account to the existing node automatically.

### Authentication, Privacy & Admin
- **Passwordless Email + 6-digit OTP** via Nodemailer SMTP (hashed OTPs, rate limits, 5-attempt cap, 10-minute TTL auto-cleanup).
- **Google OAuth 2.0** sign-in (server-verified via `google-auth-library`).
- **First signed-in user automatically becomes `admin`**; subsequent users default to `member`.
- **Living-member privacy:** personal email addresses of other living members are masked for non-admin/non-owner viewers.
- **Permission checks:** admins can edit/delete/reorder any node; members can edit or reorder records they own, created, or are immediately related to (with safe server-side enforcement).
- **JSON Backup & Restore:** export full tree + checklists (preserving `sort_order`) and import with automatic ObjectId remapping.
- **Theme & layout polish:** Dark / Light theme with **Redux Toolkit** persistence and circular **View Transitions API** ripple toggle, collapsible desktop side panels (mutually exclusive left nav / right detail drawer), and responsive mobile drawers.

---

## Tech Stack

- **Frontend (`client/`):** Vite 8, React 19, JavaScript (`.jsx` / `.js`), Tailwind CSS v4, Redux Toolkit, Framer Motion, GSAP, Lenis, Socket.IO Client, Lucide React & React Icons
- **Backend (`server/`):** Node.js, Express 5, JavaScript (`.js`), Mongoose 8, Socket.IO
- **Database:** MongoDB (local or Atlas, inspected via **MongoDB Compass**)
- **Auth & Mail:** Passwordless 6-digit Email OTP (**Nodemailer** SMTP), **Google OAuth 2.0** (`google-auth-library`), JWT (HTTP-only cookie / Bearer token), Helmet, CORS, Express Rate Limit

---

## Project Structure

```text
Family Tree/
├── .env.example
├── package.json
├── client/
│   ├── index.html
│   ├── vite.config.js
│   └── src/
│       ├── App.jsx
│       ├── main.jsx
│       ├── index.css
│       ├── constants/          # App & Socket.IO event constants
│       ├── context/            # AuthContext.jsx
│       ├── store/              # Redux Toolkit store & themeSlice.js
│       ├── styles/             # theme.css, components.css, animations.css
│       ├── services/           # apiClient, auth, people, checklist, data, user, socket
│       ├── hooks/              # useWorkspaceData, useRealtimeSync, useToast, useEscapeKey
│       ├── components/
│       │   ├── common/         # SearchInput, ThemeToggle, Toast, AlertBanner, Loading, etc.
│       │   ├── layout/         # Navbar, MobileHeader, SidePanel, SidebarContent, LoadingScreen
│       │   └── ui/             # Modal, FormField
│       ├── features/
│       │   ├── auth/           # OtpLoginView, GoogleSignInButton, OnboardingView
│       │   ├── tree/
│       │   │   ├── components/ # TreeCanvas, TreeEdges, TreeNodeUnit, TreeNodeTooltip,
│       │   │   │               # TreeToolbar, TreeRootPill, TreeZoomControls, TreeLegend, etc.
│       │   │   ├── hooks/      # useTreeViewport, useSiblingReorder, useTreeFiltering, useTreeAnimations
│       │   │   └── utils/      # treeLayout, layoutGraph, layoutGeometry, layoutConstants, rootSelection
│       │   ├── people/         # GenerationLedger, PersonDrawer, PersonFormModal, InviteEmailModal
│       │   ├── checklist/      # ResearchChecklist, ChecklistItemRow
│       │   └── admin/          # DataAndAdminModal, DataBackupTab, UsersRolesTab
│       └── utils/
│           ├── person.js
│           └── relationships/  # BFS / LCA engine, formatters & unit tests
└── server/
    └── src/
        ├── index.js
        ├── app.js
        ├── config/             # env.js, db.js
        ├── constants/          # Validation & field lists
        ├── controllers/        # auth, people, checklist, data, user
        ├── middleware/         # auth.js, errorHandler.js
        ├── models/             # User.js, Otp.js, Person.js, Checklist.js
        ├── routes/             # auth.js, people.js, checklists.js, data.js, users.js
        ├── services/           # auth, googleAuth, person, checklist, data, user, mail, emailTemplates
        ├── socket/             # index.js, events.js
        └── utils/              # auth.js, errors.js, privacy.js, sanitize.js
```

---

## 1. Environment Setup

Copy `.env.example` to `.env` in the project root (or `server/.env`):

```env
MONGODB_URI=mongodb://127.0.0.1:27017/family_tree
JWT_SECRET=replace_with_a_long_random_secret
PORT=5000
NODE_ENV=development
CLIENT_URL=http://localhost:5173

# Optional: Google OAuth 2.0 (server-only — never expose GOOGLE_CLIENT_SECRET in frontend)
GOOGLE_CLIENT_ID=your_google_client_id.apps.googleusercontent.com
GOOGLE_CLIENT_SECRET=your_google_client_secret

# Nodemailer SMTP
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=your_email@gmail.com
SMTP_PASS=your_app_password
EMAIL_FROM="Family Tree <your_email@gmail.com>"
```

Generate a strong `JWT_SECRET`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

---

## 2. Connect & Inspect with MongoDB Compass

### Option A — Local MongoDB
1. Install **MongoDB Community Server** and **MongoDB Compass**.
2. Start MongoDB locally (default port `27017`).
3. Open **MongoDB Compass**, click **New Connection**, and paste:
   ```text
   mongodb://127.0.0.1:27017/family_tree
   ```
4. Click **Connect**.

### Option B — MongoDB Atlas (Cloud)
1. Create a free cluster in [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Add a database user and allow your IP address under **Network Access**.
3. Copy the Node.js connection string and append `/family_tree`:
   ```text
   mongodb+srv://<user>:<password>@<cluster>.mongodb.net/family_tree?retryWrites=true&w=majority
   ```
4. Set that URI as `MONGODB_URI` in `.env` and paste it into **MongoDB Compass** to inspect collections.

### Collections Created Automatically
- **`users`**: registered accounts (`email`, `personId`, `role`, `lastLoginAt`)
- **`otps`**: active 6-digit OTP hashes (`otpHash`, `attempts`, `expiresAt` with TTL index `expireAfterSeconds: 0` so expired OTPs self-delete)
- **`people`**: family nodes (`fullName`, `gender`, `status`, `generationHint`, `sort_order`, `parentIds`, `spouseIds`, `linkedEmail`, `inviteStatus`, vital dates, birthplace, ancestral village, occupation, gotra, maiden name, notes, sources, `createdBy`)
- **`checklists`**: shared family research tasks (`title`, `completed`, `createdBy`, `updatedBy`)

---

## 3. Configure Nodemailer SMTP (Gmail App Password)

1. Sign in to your Gmail account and open **Google Account → Security**.
2. Enable **2-Step Verification**.
3. Search for **App passwords** and generate one (e.g. `Family Tree App`).
4. Paste the 16-character code (without spaces) into `SMTP_PASS` in `.env`.
5. Restart the backend server.

> **Note:** In `NODE_ENV=development`, if SMTP credentials are not configured yet, the server logs a warning instead of crashing and **never** returns the OTP in API responses.

---

## 4. Install & Run Locally

```bash
# Install dependencies (both server and client)
npm run install:all

# Terminal 1: Start Express + Socket.IO API (http://localhost:5000)
npm run dev:server

# Terminal 2: Start Vite React app (http://localhost:5173)
npm run dev:client
```

Open `http://localhost:5173`.
- The **very first email** that signs in becomes `'admin'`; subsequent users default to `'member'`.
- If a family member's `linkedEmail` already exists in `people`, signing in automatically binds their account to that node and calculates all relationships from **their** perspective.
- Otherwise, the onboarding form creates their anchor node.

---

## 5. Run Tests & Production Build

```bash
# Run relationship engine unit tests (isolated in-file fixtures)
npm test

# Build frontend for production
npm run build:client
```

---

## 6. REST API Summary

| Method & Route | Description |
| --- | --- |
| `GET /api/health` | Health check with DB connection status, environment, and uptime |
| `GET /api/auth/config` | Return public auth configuration (e.g., whether Google OAuth is enabled) |
| `POST /api/auth/google` | Verify Google ID token, sign in/create user, auto-link by email |
| `POST /api/auth/request-otp` | Validate email, enforce rate limits, hash & store OTP, send via Nodemailer |
| `POST /api/auth/verify-otp` | Verify 6-digit code, create/update user, auto-link by email, set JWT cookie |
| `POST /api/auth/onboarding` | Protected — create logged-in user's own profile node when unlinked |
| `GET /api/auth/me` | Protected — return current session user and linked profile |
| `POST /api/auth/logout` | Clear session cookie |
| `GET /api/people` | Protected — return all nodes sorted by `generationHint`, `sort_order`, `fullName` with living-member privacy rules |
| `POST /api/people` | Protected — create person node and link `parentIds` / `spouseIds` symmetrically |
| `PATCH /api/people/reorder` | Protected — batch update `{ items: [{ id, sort_order }] }` for siblings sharing exact `parentIds`, broadcast via Socket.IO |
| `PATCH /api/people/:id` | Protected — update person details, `sort_order`, vital dates, village, gotra, notes, sources, and links |
| `DELETE /api/people/:id` | Protected — admin-only, or creator for unreferenced nodes |
| `POST /api/people/:id/invite-email` | Protected — attach/unlink `linkedEmail`, set `inviteStatus`, optionally send invite email |
| `GET /api/checklists` | Protected — list shared research checklist items |
| `POST /api/checklists` | Protected — create research checklist item |
| `PATCH /api/checklists/:id` | Protected — update checklist title or completion status |
| `DELETE /api/checklists/:id` | Protected — delete research checklist item |
| `GET /api/export/json` | Protected — export full tree (including `sort_order`) and checklists as JSON backup |
| `POST /api/import/json` | Protected — import JSON backup with automatic ObjectId remapping |
| `GET /api/users` | Admin-only — list registered users |
| `PATCH /api/users/:id/role` | Admin-only — assign `'admin'` or `'member'` role |

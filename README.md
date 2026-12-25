# Family Tree & Ancestry Explorer

A full-stack, responsive **Family Tree & Ancestry Explorer** built with JavaScript (no TypeScript), featuring passwordless **Email + 6-digit OTP** authentication, dynamic graph-based relationship calculation, and Compass-friendly MongoDB collections.

It starts with **completely empty collections** — no hardcoded sample people, mock families, or seed scripts.

---

## Tech Stack

- **Frontend (`client/`):** Vite, React, JavaScript (`.jsx` / `.js`), Tailwind CSS, Lucide Icons
- **Backend (`server/`):** Node.js, Express, JavaScript (`.js`), Mongoose
- **Database:** MongoDB (local or Atlas, inspected via **MongoDB Compass**)
- **Auth & Mail:** Passwordless 6-digit Email OTP via **Nodemailer** (SMTP) + JWT stored in an HTTP-only cookie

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
│       ├── index.css
│       ├── context/AuthContext.jsx
│       ├── lib/
│       │   ├── api.js
│       │   ├── relationships.js       # Pure BFS / LCA relationship engine
│       │   ├── relationships.test.js  # Isolated unit tests for getRelationship()
│       │   └── treeLayout.js
│       └── components/
│           ├── OtpLoginView.jsx
│           ├── OnboardingView.jsx
│           ├── Navbar.jsx
│           ├── TreeCanvas.jsx
│           ├── GenerationLedger.jsx
│           ├── ResearchChecklist.jsx
│           ├── PersonDrawer.jsx
│           ├── PersonFormModal.jsx
│           ├── InviteEmailModal.jsx
│           ├── DataAndAdminModal.jsx
│           └── EmptyState.jsx
└── server/
    └── src/
        ├── index.js
        ├── app.js
        ├── config/ (env.js, db.js)
        ├── models/ (User.js, Otp.js, Person.js, Checklist.js)
        ├── lib/    (auth.js, mailer.js, privacy.js)
        ├── middleware/ (auth.js, errorHandler.js)
        └── routes/ (auth.js, people.js, checklists.js, data.js, users.js)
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
2. Start the MongoDB service locally (default port `27017`).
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
4. Set that URI as `MONGODB_URI` in `.env` **and** paste it into **MongoDB Compass** to browse your data.

### Collections Created Automatically
Once the backend starts and you sign in, Mongoose creates clean, indexed collections:
- **`users`**: registered accounts (`email`, `personId`, `role`, `lastLoginAt`)
- **`otps`**: active 6-digit OTP hashes (`otpHash`, `attempts`, `expiresAt` with TTL index `expireAfterSeconds: 0` so expired OTPs self-delete after 10 minutes)
- **`people`**: family nodes (`fullName`, `gender`, `status`, `generationHint`, `parentIds`, `spouseIds`, `linkedEmail`, `inviteStatus`, vital dates, village, gotra, notes, sources)
- **`checklists`**: shared family research tasks (`title`, `category`, `completed`, `createdBy`, `updatedBy`)

---

## 3. Configure Nodemailer SMTP (Gmail App Password)

To send real 6-digit OTP verification emails and family invitation emails:

1. Sign in to the Gmail account you want to send from.
2. Open **Google Account → Security**.
3. Enable **2-Step Verification** (required for App Passwords).
4. Search for **App passwords** in your Google Account settings.
5. Create a new App Password named e.g. `Family Tree App`.
6. Google gives you a 16-character code. Paste it into `.env` (without spaces):
   ```env
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=587
   SMTP_SECURE=false
   SMTP_USER=your_email@gmail.com
   SMTP_PASS=your16charapppassword
   EMAIL_FROM="Family Tree <your_email@gmail.com>"
   ```
7. Restart the backend server.

> **Note:** In `NODE_ENV=development`, if SMTP credentials are not configured yet, the server logs a warning instead of crashing and **never** returns the OTP in API responses.

---

## 4. Install & Run Locally

```bash
# Install dependencies (both server and client)
npm run install:all

# Terminal 1: Start Express API (http://localhost:5000)
npm run dev:server

# Terminal 2: Start Vite React app (http://localhost:5173)
npm run dev:client
```

Open `http://localhost:5173`.
- The **very first email** that signs in via OTP automatically becomes `'admin'`.
- Subsequent emails default to `'member'`.
- If a family member's `linkedEmail` already exists in the `people` collection, logging in with that email automatically binds their account to that node and recalculates every relationship from **their** perspective.
- Otherwise, the **Create Your Profile** onboarding form creates their anchor node.

---

## 5. Run Unit Tests & Production Build

```bash
# Run getRelationship() unit tests (isolated in-file fixtures only)
npm test

# Build frontend for production
npm run build:client
```

---

## 6. REST API Summary

| Method & Route | Description |
| --- | --- |
| `POST /api/auth/request-otp` | Validate email, enforce rate limits (45s cooldown, 5/hr), hash & store OTP, email via Nodemailer |
| `POST /api/auth/verify-otp` | Verify 6-digit code (max 5 attempts), create/update user, auto-link by email, set HTTP-only JWT cookie |
| `POST /api/auth/onboarding` | Create logged-in user's own profile node when unlinked |
| `GET /api/auth/me` | Return current session user and linked profile |
| `POST /api/auth/logout` | Clear session cookie |
| `GET /api/people` | Protected — return all nodes with living-member privacy rules |
| `POST /api/people` | Create person node and link `parentIds` / `spouseIds` symmetrically |
| `PATCH /api/people/:id` | Update details, vital dates, village, gotra, notes, sources, and links |
| `DELETE /api/people/:id` | Admin-only, or creator for unreferenced nodes |
| `POST /api/people/:id/invite-email` | Attach `linkedEmail`, set `inviteStatus`, optionally send Nodemailer invite |
| `GET /api/checklists` | List shared research checklist items |
| `POST /api/checklists` | Create research checklist item |
| `PATCH /api/checklists/:id` | Update title, category, or completion status |
| `DELETE /api/checklists/:id` | Delete research checklist item |
| `GET /api/export/json` | Export full tree and checklists as JSON backup |
| `POST /api/import/json` | Import JSON backup with automatic ObjectId remapping |
| `GET /api/users` | Admin-only — list registered users |
| `PATCH /api/users/:id/role` | Admin-only — assign `'admin'` or `'member'` role |

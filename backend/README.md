# ThumbCraft Optional Backend (`backend/`)

The ThumbCraft frontend remains 100% static and deploys to **GitHub Pages** without needing a server.
When you want real **user accounts**, **server-verified administrator permissions**, **real usage analytics**, **contact form inbox**, and an optional **server-side Gemini AI proxy**, deploy this lightweight Node.js service to any Node host (Render, Railway, Fly.io, DigitalOcean App Platform, or a VPS).

## Local Development

```bash
cd backend
npm install
npm start
```

By default it listens on `http://localhost:4000` and persists data to `./data/thumbcraft-db.json` with atomic writes.

## Required & Optional Environment Variables

Copy `backend/.env.example` to `backend/.env` (or configure these in your hosting provider's dashboard — never commit real secrets):

| Variable | Required | Description |
| --- | --- | --- |
| `PORT` | No | HTTP port (default `4000`). |
| `CORS_ORIGIN` | **Yes (prod)** | Comma-separated allowed frontend origins, e.g. `https://YOUR_USERNAME.github.io,http://localhost:3000`. No trailing slash. |
| `DATA_FILE` | No | Path to JSON persistence file (default `./data/thumbcraft-db.json`). Mount a persistent disk in production. |
| `SESSION_SECRET` | **Yes (prod)** | Random 32+ byte secret used to sign Bearer session tokens (`openssl rand -hex 32`). |
| `ADMIN_EMAIL` | Optional | Email of an environment-seeded administrator account. |
| `ADMIN_PASSWORD_HASH` | Optional | `scrypt$<saltHex>$<hashHex>` password hash for the seeded admin account. When unset, first-run setup is available once via `#/admin` until an admin is created. |
| `GEMINI_API_KEY` | Optional | Server-side API key used only by `POST /api/concepts`. Never exposed to the browser. |

### Generating `ADMIN_PASSWORD_HASH`

Run this locally with Node.js (replace `YOUR_STRONG_PASSWORD` before running):

```bash
node -e "const c=require('node:crypto'),s=c.randomBytes(16).toString('hex');console.log('scrypt$'+s+'$'+c.scryptSync('YOUR_STRONG_PASSWORD',s,64).toString('hex'))"
```

## Security Model

- Passwords are stored as salted `scrypt` hashes and compared using constant-time equality.
- Session tokens are HMAC-SHA256 signed with 12-hour expiration and server-side revocation on logout.
- The frontend holds session tokens in **React memory only** — never in `localStorage` or `sessionStorage`.
- Every `/api/admin/*` route verifies the token signature, revocation list, and re-reads the current user's `role === 'admin'` and `status === 'active'` from disk.
- Public registration always creates a `user` account; client-supplied `role` values are ignored.
- Self-demotion, self-suspension, self-deletion, and removing the last active administrator are blocked server-side.

## Connecting from GitHub Pages

1. Deploy `backend/` over **HTTPS** with `CORS_ORIGIN` set to your GitHub Pages origin (for example `https://yourname.github.io`).
2. Open your live ThumbCraft site and navigate to `#/admin`.
3. Paste your backend HTTPS URL into the **Backend Connection** box and click **Connect**.
4. Either complete one-time **Initial Admin Setup** (if `ADMIN_PASSWORD_HASH` is not set) or sign in with your configured administrator account.

# Kamukunji Hardware - Stock Control System

Same UI, same business logic as before — the backend has been rebuilt on
**Flask + SQLite** instead of Express + MongoDB, and the branding has been
swapped from "Gikomba Hardware" to "Kamukunji Hardware" (same idea, different
Nairobi hood).

The React frontend is untouched apart from those brand-name strings — it
still talks to the same `/api/...` routes and expects the same JSON shapes,
so no frontend logic changed.

## What changed vs. the original

| Original | Now |
|---|---|
| Node.js + Express | Python + Flask |
| MongoDB + Mongoose | SQLite + SQLAlchemy |
| Joi validation | Plain Python validators (`app/validators.py`) |
| Winston logger | Python `logging` (writes `error.log` / `combined.log`) |
| `node-cron` reservation expiry job | `APScheduler` background job (same 5-min interval) |
| Passport JWT strategy | `PyJWT` + a small `authenticate`/`authorize` decorator pair |
| `bcryptjs` | `bcrypt` (same hashing) |

Every route, response field name (`_id`, `orderNumber`, `quantityAvailable`,
etc.), status code, and piece of business logic (optimistic-locking
reservation flow, stock deduction on order creation, low-stock calculation,
dashboard aggregations, reports) was ported 1:1 so the frontend didn't need
any logic changes.

## Backend setup

```bash
cd backend
python3 -m venv venv
source venv/bin/activate        # Windows: venv\Scripts\activate
pip install -r requirements.txt

cp .env.example .env            # edit JWT_SECRET at minimum
python seed.py                  # creates the SQLite DB + admin user + sample data
python run.py                   # dev server on http://localhost:5000
```

Default login after seeding:
- **Email:** `admin@kamukunjihardware.com`
- **Password:** `Admin@123456`

For production, run with gunicorn instead of the dev server:
```bash
gunicorn wsgi:app -b 0.0.0.0:5000 --workers 2
```

Google Sign-In only works if you fill in `GOOGLE_CLIENT_ID` in `.env` — leave
it blank and use email/password login otherwise.

## Frontend setup

```bash
cd frontend
npm install --legacy-peer-deps   # the pinned vite version needs this flag (pre-existing in the original project)
npm run dev                      # http://localhost:5173
```

`frontend/.env` already points `VITE_API_URL` at `http://localhost:5000` for
local dev — change it to your deployed backend URL when you host it.

## Deploying

- **Backend:** works the same way on Render/Hetzner as your other Flask
  apps — just make sure the `instance/` folder (where the SQLite file
  lives) is on a persistent disk, since Render's filesystem is ephemeral
  between deploys otherwise.
- **Frontend:** unchanged, deploy the Vite build (`npm run build` → `dist/`)
  wherever you already host your React apps.

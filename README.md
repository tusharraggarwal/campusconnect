# CampusConnect.ai

An AI-powered campus networking platform that helps students discover project partners, teammates and collaborators based on shared interests and complementary skills.

**Live demo:** https://campusconnect-three-rho.vercel.app
**API docs:** https://campusconnect-zaxg.onrender.com/docs

> The backend runs on a free tier and sleeps when idle. The first request can take 30-60 seconds to wake it up.

---

## Features

- **Student profiles:** create and edit a profile with course, year, bio, skills, interests, goals and what you're looking for
- **Discover and search:** browse the campus community and filter by skills and interests
- **Privacy and account deletion:** a privacy notice, and students can permanently delete their account and data from Settings
- **Connection requests:** send, accept, decline or cancel; email addresses are shared only after a request is accepted. The recipient gets an email about each new request (at most one a day from the same person)
- **Report and block:** blocked students are hidden from each other; reports are saved and can be emailed to a moderator
- **Recommendations ("For you"):** TF-IDF and cosine-similarity matching against your own profile
- **Team builder:** find teammates who bring a missing skill or a fresh perspective
- **Campus AI chatbot:** assistant powered by Groq
- **University-only accounts:** registration limited to `@iilm.edu`; profiles are visible only after login
- **Secure authentication:** JWT login, hashed passwords, rate limits
- **Password reset:** emailed one-time code; resetting signs out earlier logins
- **Email verification:** one-time code with expiry and attempt limits

## Requirements
- Python 3.11+
- Node.js 18+
- PostgreSQL 14+ (recommended for this setup)

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React, Vite |
| Backend | FastAPI, SQLAlchemy, Pydantic |
| Database | PostgreSQL (Neon) |
| ML / AI | Interest-based recommender, Groq API |
| Auth | JWT, hashed passwords, email OTP |
| Hosting | Vercel (frontend), Render (backend), Neon (database) |

## Architecture

```
React (Vercel)  ──HTTPS──>  FastAPI (Render)  ──SSL──>  PostgreSQL (Neon)
                                  │
                                  └──> Groq API (chatbot)
```

## Project structure

```
CampusConnect.ai/
├── backend/
│   ├── app/
│   │   ├── main.py            # FastAPI app, CORS, routes
│   │   ├── auth.py            # JWT and password helpers
│   │   ├── auth_routes.py     # signup, login, email verification
│   │   ├── auth_schemas.py
│   │   ├── database.py        # SQLAlchemy engine and session
│   │   ├── models.py          # users, students, email_verifications
│   │   ├── schemas.py
│   │   ├── recommender.py     # interest-based matching
│   │   └── seed.py            # sample data
│   └── requirements.txt
├── frontend/                  # React + Vite app
└── README.md
```

## Run locally

### 1. Clone

```bash
git clone https://github.com/tusharraggarwal/campusconnect.git
cd campusconnect
```

### 2. Backend

```bash
cd backend
python -m venv venv
venv\Scripts\activate          # Windows
# source venv/bin/activate     # macOS / Linux
pip install -r requirements.txt
```

Create your settings file and set `JWT_SECRET_KEY` (the server will not start without it):

```bash
cp .env.example .env          # Windows: copy .env.example .env
python -c "import secrets; print(secrets.token_urlsafe(48))"
```

[`backend/.env.example`](backend/.env.example) lists every setting. Registration needs Brevo or SMTP email settings. Without `DATABASE_URL`, a local SQLite file is used. Set `SEED_DEMO_DATA=true` if you want fictional students to develop against.

Start the server:

```bash
uvicorn app.main:app --reload
```

Database migrations run automatically at startup. API docs: http://127.0.0.1:8000/docs

### 3. Frontend

```bash
cd frontend
npm install
```

```bash
npm run dev
```

The dev server forwards `/api` to `http://127.0.0.1:8000`, so no frontend `.env` is needed.

## Tests

```bash
cd backend
pip install -r requirements-dev.txt
pytest                         # set TEST_DATABASE_URL to use a throwaway PostgreSQL database

cd ../frontend
npm test
npm run build
```

The tests **drop every table** in `TEST_DATABASE_URL`, so never point it at real data.

## Database changes

After editing `backend/app/models.py`, create a migration from `backend/`, then review it:

```bash
alembic revision --autogenerate -m "describe the change"
```

## Deployment

| Service | Setting |
|---|---|
| Render (backend) | Root directory `backend`, build `pip install -r requirements.txt`, start `uvicorn app.main:app --host 0.0.0.0 --port $PORT` |
| Render env vars | `JWT_SECRET_KEY`, `DATABASE_URL`, `GROQ_API_KEY`, `BREVO_API_KEY`, `BREVO_FROM_EMAIL` |
| Vercel (frontend) | Root directory `frontend`, env var `VITE_API_URL` set to the Render URL (no trailing slash) |
| CORS | Set `CORS_ORIGINS` on Render to a comma-separated list of frontend URLs |

## Handling reports

Set `ADMIN_EMAILS` on Render to your own account's email (separate several with commas). After logging in, **Settings, then Admin** shows reports, lets you suspend or restore accounts and shows usage numbers. Nobody is an admin unless listed.

Set `REPORT_EMAIL` on Render to receive each report by email. All reports are also kept in the database until dismissed:

```sql
SELECT r.id, r.created_at, r.reason, r.details, reported.email AS reported, reporter.email AS reported_by
FROM reports r
JOIN users reported ON reported.id = r.reported_id
JOIN users reporter ON reporter.id = r.reporter_id
ORDER BY r.created_at DESC;
```

To suspend an account (it is signed out, cannot log in, and its profile is hidden):

```sql
UPDATE users SET is_suspended = true WHERE email = 'someone@iilm.edu';
```

Set it back to `false` to restore the account.

## Security notes

- Secrets live in environment variables and are never committed (`.env` is in `.gitignore`)
- Passwords are stored as hashes
- OTP codes are stored hashed, expire, and limit attempts
- Login, verification emails and the AI assistant are rate limited. The counters are held in memory, so they reset on restart and are not shared between instances

## Roadmap

- Shared rate-limit storage for multiple instances
- Team formation and in-app messaging between students

## Author

**Tushar**, B.Tech CSE (AI/ML), IILM University, Greater Noida
GitHub: [tusharraggarwal](https://github.com/tusharraggarwal)
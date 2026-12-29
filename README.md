# BriefReady

> **No Guess. No Confusion. No Scope Creep.**

BriefReady is a full-stack web application that converts raw, vague client project requests into evidence-backed requirements, ambiguity alerts, a 10-point missing-details audit, an editable structured project brief, an interactive deliverables checklist, prioritized client questions, and a branded PDF export — operating strictly in **No-Guess Mode**.

---

## Features

- **Landing Page (`/`)**: Modern white/navy/purple SaaS homepage with logo, hero tagline, interactive before-and-after sample preview, How It Works workflow, capability cards, and working navigation.
- **Dashboard (`/dashboard`)**: Live statistics computed directly from SQLite (`Total Requests`, `Confirmed`, `Unclear`, `Missing Details`, `Ambiguity Radar Flags`, `Checklist Completion %`, and recent analysis history).
- **Project Request Analyzer (`/analyze`)**: Large input textarea with example request loader, clear button, live character counter, validation (`10`–`15,000` characters), multi-stage loading state, honest API configuration status banner, and detailed error handling.
- **Strict No-Guess AI Engine (Backend)**:
  - Connects to a real LLM API (`Google Gemini`, `OpenAI`, `Anthropic Claude`, `Groq`, or `OpenRouter` / custom OpenAI-compatible endpoints) using backend environment variables.
  - Enforces verbatim original evidence quotes for **Confirmed** and **Unclear** requirements.
  - Deterministic post-processing drops or downgrades any unverified AI claim that does not appear in the original request.
  - Never returns fake/mock results — if no API key is set, the API returns HTTP `503` with clear setup instructions.
- **Ambiguity Radar**: Hybrid deterministic + AI scanner catching vague terms including `modern`, `simple`, `professional`, `user-friendly`, `ASAP`, `fast`, and `attractive` (plus common secondary terms), showing the original sentence, why it is unclear, and a suggested clarification.
- **Missing Details Detector**: Audits all 10 required decisions (`Pages`, `Features`, `Target audience`, `Budget`, `Deadline`, `Content responsibility`, `Design preferences`, `Technical requirements`, `Deliverables`, `Definition of done`).
- **Smart Project Brief Generator**: Editable 10-section brief where every unknown field defaults to `"To be confirmed"`. Edit and save directly to SQLite.
- **Interactive Checklist**: Check/uncheck deliverables, add custom tasks, inline-edit task names, delete tasks, and track live completion percentage — auto-saved to SQLite.
- **Smart Client Questions**: Prioritized into `High Priority`, `Medium Priority`, and `Low Priority` with filter pills, individual copy buttons, and `Copy All Questions`.
- **Export & History (`/history`, `/analyses/:id`)**: Copy full brief, individual sections, checklist, or questions; download a branded ReportLab PDF; search, reopen, continue editing, or delete saved briefs.

---

## Architecture

```
BriefReady/
├── backend/
│   ├── app/
│   │   ├── main.py          # FastAPI routes, CORS, error responses
│   │   ├── config.py        # Env config & dynamic LLM provider detection
│   │   ├── schemas.py       # Pydantic v2 models & validation rules
│   │   ├── ambiguity.py     # Deterministic Ambiguity Radar & 10-point detector
│   │   ├── llm_service.py   # Real LLM client + No-Guess verifier
│   │   ├── database.py      # SQLite persistence & dashboard stats
│   │   └── pdf_service.py   # ReportLab executive PDF generator
│   ├── tests/
│   │   └── test_api.py      # Automated backend test suite
│   ├── requirements.txt
│   ├── pyproject.toml
│   └── .env.example
└── frontend/
    ├── src/
    │   ├── api/client.ts    # Typed API wrapper
    │   ├── components/      # Logo, Navbar, Footer, Toast, Badges, ConfirmModal
    │   ├── pages/           # Landing, Dashboard, Analyzer, History, AnalysisDetail
    │   └── utils/           # Examples, clipboard & export formatters
    ├── index.html
    ├── package.json
    └── vite.config.ts
```

---

## Local Setup & Installation

### Prerequisites
- **Python 3.10+** (tested on Python 3.14)
- **Node.js 18+** & **npm**
- At least one LLM API key (`GEMINI_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GROQ_API_KEY`, or `OPENROUTER_API_KEY`)

### 1. Backend Setup (FastAPI)

```powershell
cd e:\BriefReady\backend
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
Copy-Item .env.example .env
```

Edit `backend/.env` and add **at least one** real API key (for example, Google Gemini):

```env
LLM_PROVIDER=auto
GEMINI_API_KEY=your_actual_gemini_api_key_here
```

> **Security:** Keep API keys strictly inside `backend/.env`. Never add secret keys to frontend code or commit `.env` to Git.

Start the backend server:

```powershell
.\.venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 8000
```

- API Health Check: `http://localhost:8000/api/health`
- Interactive OpenAPI Docs: `http://localhost:8000/docs`

### 2. Frontend Setup (React + Vite + Tailwind CSS)

In a second terminal:

```powershell
cd e:\BriefReady\frontend
npm install
npm run dev
```

Open `http://localhost:5173` in your browser. Vite proxies `/api/*` requests directly to `http://127.0.0.1:8000`.

---

## Running Tests

### Backend Tests
```powershell
cd e:\BriefReady\backend
.\.venv\Scripts\python.exe -m pytest -v
```

### Frontend Type Check & Production Build
```powershell
cd e:\BriefReady\frontend
npm run build
```

---

## API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/health` | Service health check |
| `GET` | `/api/config/status` | Non-secret status of backend LLM configuration |
| `GET` | `/api/dashboard/stats` | Live aggregated metrics & recent analyses from SQLite |
| `POST` | `/api/analyze` | Analyze client request via real LLM (`503` if unconfigured) |
| `GET` | `/api/analyses` | List/search saved analyses (`?search=&limit=`) |
| `GET` | `/api/analyses/{id}` | Fetch full analysis record |
| `PUT` | `/api/analyses/{id}` | Update title, brief sections, checklist, or questions |
| `DELETE` | `/api/analyses/{id}` | Permanently delete saved analysis |
| `GET` | `/api/analyses/{id}/pdf` | Download branded PDF report (`application/pdf`) |

---

## Deployment Guide

### Backend (Render / Railway / Fly.io)
1. Deploy the `backend/` folder as a Python web service.
2. Build command: `pip install -r requirements.txt`
3. Start command: `uvicorn app.main:app --host 0.0.0.0 --port $PORT`
4. Set environment variables:
   - `GEMINI_API_KEY` (or `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`)
   - `LLM_PROVIDER=auto`
   - `ALLOWED_ORIGINS=https://your-frontend-domain.com`
   - `DATABASE_PATH=/data/briefready.db` (attach a persistent volume so SQLite history survives redeploys)

### Frontend (Vercel / Netlify)
1. Deploy the `frontend/` folder.
2. Build command: `npm run build`
3. Output directory: `dist`
4. Set environment variable:
   - `VITE_API_BASE_URL=https://your-backend-domain.com`
5. Ensure SPA fallback routing is enabled (all unknown paths serve `index.html`).

---

## Tech Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS v4, React Router v6, Lucide Icons
- **Backend:** Python, FastAPI, Uvicorn, Pydantic v2, httpx
- **Database:** SQLite (`WAL` mode)
- **PDF Generation:** ReportLab
- **Clipboard:** Browser Clipboard API (with legacy fallback)

# BriefReady — *Fill, Don't Ask*

**Built for CodeAstra 2026 by Team Kryptonix**

BriefReady is an AI-powered project brief intelligence system for freelancers (web developers, designers, marketers, writers). It transforms vague, messy client messages into a clear, structured, editable 13-section project brief—filling safe low-impact gaps as clearly labelled assumptions, flagging conflicts and risky scope decisions, and avoiding endless follow-up questionnaires.

---

## Architecture

```
briefready/
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI app, CORS, lifespan DB init, /api/health
│   │   ├── config.py            # python-dotenv Settings (GROQ_API_KEY, GROQ_MODEL, MOCK_AI, etc.)
│   │   ├── schemas.py           # Single source of truth: Pydantic v2 models + Groq JSON Schema
│   │   ├── db.py                # SQLite persistence (analyses & 13-section briefs)
│   │   ├── assets/fonts/        # Bundled DejaVuSans TTF fonts for Unicode & ₹ PDF rendering
│   │   ├── services/
│   │   │   ├── sanitize.py      # Control char stripping, 8,000-char cap, prompt-injection signals
│   │   │   ├── rules.py         # Deterministic pre-checks (ASAP, brand refs, off-call, scope conflict)
│   │   │   ├── prompts.py       # Untrusted-data prompt + strict 4-label instructions
│   │   │   ├── ai_client.py     # Groq SDK: json_schema -> json_object fallback, retry, 429 backoff, mock mode
│   │   │   ├── verify.py        # Verbatim quote verification + protected-field downgrade
│   │   │   ├── scoring.py       # Deterministic readiness score (0–100, capped at 70 if critical UNKNOWN)
│   │   │   ├── brief_builder.py # Assembles the 13-section brief + Markdown renderer
│   │   │   └── pdf_export.py    # Server-side ReportLab PDF export with DejaVuSans
│   │   └── routers/
│   │       ├── analyze.py       # POST /api/analyze, GET /api/analysis/{id}, PATCH findings/contradictions
│   │       ├── brief.py         # POST /api/analysis/{id}/brief, GET/PUT /api/brief/{id}
│   │       ├── export.py        # GET /api/brief/{id}/pdf
│   │       └── history.py       # GET /api/history
│   ├── tests/
│   │   ├── fixtures/            # 8 realistic vague client requests + expected rule outcomes
│   │   └── test_*.py            # pytest unit & integration tests
│   └── requirements.txt
├── frontend/                    # React + Vite + Tailwind CSS + Framer Motion + Lucide
├── .env.example
└── README.md
```

### Core Provenance Labels
Every finding and brief line item carries exactly one label:
- **`STATED`** (Green): Directly stated by the client with a server-verified verbatim `source_quote`.
- **`ASSUMED`** (Blue): Safe, low-impact baseline inferred by AI (never used for budget, deadline, approval, or responsibility).
- **`SUGGESTED_CONFIRM`** (Amber): Affects cost, scope, or responsibility. Unaccepted (`pending`) by default; requires human approval.
- **`UNKNOWN`** (Grey / Red outline when blocking): Cannot be safely determined from the request.

---

## Setup & Running Locally

### 1. Get a Groq API Key (Optional for Mock Mode)
1. Sign in at **[https://console.groq.com/keys](https://console.groq.com/keys)** and create an API key (`gsk_...`).
2. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
3. Add your key to `.env` (`GROQ_API_KEY=gsk_...`) or set `MOCK_AI=true` to run offline with canned responses.
   - Default model: `openai/gpt-oss-120b` (see [Groq Structured Outputs](https://console.groq.com/docs/structured-outputs)). Change `GROQ_MODEL` in `.env` at any time; unsupported models automatically fall back from `json_schema` to `json_object`.

### 2. Backend (Python 3.11+)
```bash
cd backend
python -m venv .venv
# Windows PowerShell: .\.venv\Scripts\Activate.ps1
# macOS/Linux: source .venv/bin/activate
pip install -r requirements.txt
uvicorn app.main:app --reload --port 8000
```

### 3. Frontend (Node.js 18+)
```bash
cd frontend
npm install
npm run dev
```
Open **[http://localhost:5173](http://localhost:5173)** (Vite proxies `/api` to `http://127.0.0.1:8000`).

### 4. Run Tests
```bash
cd backend
pytest -v
```

---

## API Endpoints
| Method | Path | Description |
|---|---|---|
| `GET` | `/api/health` | Health check (`status`, `mock_ai`, `model`, `database`) |
| `POST` | `/api/analyze` | Sanitize, rule-check, call Groq/mock, verify quotes, score, persist |
| `GET` | `/api/analysis/{id}` | Retrieve saved analysis |
| `PATCH` | `/api/analysis/{id}/findings/{fid}` | Accept / reject / edit a finding & recompute score |
| `PATCH` | `/api/analysis/{id}/contradictions/{cid}` | Dismiss / restore a contradiction & recompute score |
| `POST` | `/api/analysis/{id}/brief` | Build 13-section brief from accepted & edited data |
| `GET` | `/api/brief/{id}` | Retrieve saved brief |
| `PUT` | `/api/brief/{id}` | Save inline edits to brief sections |
| `GET` | `/api/brief/{id}/pdf` | Download ReportLab PDF (Unicode & `₹` supported) |
| `GET` | `/api/history` | List past analyses with score and summary |

---

## 3-Minute Live Demo Script

1. **0:00 – 0:30 | The Freelancer Problem & Input Page**
   - Open BriefReady (`http://localhost:5173`). Point out the tagline **"Fill, Don't Ask"**: freelancers shouldn't lose momentum by emailing clients a 20-question intake form.
   - Click the **"Web Dev · Apple-like Website"** chip to load:
     > *"Need a modern website, like Apple but fun. Simple one page, with a blog and shop. Need it ASAP. As discussed on call."*
   - Click **Analyze Brief** (show the animated pipeline steps: *Reading → Checking rules → Analysing → Verifying → Done*).

2. **0:30 – 1:30 | Split Workspace, Evidence & Readiness**
   - Point to the **Readiness Score Ring** (capped below 70 because critical categories like Budget, Audience, and Approver are `UNKNOWN`).
   - Click a green **`STATED`** finding (e.g., `"Simple one page"` or `"with a blog and shop"`): show how it highlights the exact verbatim quote in the sticky monospace panel on the left.
   - Switch to **Rewrites** to show faithful translations of `"modern website, like Apple but fun"` without inventing scope.
   - Switch to **Contradictions** to highlight the `"Simple one page"` vs `"with a blog and shop"` conflict.

3. **1:30 – 2:30 | Human-in-the-Loop Ledger & Live Score Update**
   - Switch to the **Ledger** tab. Show that low-impact **`ASSUMED`** items (responsive layout, asset handoff) are pre-filled, while **`SUGGESTED · CONFIRM`** items (multi-page architecture, 4-week milestone schedule) are flagged **"Needs your approval"** and stay unaccepted by default.
   - Accept or edit the suggested multi-page architecture and timeline; watch the **Readiness Score** update live.

4. **2:30 – 3:00 | 13-Section Brief, Inline Edit & PDF Export**
   - Click **Build 13-Section Brief**.
   - Show that Section 8 (**Budget**) stays omitted until confirmed, Section 9 holds **Assumptions**, and Section 10 holds remaining **Suggested decisions** with provenance badges preserved.
   - Click any item to edit inline (or add a budget like `₹75,000 fixed`), click **Save Edits**, **Copy Markdown**, and **Export PDF** to show the clean ReportLab PDF with Unicode & `₹` rendering.

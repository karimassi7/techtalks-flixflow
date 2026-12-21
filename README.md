# FixFlow

FixFlow is a full-stack repair-shop management application for electronics repair businesses. Customers can browse services, submit repair requests, approve quotations, and follow repair progress. Shop administrators can manage the service catalogue, review requests, issue quotations, update repair statuses, and view customers.

## Highlights

- Customer registration and JWT-based sign-in
- Role-based access for customers, employees, and administrators
- Public repair-status tracking by reference number
- Service catalogue with fixed, starting, or diagnosis-based prices
- Repair-request submission with device and issue details
- AI-assisted preliminary repair assessment through the Groq API
- Diagnosis, quotation, customer approval/rejection, and revision workflow
- Repair-status history and administrator request/customer views
- PostgreSQL migrations managed with Alembic

## Technology

| Area | Tools |
| --- | --- |
| Frontend | React, Vite, React Router, Axios, Lucide |
| Backend | FastAPI, SQLModel, PostgreSQL, Alembic |
| Authentication | JWT, `python-jose`, Passlib/bcrypt |
| AI integration | Groq's OpenAI-compatible chat-completions API |
| Quality | Pytest, Ruff, Black, Oxlint |

## Repository layout

```text
FixFlow/
├── frontend/              # React single-page application
│   └── src/
│       ├── pages/         # Customer, auth, and admin screens
│       ├── components/    # Reusable UI components
│       ├── services/      # Backend API calls
│       └── styles/        # Application styling
├── backend/               # FastAPI application
│   ├── src/
│   │   ├── representation/# HTTP controllers and validation schemas
│   │   ├── application/   # Business services and contracts
│   │   ├── infrastructure/# Models, repositories, and AI provider
│   │   └── core/          # Configuration, security, and database setup
│   ├── alembic/           # Database migrations
│   ├── tests/             # Backend test suite
│   └── scripts/           # Local development utilities
```

## Prerequisites

- Node.js 20.19 or later, or 22.12 or later
- Python 3.12 or later
- PostgreSQL 15 or later

## Getting started

### 1. Configure the backend

Create a Python virtual environment and install the backend dependencies.

```powershell
cd backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -r requirements.txt
```

### 2. Start the API

From `backend/`, start the development server:

```powershell
uvicorn main:app --reload --port 8000
```

The API is available at `http://127.0.0.1:8000`, with interactive OpenAPI documentation at `/docs`.

### 3. Configure and start the frontend

In a separate terminal:

```powershell
cd frontend
npm install
npm run dev
```

The Vite development proxy is configured in `frontend/vite.config.js`. Ensure its `/api` target points to the port used by the backend before starting the frontend.

## Deploy on Render

The included [`render.yaml`](render.yaml) deploys a PostgreSQL database, the FastAPI service, and the React static site. It also runs database migrations before the API starts and rewrites client-side routes to `index.html`.

1. In Render, create a new **Blueprint** from this repository.
2. Provide values for the prompted variables:
   - `AI_API_KEY` — optional; leave blank to run without AI assessment.
   - `VITE_API_BASE_URL` — the API's public URL, including `/api/v1` (for example, `https://your-api.onrender.com/api/v1`). This value is embedded in the static frontend at build time.
   - `CORS_ORIGINS` — the frontend's exact public origin (for example, `https://your-web.onrender.com`). Include comma-separated origins if more than one frontend is allowed.
   - `VITE_WHATSAPP_URL` — optional support contact URL.
3. After the first API deployment, set `ADMIN_EMAIL`, `ADMIN_PASSWORD`, and optionally `ADMIN_NAME` in the API service environment, then run `python scripts/create_admin.py` from a Render Shell once.

The API binds to Render's assigned `PORT` and exposes `GET /health` for deployment health checks. Do not put real secrets or database URLs in the repository.

## Repair workflow

```text
Customer submits request
        ↓
Received → Diagnosis → Awaiting quote approval
                              ↓
                   Customer approves or rejects
                              ↓
Quotation approved → Repairing → Testing → Ready for pickup → Delivered
```

When a customer rejects a quotation, an administrator can issue a revised quotation for approval. Every status change is recorded in the repair-status history.

## API overview

All endpoints use the `/api/v1` prefix.

| Area | Endpoint | Description |
| --- | --- | --- |
| Authentication | `POST /auth/register` | Create a customer account |
| Authentication | `POST /auth/login` | Receive a JWT access token |
| Services | `GET /services` | List active repair services |
| Services | `POST /services` | Create a service (admin) |
| Services | `PATCH /services/{id}` | Update or deactivate a service (admin) |
| Requests | `POST /repair-requests` | Submit a repair request (customer) |
| Requests | `GET /repair-requests/{id}` | View a customer's request detail |
| Tracking | `GET /repair-requests/track/{reference}` | Public status lookup |
| Quotations | `POST /repair-requests/{id}/diagnosis` | Start diagnosis (admin) |
| Quotations | `POST /repair-requests/{id}/quotation` | Issue a quotation (admin) |
| Quotations | `POST /quotations/{id}/decision` | Approve or reject a quotation |
| Status | `POST /repair-requests/{id}/status` | Post a status update (admin) |
| Admin | `GET /repair-requests` | List repair requests (admin) |
| Admin | `GET /users/customers` | List customers (admin) |

Protected routes expect an `Authorization: Bearer <token>` header.

## Development commands

Run these from their respective directories.

| Purpose | Command |
| --- | --- |
| Run backend tests | `pytest` |
| Lint backend | `ruff check .` |
| Format backend | `black .` |
| Run frontend locally | `npm run dev` |
| Build frontend | `npm run build` |
| Lint frontend | `npm run lint` |

The backend test suite requires a separate, migrated PostgreSQL database configured through `TEST_DATABASE_URL`. It explicitly refuses to run when the test and development database URLs are identical.

## Environment and security notes

- Never commit `backend/.env`; use `backend/.env.example` as the configuration template.
- Public registration always creates a customer account. Use `scripts/create_admin.py` to create or promote a local administrator.
- Passwords are hashed with bcrypt, and access tokens expire after two hours by default.
- Login attempts are rate-limited in memory.
- The public tracking endpoint exposes status and device details through a repair reference number; treat reference numbers as customer-facing identifiers.
- AI results are preliminary suggestions only. A failed or unavailable AI provider does not prevent a repair request from being saved.

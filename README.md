# MEDIATRON Platform

Website and lab-management platform built for the MEDIATRON research laboratory at
SUP'COM: a public site (events, publications, projects, opportunities, members), role-gated
dashboards for the lab's administrators, and a self-hosted RAG chatbot that answers questions
about the lab's own content.

Built during an internship at Mediatron Lab. Published here as a portfolio version, with the
laboratory's agreement.

> ### ⚠️ This repository ships synthetic data
>
> Every member, PhD student, publication and author link here is **generated**. The roster,
> the enrichment sheets, the publication set, the seeded identifiers and the committed
> retrieval baseline were all replaced with fabricated equivalents of the same shape, and the
> example names in comments, tests and fixtures were replaced along with them.
>
> The production deployment loads the real roster and the real publication export from a
> private source that is not part of this repository, and the import scripts here expect that
> source to be supplied as an argument rather than bundled.
>
> The code is the real thing; the data it operates on is not. If you spot anything that looks
> like it should not be public, please open an issue.

---

## What it does

**Public site.** Research axes, publications with filtering and detail pages, projects, news,
job and thesis opportunities, a member directory with individual profiles, a contact form, and
a newsletter with a weekly digest.

**Role-gated dashboards.** Three roles — `member`, `admin`, `lab_head` — with a two-stage
approval workflow behind them: an admin *proposes* a change (add, update or delete), the lab
head approves, rejects, or edits directly. Every managed resource carries the same
`status` / `pending_data` / `initiated_by` / `reviewed_by` columns.

The interesting part is that this workflow is a **generic router factory**
(`apps/api/app/approval_workflow.py`). It was first written by hand for `members`, needed three
bug fixes, and was then extracted so every other resource inherits those fixes instead of
re-introducing them. Adding an approval-managed resource is now a registration call, not a
copy-paste of the CRUD layer.

**RAG chatbot.** A retrieval-augmented chatbot over the lab's own content, running entirely
locally: sentence-transformer embeddings stored in Postgres via `pgvector`, generation through
a local Ollama model. No external API, no API key, no per-query cost.

It ships with a measurement harness rather than a vibe check — `scripts/eval_rag.py` scores a
golden question set (`data/rag_eval_set.yaml`) on Hit@k, MRR, recall, answer-gate accuracy and
latency, and `scripts/runs/baseline.json` is the committed baseline to diff regressions
against. The similarity threshold that decides whether the bot answers at all was picked by
measurement, and is meant to be re-measured after any embedding-model change.

**Publication ingestion.** A Scopus CSV export importer, plus discovery of new publications
through the free OpenAlex API with an admin review panel, abstract and PDF backfill scripts,
and Word-to-PDF conversion of attachments through LibreOffice.

## Stack

| Layer | Choice |
|---|---|
| Backend | FastAPI (Python 3.11+), SQLAlchemy, Alembic — 33 migrations |
| Database | PostgreSQL + `pgvector` |
| Frontend | Next.js (App Router), TypeScript, Tailwind |
| Storage | MinIO (S3-compatible) |
| Chatbot | sentence-transformers embeddings + Ollama (`llama3.2:3b`) |
| Email | SMTP, Mailpit for local development |
| Tests | pytest (166 backend tests) + Vitest (frontend) |

Roughly 14k lines of Python and 23k lines of TypeScript/TSX.

## Monorepo layout

```
apps/
  api/    FastAPI backend — REST API, Postgres/pgvector, Alembic migrations
    app/        routers, models, RAG, approval workflow, storage, email
    scripts/    seeding, Scopus import, publication backfill, RAG index + eval
    tests/      pytest suite
  web/    Next.js frontend — public site + admin/lab-head dashboards
infra/
  docker-compose.yml   Postgres (pgvector), MinIO, Mailpit for local dev
  db/schema.sql        Reference schema (also applied via Alembic migrations)
```

---

## Running it locally

### Prerequisites

- Docker with Compose v2 ([Desktop](https://www.docker.com/products/docker-desktop/) on
  Windows/macOS, [Engine](https://docs.docker.com/engine/install/) + the
  [Compose plugin](https://docs.docker.com/compose/install/linux/) on Linux)
- Python 3.11+
- Node.js 20+ and npm
- [Ollama](https://ollama.com/) — only for the chatbot
- [LibreOffice](https://www.libreoffice.org/) — only to convert `.docx` publication
  attachments to PDF. On Windows, set `LIBREOFFICE_PATH` in `apps/api/.env` to the full path of
  `soffice.exe`.

### 1. Configure

```bash
git clone https://github.com/<your-account>/MEDIATRON-Platform-public.git
cd MEDIATRON-Platform-public

cp infra/.env.example infra/.env
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.local.example apps/web/.env.local
```

On Windows, use `Copy-Item` instead of `cp`.

The defaults work as-is for local development. `apps/api/.env` holds `JWT_SECRET`, SMTP
(pointing at the local Mailpit container), MinIO credentials, and
`INITIAL_ADMIN_EMAIL` / `INITIAL_ADMIN_PASSWORD` — the first admin account is seeded on API
startup from those two values.

### 2. Infrastructure

```bash
cd infra
docker compose up -d
```

Postgres + pgvector on `localhost:5432`, MinIO on `localhost:20000` (console on `20001`),
Mailpit on `localhost:8025`.

### 3. Backend

```bash
cd apps/api
python3 -m venv .venv && source .venv/bin/activate   # .venv\Scripts\Activate.ps1 on Windows
pip install -r requirements.txt
alembic upgrade head
uvicorn app.main:app --reload
```

API at `http://localhost:8000`. If PowerShell blocks `Activate.ps1`, run
`Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass` first, or use
`.venv\Scripts\activate.bat` from `cmd.exe`.

### 4. Frontend

```bash
cd apps/web
npm install
npm run dev
```

Site at `http://localhost:3000`.

### 5. Seed the demo data

```bash
cd apps/api
python scripts/seed_members.py
python scripts/seed_publications.py
```

This loads the synthetic roster and publication set described at the top of this file.

### 6. Chatbot (optional)

```bash
ollama pull llama3.2:3b
ollama serve
```

Then build the RAG index once the API and database are up:

```bash
cd apps/api
python scripts/build_rag_index.py
```

Without GPU acceleration, Ollama runs on CPU and a single answer can take 1–3+ minutes. That
is expected in that setup.

## Tests

```bash
cd apps/web && npm run test            # Vitest

cd apps/api
pip install -r requirements-dev.txt    # test-only deps, kept out of requirements.txt
pytest                                 # needs Postgres running (step 2)
```

## Deployment notes

There is no CI/CD pipeline wired up. A manual production deploy needs:

- **Database** — `alembic upgrade head` against the target Postgres, with `pgvector` available.
- **API** — install `requirements.txt` (not `-dev`), run behind a production ASGI server:
  `uvicorn app.main:app --host 0.0.0.0 --port 8000 --workers 4`, or
  `gunicorn -k uvicorn.workers.UvicornWorker` on Linux. Reverse proxy in front for TLS.
- **Web** — `npm run build && npm run start`, with `NEXT_PUBLIC_API_URL` set to the API's
  public URL.
- **Environment** — set real values for everything in `apps/api/.env.example`, in particular
  `JWT_SECRET`, the initial admin credentials, SMTP (a real mail server, not Mailpit), and
  object storage. Set `FRONTEND_BASE_URL` so emailed links resolve.
- **Chatbot** — needs a host that can run Ollama; a GPU host is strongly recommended. It is
  optional, and the rest of the site works without it.

## Troubleshooting

- **Port conflicts** — MinIO is remapped to `20000`/`20001` on the host to avoid Windows'
  reserved port ranges (see comments in `infra/docker-compose.yml`).
- **Emails in development** — SMTP points at Mailpit on `localhost:1025`; read anything the
  app sends at `http://localhost:8025`.

## A note on references in the code

Comments throughout the backend cite "spec Table N" or "report Section 3.x". Those point at
the internship's written specification, which is not published with this repository — the
references are there because they explain *why* a schema or endpoint looks the way it does, not
because the document is available here.

## License and reuse

The images carry their own provenance notes in
[`apps/web/public/images/SOURCES.md`](apps/web/public/images/SOURCES.md) — two of them have no
recorded source, so confirm your rights before reusing them.

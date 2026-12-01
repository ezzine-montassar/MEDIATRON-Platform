import secrets

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    database_url: str = "postgresql+psycopg://mediatron:mediatron@localhost:5432/mediatron"

    # JWT session cookie
    jwt_secret: str = secrets.token_urlsafe(32)
    jwt_algorithm: str = "HS256"
    session_expire_minutes: int = 8 * 60

    # Email OTP (login 2FA only — registration uses a 24h emailed link, see
    # registration_link_expire_hours below)
    otp_length: int = 6
    otp_expire_minutes: int = 10
    otp_max_attempts: int = 5
    otp_resend_cooldown_seconds: int = 60

    # Self-registration verification link (spec §2.4: emailed link, valid
    # 24h) — see POST /auth/register/start and /auth/register/complete.
    registration_link_expire_hours: int = 24
    # Public origin used to build the clickable link embedded in the
    # verification email — must point at the Next.js app the member's
    # browser can reach, not the API itself.
    frontend_base_url: str = "http://localhost:3000"

    # Admin account seeded automatically at startup if none exists yet (spec
    # Table 1: Admin is "Seeded at deployment", never created in-app). Leave
    # unset in .env once the first admin exists — this only ever creates one.
    initial_admin_email: str | None = None
    initial_admin_password: str | None = None

    # SMTP (Mailpit in dev — see infra/docker-compose.yml; point this at the
    # institution's real SMTP server in production)
    smtp_host: str = "localhost"
    smtp_port: int = 1025
    smtp_user: str | None = None
    smtp_password: str | None = None
    smtp_use_tls: bool = False
    smtp_from: str = "MEDIATRON <no-reply@mediatron.tn>"

    # Public Contact form (POST /contact) — every submission is persisted to
    # `contact_messages` and a notification is emailed here with Reply-To set
    # to the visitor, so a reply goes straight back to them.
    # Placeholder — set the real inbox via CONTACT_INBOX (lab network admin).
    contact_inbox: str = "contact.mediatron@exemple"

    # Newsletter (POST /newsletter/subscribe + the weekly digest cron below).
    newsletter_enabled: bool = True
    # From: header for newsletter mail — falls back to smtp_from when unset.
    newsletter_from: str | None = None
    # The digest goes out once a week on this weekday/hour (server local time),
    # via an APScheduler CronTrigger added in main.py — reuses the in-process
    # scheduler already running for publication discovery, no separate worker.
    newsletter_digest_cron_day: str = "sat"
    newsletter_digest_cron_hour: int = 8
    # Safety cap: a digest never includes anything confirmed longer ago than
    # this, so a long scheduler outage (or a bulk import) can't produce a
    # giant catch-up email.
    newsletter_digest_max_lookback_days: int = 30

    # Next.js dev server — cookies require an explicit origin list, "*" won't
    # work with allow_credentials=True
    frontend_origins: list[str] = ["http://localhost:3000", "http://localhost:3001"]

    # MinIO (see infra/docker-compose.yml) — object storage for publication
    # PDFs/cover images. Host ports are remapped off 9000/9001 there (Windows
    # Hyper-V excluded port range), so the default here is 20000, not 9000.
    minio_endpoint: str = "localhost:20000"
    # Only needed if the API ever talks to MinIO over a different address than
    # the browser does (e.g. API containerized and using an internal
    # `minio:9000` while presigned URLs must stay browser-reachable) — unset,
    # it falls back to minio_endpoint.
    minio_public_endpoint: str | None = None
    minio_access_key: str = "mediatron"
    minio_secret_key: str = "mediatron123"
    minio_bucket: str = "mediatron"
    minio_secure: bool = False

    # DOCX/DOC -> PDF conversion. Requires LibreOffice installed locally —
    # free/local, no cloud conversion API, consistent with this project's
    # Ollama-for-chat approach. `soffice` must resolve on PATH, or set an
    # absolute path (e.g. "C:/Program Files/LibreOffice/program/soffice.exe").
    libreoffice_path: str = "soffice"
    max_upload_size_mb: int = 25
    max_photo_size_mb: int = 5

    # News "fetch preview" (POST /news/link-preview) — caps the HTML page
    # fetched to read Open Graph tags; the downloaded image/PDF themselves
    # reuse max_photo_size_mb / max_upload_size_mb above.
    link_preview_max_html_bytes: int = 2_000_000

    # Publication discovery (POST /publications/discovery/run + the 6-month
    # auto cron) — queries the free OpenAlex API (see app/publication_discovery.py).
    # Setting an email here is optional but recommended: OpenAlex grants
    # higher, more reliable rate limits to requests that identify a contact
    # ("polite pool") — it costs nothing, just don't leave it pointed at a
    # personal inbox that changes.
    openalex_mailto: str | None = None
    publication_discovery_interval_months: int = 6

    # ---- Chatbot RAG (see app/rag.py) ----------------------------------------
    # The live chat orchestrator (apps/web/app/api/assistant/route.ts) keeps
    # its own env-backed copy of rag_top_k / rag_similarity_threshold — keep
    # the two .env files in sync. scripts/eval_rag.py reads THIS copy.
    # Re-measure with that script after changing the embedding model or these
    # values; the threshold in particular is model-specific.
    rag_top_k: int = 5
    rag_similarity_threshold: float = 0.42
    # Candidate pool the eval harness pulls before trimming to rag_top_k —
    # also the pool a reranker will re-order once that lands.
    rag_candidate_pool: int = 25

    # How long a chat query log row is kept (app/chat_log.py). A nightly job
    # in main.py and scripts/prune_chat_log.py delete rows older than this.
    chat_query_retention_days: int = 90

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


settings = Settings()

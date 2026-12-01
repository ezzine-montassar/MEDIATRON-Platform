import hashlib
import secrets
from datetime import datetime, timedelta, timezone

import jwt
from passlib.context import CryptContext

from .config import settings

pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")


def hash_password(password: str) -> str:
    return pwd_context.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    return pwd_context.verify(password, password_hash)


def generate_otp_code() -> str:
    return "".join(str(secrets.randbelow(10)) for _ in range(settings.otp_length))


def hash_otp_code(code: str, email: str) -> str:
    # Codes are short-lived, random, and rate-limited (see otp_codes.attempts),
    # so a fast salted hash is enough — no need for a slow password KDF here.
    return hashlib.sha256(f"{email}:{code}:{settings.jwt_secret}".encode()).hexdigest()


def generate_verification_token() -> str:
    """Opaque, URL-safe token embedded in the registration verification
    link (spec §2.4) — unlike an OTP code, this is never typed by hand, so it
    can be long and random rather than short and memorable."""
    return secrets.token_urlsafe(32)


def hash_verification_token(token: str) -> str:
    # High-entropy and single-use (checked via email_verification_tokens),
    # so — like hash_otp_code — a fast salted hash is enough here too.
    return hashlib.sha256(f"{token}:{settings.jwt_secret}".encode()).hexdigest()


def create_session_token(user_id: str, role: str) -> str:
    payload = {
        "sub": user_id,
        "role": role,
        "exp": datetime.now(timezone.utc) + timedelta(minutes=settings.session_expire_minutes),
    }
    return jwt.encode(payload, settings.jwt_secret, algorithm=settings.jwt_algorithm)


def decode_token(token: str) -> dict:
    return jwt.decode(token, settings.jwt_secret, algorithms=[settings.jwt_algorithm])

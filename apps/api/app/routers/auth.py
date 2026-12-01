from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import settings
from ..deps import get_current_user, get_db
from ..email import send_otp_email, send_registration_link_email
from ..models import EmailVerificationToken, Member, OtpCode, User
from ..schemas import (
    LoginStartRequest,
    LoginVerifyRequest,
    MessageResponse,
    RegisterCompleteRequest,
    RegisterStartRequest,
    RegisterStartResponse,
    UserOut,
)
from ..security import (
    create_session_token,
    generate_otp_code,
    generate_verification_token,
    hash_otp_code,
    hash_password,
    hash_verification_token,
    verify_password,
)

router = APIRouter(prefix="/auth", tags=["auth"])

COOKIE_NAME = "session_token"


def _issue_otp(db: Session, email: str, purpose: str) -> MessageResponse:
    cooldown_start = datetime.now(timezone.utc) - timedelta(seconds=settings.otp_resend_cooldown_seconds)
    recent = db.execute(
        select(OtpCode)
        .where(OtpCode.email == email, OtpCode.purpose == purpose, OtpCode.created_at > cooldown_start)
        .order_by(OtpCode.created_at.desc())
        .limit(1)
    ).scalar_one_or_none()
    if recent is not None:
        raise HTTPException(
            status.HTTP_429_TOO_MANY_REQUESTS,
            "A code was already sent recently, please wait before requesting another one.",
        )

    code = generate_otp_code()
    otp = OtpCode(
        email=email,
        purpose=purpose,
        code_hash=hash_otp_code(code, email),
        expires_at=datetime.now(timezone.utc) + timedelta(minutes=settings.otp_expire_minutes),
    )
    db.add(otp)
    db.commit()

    send_otp_email(email, code, purpose)
    return MessageResponse(
        message="A verification code has been sent by email.",
        expires_in_seconds=settings.otp_expire_minutes * 60,
    )


def _consume_otp(db: Session, email: str, purpose: str, code: str) -> None:
    otp = db.execute(
        select(OtpCode)
        .where(OtpCode.email == email, OtpCode.purpose == purpose, OtpCode.consumed_at.is_(None))
        .order_by(OtpCode.created_at.desc())
        .limit(1)
    ).scalar_one_or_none()

    invalid = HTTPException(status.HTTP_400_BAD_REQUEST, "Invalid or expired code.")
    if otp is None:
        raise invalid
    if otp.expires_at < datetime.now(timezone.utc):
        raise invalid
    if otp.attempts >= settings.otp_max_attempts:
        raise invalid

    if otp.code_hash != hash_otp_code(code, email):
        otp.attempts += 1
        db.commit()
        raise invalid

    otp.consumed_at = datetime.now(timezone.utc)
    db.commit()


def _build_user_out(db: Session, user: User) -> UserOut:
    member = db.execute(select(Member).where(Member.user_id == user.id)).scalar_one_or_none()
    return UserOut(
        id=str(user.id),
        email=user.email,
        role=user.role,
        first_name=member.first_name if member else user.first_name,
        last_name=member.last_name if member else user.last_name,
        has_member_profile=member is not None,
    )


def _set_session_cookie(response: Response, user: User) -> None:
    token = create_session_token(str(user.id), user.role)
    response.set_cookie(
        COOKIE_NAME,
        token,
        httponly=True,
        samesite="lax",
        max_age=settings.session_expire_minutes * 60,
    )


@router.post("/register/start", response_model=RegisterStartResponse)
def register_start(payload: RegisterStartRequest, db: Session = Depends(get_db)) -> RegisterStartResponse:
    """Spec §2.4 step 2 — three outcomes:
    - no Member row with this email at all -> rejected, generic message
      (doesn't disclose whether the email is known in some other state)
    - a Member row exists but already has an account -> the frontend
      redirects to /login instead of running the verification flow
    - a Member row exists with no account yet -> a 24h verification link is
      emailed
    """
    member = db.execute(select(Member).where(Member.email == payload.email)).scalar_one_or_none()
    if member is None:
        raise HTTPException(
            status.HTTP_404_NOT_FOUND,
            "Your email address is not registered as a MEDIATRON lab member. Please contact the administrator.",
        )
    if member.user_id is not None:
        return RegisterStartResponse(
            status="account_exists",
            message="An account already exists for this email — please log in instead.",
        )

    token = generate_verification_token()
    db.add(
        EmailVerificationToken(
            member_id=member.id,
            token_hash=hash_verification_token(token),
            expires_at=datetime.now(timezone.utc) + timedelta(hours=settings.registration_link_expire_hours),
        )
    )
    db.commit()

    link = f"{settings.frontend_base_url}/register/verify?token={token}"
    send_registration_link_email(payload.email, link)
    return RegisterStartResponse(
        status="verification_sent",
        message="A verification link has been sent by email.",
    )


@router.post("/register/complete", response_model=UserOut)
def register_complete(payload: RegisterCompleteRequest, response: Response, db: Session = Depends(get_db)) -> UserOut:
    token_hash = hash_verification_token(payload.token)
    verification = db.execute(
        select(EmailVerificationToken).where(
            EmailVerificationToken.token_hash == token_hash,
            EmailVerificationToken.consumed_at.is_(None),
        )
    ).scalar_one_or_none()

    invalid = HTTPException(status.HTTP_400_BAD_REQUEST, "This verification link is invalid or has expired.")
    if verification is None:
        raise invalid
    if verification.expires_at < datetime.now(timezone.utc):
        raise invalid

    member = db.get(Member, verification.member_id)
    if member is None or member.user_id is not None:
        raise invalid

    now = datetime.now(timezone.utc)
    user = User(
        email=member.email,
        password_hash=hash_password(payload.password),
        role="member",
        created_at=now,
        updated_at=now,
        last_login_at=now,
    )
    db.add(user)
    db.flush()
    member.user_id = user.id
    verification.consumed_at = now
    db.commit()
    db.refresh(user)

    _set_session_cookie(response, user)
    return _build_user_out(db, user)


@router.post("/login/start", response_model=MessageResponse)
def login_start(payload: LoginStartRequest, db: Session = Depends(get_db)) -> MessageResponse:
    user = db.execute(select(User).where(User.email == payload.email)).scalar_one_or_none()
    invalid = HTTPException(status.HTTP_401_UNAUTHORIZED, "Incorrect email or password.")
    if user is None or not user.is_active or not verify_password(payload.password, user.password_hash):
        raise invalid
    return _issue_otp(db, payload.email, "login")


@router.post("/login/verify", response_model=UserOut)
def login_verify(payload: LoginVerifyRequest, response: Response, db: Session = Depends(get_db)) -> UserOut:
    user = db.execute(select(User).where(User.email == payload.email)).scalar_one_or_none()
    if user is None:
        raise HTTPException(status.HTTP_401_UNAUTHORIZED, "Incorrect email or password.")

    _consume_otp(db, payload.email, "login", payload.code)

    user.last_login_at = datetime.now(timezone.utc)
    db.commit()

    _set_session_cookie(response, user)
    return _build_user_out(db, user)


@router.post("/logout")
def logout(response: Response) -> MessageResponse:
    response.delete_cookie(COOKIE_NAME)
    return MessageResponse(message="Logged out.", expires_in_seconds=0)


@router.get("/me", response_model=UserOut)
def me(current_user: User = Depends(get_current_user), db: Session = Depends(get_db)) -> UserOut:
    return _build_user_out(db, current_user)

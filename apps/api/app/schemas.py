from typing import Literal

from pydantic import BaseModel, EmailStr


class RegisterStartRequest(BaseModel):
    email: EmailStr


class RegisterStartResponse(BaseModel):
    # 'verification_sent' — a 24h link was emailed; the frontend shows a
    # "check your email" message. 'account_exists' — this email already has
    # an account; the frontend redirects to /login instead (spec §2.4).
    status: Literal["verification_sent", "account_exists"]
    message: str


class RegisterCompleteRequest(BaseModel):
    token: str
    password: str


class LoginStartRequest(BaseModel):
    email: EmailStr
    password: str


class LoginVerifyRequest(BaseModel):
    email: EmailStr
    code: str


class MessageResponse(BaseModel):
    message: str
    expires_in_seconds: int


class UserOut(BaseModel):
    id: str
    email: str
    role: str
    first_name: str | None = None
    last_name: str | None = None
    has_member_profile: bool = False

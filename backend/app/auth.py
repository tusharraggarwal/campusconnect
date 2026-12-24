import hashlib
import os
import secrets
import json
import smtplib
from datetime import datetime, timedelta, timezone
from email.message import EmailMessage
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen

import jwt
from fastapi import Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from pwdlib import PasswordHash
from sqlalchemy.orm import Session

from .database import get_db
from .models import User

password_hasher = PasswordHash.recommended()
bearer_scheme = HTTPBearer(auto_error=False)


def hash_password(password: str) -> str:
    return password_hasher.hash(password)


def verify_password(password: str, password_hash: str) -> bool:
    return password_hasher.verify(password, password_hash)


def hash_code(code: str) -> str:
    return hashlib.sha256(code.encode("utf-8")).hexdigest()


def get_jwt_secret() -> str:
    secret = os.getenv("JWT_SECRET_KEY", "")
    if len(secret) < 32:
        raise RuntimeError("JWT_SECRET_KEY must be set to a random value of at least 32 characters.")
    return secret


def token_lifetime() -> timedelta:
    """How long a login lasts. Seven days unless ACCESS_TOKEN_MINUTES says otherwise."""
    return timedelta(minutes=int(os.getenv("ACCESS_TOKEN_MINUTES") or 7 * 24 * 60))


def create_access_token(user_id: int, version: int = 0) -> str:
    secret = get_jwt_secret()
    now = datetime.now(timezone.utc)
    payload = {"sub": str(user_id), "ver": version, "iat": now, "exp": now + token_lifetime()}
    return jwt.encode(payload, secret, algorithm="HS256")


def send_verification_email(recipient: str, code: str) -> None:
    send_email(
        recipient, "Verify your CampusConnect account",
        f"Your CampusConnect verification code is {code}. "
        "It expires in 10 minutes. If you did not request this, ignore this email.",
    )


def send_reset_email(recipient: str, code: str) -> None:
    send_email(
        recipient, "Reset your CampusConnect password",
        f"Your CampusConnect password reset code is {code}. "
        "It expires in 10 minutes. If you did not request this, ignore this email; your password is unchanged.",
    )


def send_email(recipient: str, subject: str, email_text: str) -> None:
    """Send mail through Brevo HTTP API, or SMTP for local development.

    On Render, set BREVO_API_KEY and BREVO_FROM_EMAIL. If BREVO_API_KEY is not
    configured, the function falls back to the existing SMTP environment variables.
    """
    brevo_api_key = os.getenv("BREVO_API_KEY")
    brevo_sender = os.getenv("BREVO_FROM_EMAIL")
    brevo_sender_name = os.getenv("BREVO_FROM_NAME", "CampusConnect AI")
    # Prefer Brevo's HTTPS API in production (works on Render Free).
    if brevo_api_key:
        if not brevo_sender:
            raise RuntimeError("BREVO_FROM_EMAIL must be set when BREVO_API_KEY is configured.")

        payload = {
            "sender": {"name": brevo_sender_name, "email": brevo_sender},
            "to": [{"email": recipient}],
            "subject": subject,
            "textContent": email_text,
        }
        request = Request(
            "https://api.brevo.com/v3/smtp/email",
            data=json.dumps(payload).encode("utf-8"),
            headers={
                "accept": "application/json",
                "api-key": brevo_api_key,
                "content-type": "application/json",
            },
            method="POST",
        )
        try:
            with urlopen(request, timeout=20) as response:
                if response.status not in (200, 201, 202):
                    raise RuntimeError(f"Brevo email request failed with HTTP {response.status}.")
            return
        except HTTPError as exc:
            detail = exc.read().decode("utf-8", errors="replace")
            raise RuntimeError(f"Brevo could not send the email (HTTP {exc.code}): {detail}") from exc
        except URLError as exc:
            raise RuntimeError(f"Could not connect to Brevo: {exc.reason}") from exc

    # SMTP remains available for local development.
    host = os.getenv("SMTP_HOST")
    username = os.getenv("SMTP_USERNAME")
    password = os.getenv("SMTP_PASSWORD")
    sender = os.getenv("SMTP_FROM", username or "")
    port = int(os.getenv("SMTP_PORT", "587"))
    if not all([host, username, password, sender]):
        raise RuntimeError(
            "Email is not configured. Set BREVO_API_KEY and BREVO_FROM_EMAIL for deployment, "
            "or configure SMTP_HOST, SMTP_USERNAME, SMTP_PASSWORD and SMTP_FROM for local development."
        )

    message = EmailMessage()
    message["Subject"] = subject
    message["From"] = sender
    message["To"] = recipient
    message.set_content(email_text)
    with smtplib.SMTP(host, port, timeout=20) as server:
        server.starttls()
        server.login(username, password)
        server.send_message(message)


def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: Session = Depends(get_db),
) -> User:
    unauthorized = HTTPException(
        status_code=401,
        detail="Please log in to continue.",
        headers={"WWW-Authenticate": "Bearer"},
    )
    if credentials is None:
        raise unauthorized
    try:
        payload = jwt.decode(
            credentials.credentials,
            get_jwt_secret(),
            algorithms=["HS256"],
        )
        user_id = int(payload.get("sub", ""))
    except (jwt.PyJWTError, ValueError, TypeError):
        raise unauthorized
    user = db.get(User, user_id)
    if user is None or not user.is_verified or user.is_suspended or payload.get("ver", 0) != user.token_version:
        raise unauthorized
    return user

from typing import Annotated
from urllib.parse import urlsplit

from pydantic import BaseModel, Field, ConfigDict, StringConstraints, field_validator

# Arbitrary image hosts would let a profile owner track everyone who views it.
AVATAR_HOSTS = {"i.pravatar.cc", "ui-avatars.com"}
# Animated avatars drawn by the frontend (frontend/src/components/SpaceAvatar.jsx).
SPACE_AVATARS = {f"space:{name}" for name in (
    "astronaut", "rocket", "saturn", "earth", "moon", "ufo",
    "alien", "comet", "sun", "blackhole", "galaxy", "satellite",
)}


def is_allowed_avatar(url: str) -> bool:
    try:
        parts = urlsplit(url)
    except ValueError:
        return False
    return url == "" or url in SPACE_AVATARS or (parts.scheme == "https" and parts.netloc in AVATAR_HOSTS)


def _text(max_length: int, min_length: int = 0):
    return Annotated[str, StringConstraints(strip_whitespace=True, min_length=min_length, max_length=max_length)]


Tags = Annotated[list[_text(50, 1)], Field(max_length=20)]


class StudentCreate(BaseModel):
    """Matching compares profile text, so the fields it relies on are required.

    The avatar is empty, a built-in "space:<name>" one, or an approved image URL.
    """

    name: _text(100, 2)
    course: _text(120, 2)
    year: _text(40, 1)
    bio: _text(1000) = ""
    skills: Tags
    interests: Tags
    goals: Tags = []
    looking_for: _text(200, 1)
    avatar: _text(500) = ""

    @field_validator("skills", "interests")
    @classmethod
    def at_least_two(cls, value: list[str]) -> list[str]:
        if len({item.lower() for item in value}) < 2:
            raise ValueError("Add at least two different entries.")
        return value

    @field_validator("avatar")
    @classmethod
    def check_avatar(cls, value: str) -> str:
        if not is_allowed_avatar(value):
            raise ValueError("Choose a space avatar, or use an https URL from an approved image host.")
        return value


class StudentOut(BaseModel):
    """Deliberately lenient: rows saved before the input limits must still load."""

    id: int
    name: str
    course: str = ""
    year: str = ""
    bio: str = ""
    skills: list[str] = []
    interests: list[str] = []
    goals: list[str] = []
    looking_for: str = ""
    avatar: str = ""
    connectable: bool = False
    model_config = ConfigDict(from_attributes=True)

    @field_validator("avatar")
    @classmethod
    def hide_unapproved_avatar(cls, value: str) -> str:
        return value if is_allowed_avatar(value) else ""


class AssistantRequest(BaseModel):
    message: str = Field(min_length=1, max_length=2000)

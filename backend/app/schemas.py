from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints
from typing_extensions import Annotated

DeviceIdentifier = Annotated[str, StringConstraints(strip_whitespace=True, min_length=6, max_length=64, pattern=r"^[A-Za-z0-9._/-]+$")]


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=12, max_length=128)


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class UserResponse(BaseModel):
    id: str
    email: EmailStr
    role: Literal["owner", "admin"]

    model_config = ConfigDict(from_attributes=True)


class TokenResponse(BaseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
    user: UserResponse


class DeviceCreate(BaseModel):
    identifier: DeviceIdentifier
    label: str = Field(min_length=1, max_length=80)


class DeviceResponse(BaseModel):
    id: str
    identifier: str
    label: str
    created_at: datetime
    status: Literal["clear", "reported_stolen", "under_review", "recovered"]


class DeviceCheckRequest(BaseModel):
    identifier: DeviceIdentifier


class DeviceCheckResponse(BaseModel):
    status: Literal["clear", "reported_stolen", "recovered"]
    checked_at: datetime


class TheftReportCreate(BaseModel):
    details: str = Field(min_length=10, max_length=2000)


class ReportResponse(BaseModel):
    id: str
    device_id: str
    identifier: str
    label: str
    details: str
    status: Literal["under_review", "confirmed", "rejected", "recovered"]
    created_at: datetime
    reviewed_at: datetime | None


class ReportReviewRequest(BaseModel):
    status: Literal["confirmed", "rejected", "recovered"]

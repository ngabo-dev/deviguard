from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, EmailStr, Field, StringConstraints
from typing_extensions import Annotated

DeviceIdentifier = Annotated[str, StringConstraints(strip_whitespace=True, min_length=6, max_length=64, pattern=r"^[A-Za-z0-9._/-]+$")]
UserRole = Literal["system_admin", "case_reviewer", "device_registrar", "read_only_auditor"]


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class ChangePasswordRequest(BaseModel):
    current_password: str = Field(min_length=1, max_length=128)
    new_password: str = Field(min_length=12, max_length=128)


class UserResponse(BaseModel):
    id: str
    email: EmailStr
    role: UserRole
    must_change_password: bool

    model_config = ConfigDict(from_attributes=True)


class AdminUserCreate(BaseModel):
    email: EmailStr
    role: Literal["system_admin", "case_reviewer", "device_registrar", "read_only_auditor"]


class AdminUserCreated(BaseModel):
    user: UserResponse
    temporary_password: str


class UserRoleUpdate(BaseModel):
    role: UserRole


class TokenResponse(BaseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
    user: UserResponse


class AdminDeviceCreate(BaseModel):
    owner_name: str = Field(min_length=2, max_length=160)
    owner_phone: str = Field(min_length=7, max_length=32, pattern=r"^\+?[0-9 ()-]+$")
    identifier: DeviceIdentifier
    label: str = Field(min_length=1, max_length=80)


class DeviceResponse(BaseModel):
    id: str
    identifier: str
    label: str
    owner_name: str | None = None
    owner_phone: str | None = None
    created_at: datetime
    status: Literal["clear", "reported_stolen", "under_review", "recovered"]


class DeviceCheckRequest(BaseModel):
    identifier: DeviceIdentifier


class DeviceCheckResponse(BaseModel):
    status: Literal["clear", "reported_stolen", "recovered"]
    checked_at: datetime


class CaseIntakeCreate(BaseModel):
    identifier: DeviceIdentifier
    details: str = Field(min_length=10, max_length=2000)


class ReportResponse(BaseModel):
    id: str
    device_id: str
    identifier: str
    label: str
    owner_name: str | None = None
    owner_phone: str | None = None
    details: str
    status: Literal["under_review", "confirmed", "rejected", "recovered"]
    created_at: datetime
    reviewed_at: datetime | None


class ReportReviewRequest(BaseModel):
    status: Literal["confirmed", "rejected", "recovered"]

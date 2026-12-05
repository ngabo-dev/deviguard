from datetime import datetime, timezone
from pathlib import Path
import secrets
import string

from fastapi import FastAPI, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy import func, select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config import get_settings
from app.dependencies import (
    CurrentUser,
    DbSession,
    DeviceRegistrar,
    OwnerUser,
    ReportReader,
    ReportReviewer,
    SystemAdmin,
)
from app.models import Device, TheftReport, User
from app.schemas import (
    AdminDeviceCreate,
    AdminUserCreate,
    AdminUserCreated,
    ChangePasswordRequest,
    DeviceCheckRequest,
    DeviceCheckResponse,
    DeviceCreate,
    DeviceResponse,
    LoginRequest,
    RegisterRequest,
    ReportResponse,
    ReportReviewRequest,
    TheftReportCreate,
    TokenResponse,
    UserResponse,
    UserRoleUpdate,
)
from app.security import create_access_token, hash_password, verify_password

app = FastAPI(title="Deviguard API", version="1.0.0")
frontend_dist = Path(__file__).resolve().parents[2] / "static"
settings = get_settings()
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.allowed_origins,
    allow_credentials=False,
    allow_methods=["GET", "POST", "PATCH", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type"],
)
if (frontend_dist / "assets").is_dir():
    app.mount("/assets", StaticFiles(directory=frontend_dist / "assets"), name="frontend-assets")


@app.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


def issue_token(user: User) -> TokenResponse:
    return TokenResponse(access_token=create_access_token(user.id), user=UserResponse.model_validate(user))


@app.post("/api/v1/auth/register", response_model=TokenResponse, status_code=status.HTTP_201_CREATED)
def register(payload: RegisterRequest, db: DbSession) -> TokenResponse:
    email = str(payload.email).lower()
    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An account with this email already exists")

    user = User(email=email, password_hash=hash_password(payload.password), role="owner")
    db.add(user)
    try:
        db.commit()
        db.refresh(user)
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An account with this email already exists") from None
    return issue_token(user)


@app.post("/api/v1/auth/login", response_model=TokenResponse)
def login(payload: LoginRequest, db: DbSession) -> TokenResponse:
    email = str(payload.email).lower()
    user = db.scalar(select(User).where(User.email == email))
    if user is None or not verify_password(payload.password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Email or password is incorrect")
    return issue_token(user)


@app.get("/api/v1/auth/me", response_model=UserResponse)
def current_user(user: CurrentUser) -> User:
    return user


@app.post("/api/v1/auth/change-password", response_model=UserResponse)
def change_password(payload: ChangePasswordRequest, db: DbSession, user: CurrentUser) -> User:
    if not verify_password(payload.current_password, user.password_hash):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Current password is incorrect")
    user.password_hash = hash_password(payload.new_password)
    user.must_change_password = False
    db.commit()
    db.refresh(user)
    return user


@app.get("/api/v1/admin/users", response_model=list[UserResponse])
def list_users(db: DbSession, _admin: SystemAdmin) -> list[User]:
    return db.scalars(select(User).order_by(User.created_at.desc())).all()


@app.post("/api/v1/admin/users", response_model=AdminUserCreated, status_code=status.HTTP_201_CREATED)
def create_system_user(payload: AdminUserCreate, db: DbSession, _admin: SystemAdmin) -> AdminUserCreated:
    email = str(payload.email).lower()
    if db.scalar(select(User).where(User.email == email)):
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An account with this email already exists")

    alphabet = string.ascii_letters + string.digits
    temporary_password = "".join(secrets.choice(alphabet) for _ in range(24))
    user = User(
        email=email,
        password_hash=hash_password(temporary_password),
        role=payload.role,
        must_change_password=True,
    )
    db.add(user)
    try:
        db.commit()
        db.refresh(user)
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="An account with this email already exists") from None
    return AdminUserCreated(user=UserResponse.model_validate(user), temporary_password=temporary_password)


@app.patch("/api/v1/admin/users/{user_id}/role", response_model=UserResponse)
def update_user_role(
    user_id: str,
    payload: UserRoleUpdate,
    db: DbSession,
    admin: SystemAdmin,
) -> User:
    user = db.get(User, user_id)
    if user is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="User not found")
    if user.id == admin.id and payload.role != "system_admin":
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="You cannot remove your own system administrator role")
    if user.role == "system_admin" and payload.role != "system_admin":
        admin_count = db.scalar(select(func.count()).select_from(User).where(User.role == "system_admin")) or 0
        if admin_count <= 1:
            raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="At least one system administrator must remain")
    user.role = payload.role
    db.commit()
    db.refresh(user)
    return user


def device_status(db: Session, device: Device) -> str:
    report = db.scalar(
        select(TheftReport)
        .where(TheftReport.device_id == device.id)
        .order_by(TheftReport.created_at.desc())
        .limit(1)
    )
    if report is None:
        return "clear"
    if report.status == "confirmed":
        return "reported_stolen"
    if report.status == "recovered":
        return "recovered"
    if report.status == "under_review":
        return "under_review"
    return "clear"


@app.get("/api/v1/devices", response_model=list[DeviceResponse])
def list_devices(db: DbSession, user: OwnerUser) -> list[DeviceResponse]:
    devices = db.scalars(select(Device).where(Device.owner_id == user.id).order_by(Device.created_at.desc())).all()
    return [
        DeviceResponse(
            id=device.id,
            identifier=device.identifier,
            label=device.label,
            created_at=device.created_at,
            status=device_status(db, device),
        )
        for device in devices
    ]


@app.post("/api/v1/devices", response_model=DeviceResponse, status_code=status.HTTP_201_CREATED)
def register_device(payload: DeviceCreate, db: DbSession, user: OwnerUser) -> DeviceResponse:
    identifier = payload.identifier.strip().upper()
    device = Device(owner_id=user.id, identifier=identifier, label=payload.label.strip())
    db.add(device)
    try:
        db.commit()
        db.refresh(device)
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This device is already registered") from None
    return DeviceResponse(
        id=device.id,
        identifier=device.identifier,
        label=device.label,
        created_at=device.created_at,
        status="clear",
    )


@app.post(
    "/api/v1/devices/{device_id}/reports",
    response_model=ReportResponse,
    status_code=status.HTTP_201_CREATED,
)
def submit_theft_report(
    device_id: str,
    payload: TheftReportCreate,
    db: DbSession,
    user: OwnerUser,
) -> ReportResponse:
    device = db.scalar(select(Device).where(Device.id == device_id, Device.owner_id == user.id))
    if device is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Device not found")
    active_report = db.scalar(
        select(TheftReport).where(
            TheftReport.device_id == device.id,
            TheftReport.status.in_(("under_review", "confirmed")),
        )
    )
    if active_report is not None:
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This device already has an active report")

    report = TheftReport(
        device_id=device.id,
        reporter_id=user.id,
        details=payload.details.strip(),
        status="under_review",
    )
    db.add(report)
    db.commit()
    db.refresh(report)
    return ReportResponse(
        id=report.id,
        device_id=device.id,
        identifier=device.identifier,
        label=device.label,
        details=report.details,
        status=report.status,
        created_at=report.created_at,
        reviewed_at=report.reviewed_at,
    )


@app.post("/api/v1/admin/devices", response_model=DeviceResponse, status_code=status.HTTP_201_CREATED)
def register_device_for_owner(
    payload: AdminDeviceCreate,
    db: DbSession,
    _registrar: DeviceRegistrar,
) -> DeviceResponse:
    owner = db.scalar(select(User).where(User.email == str(payload.owner_email).lower(), User.role == "owner"))
    if owner is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Owner account not found")
    device = Device(
        owner_id=owner.id,
        identifier=payload.identifier.strip().upper(),
        label=payload.label.strip(),
    )
    db.add(device)
    try:
        db.commit()
        db.refresh(device)
    except IntegrityError:
        db.rollback()
        raise HTTPException(status_code=status.HTTP_409_CONFLICT, detail="This device is already registered") from None
    return DeviceResponse(
        id=device.id,
        identifier=device.identifier,
        label=device.label,
        created_at=device.created_at,
        status="clear",
    )


@app.post("/api/v1/devices/check", response_model=DeviceCheckResponse)
def check_device(payload: DeviceCheckRequest, db: DbSession) -> DeviceCheckResponse:
    identifier = payload.identifier.strip().upper()
    device = db.scalar(select(Device).where(Device.identifier == identifier))
    report = None
    if device is not None:
        report = db.scalar(
            select(TheftReport)
            .where(TheftReport.device_id == device.id)
            .order_by(TheftReport.created_at.desc())
            .limit(1)
        )

    public_status = "clear"
    if report is not None and report.status == "confirmed":
        public_status = "reported_stolen"
    elif report is not None and report.status == "recovered":
        public_status = "recovered"
    return DeviceCheckResponse(status=public_status, checked_at=datetime.now(timezone.utc))


@app.get("/api/v1/admin/reports", response_model=list[ReportResponse])
def list_reports(
    db: DbSession,
    _reader: ReportReader,
    report_status: str = "under_review",
) -> list[ReportResponse]:
    if report_status not in {"under_review", "confirmed", "rejected", "recovered"}:
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_ENTITY, detail="Invalid report status")
    reports = db.scalars(
        select(TheftReport)
        .where(TheftReport.status == report_status)
        .order_by(TheftReport.created_at.asc())
    ).all()
    return [
        ReportResponse(
            id=report.id,
            device_id=report.device_id,
            identifier=report.device.identifier,
            label=report.device.label,
            details=report.details,
            status=report.status,
            created_at=report.created_at,
            reviewed_at=report.reviewed_at,
        )
        for report in reports
    ]


@app.patch("/api/v1/admin/reports/{report_id}", response_model=ReportResponse)
def review_report(
    report_id: str,
    payload: ReportReviewRequest,
    db: DbSession,
    _reviewer: ReportReviewer,
) -> ReportResponse:
    report = db.get(TheftReport, report_id)
    if report is None:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Report not found")

    allowed_transitions = {
        "under_review": {"confirmed", "rejected"},
        "confirmed": {"recovered"},
    }
    if payload.status not in allowed_transitions.get(report.status, set()):
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Cannot change report from {report.status} to {payload.status}",
        )
    report.status = payload.status
    report.reviewed_at = datetime.now(timezone.utc)
    db.commit()
    db.refresh(report)
    return ReportResponse(
        id=report.id,
        device_id=report.device_id,
        identifier=report.device.identifier,
        label=report.device.label,
        details=report.details,
        status=report.status,
        created_at=report.created_at,
        reviewed_at=report.reviewed_at,
    )


if (frontend_dist / "index.html").is_file():
    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_frontend(full_path: str) -> FileResponse:
        if full_path == "api" or full_path.startswith("api/"):
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Not found")

        requested_file = (frontend_dist / full_path).resolve()
        if frontend_dist not in requested_file.parents or not requested_file.is_file():
            requested_file = frontend_dist / "index.html"
        return FileResponse(requested_file)

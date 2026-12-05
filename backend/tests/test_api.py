from app.models import Device, TheftReport, User
from app.config import Settings
from app.security import create_access_token, hash_password


PASSWORD = "a-secure-password-123"


def create_user(db_session, email: str, role: str) -> User:
    user = User(email=email, password_hash=hash_password(PASSWORD), role=role)
    db_session.add(user)
    db_session.commit()
    db_session.refresh(user)
    return user


def login(client, email: str, password: str = PASSWORD) -> str:
    response = client.post("/api/v1/auth/login", json={"email": email, "password": password})
    assert response.status_code == 200
    return response.json()["access_token"]


def auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def test_owner_accounts_are_not_created_or_allowed_to_sign_in(client, db_session):
    legacy_owner = create_user(db_session, "owner@example.com", "owner")
    owner_token = create_access_token(legacy_owner.id)

    assert client.post(
        "/api/v1/auth/register",
        json={"email": "new-owner@example.com", "password": PASSWORD},
    ).status_code == 404
    assert client.post(
        "/api/v1/auth/login",
        json={"email": legacy_owner.email, "password": PASSWORD},
    ).status_code == 403
    assert client.get("/api/v1/auth/me", headers=auth(owner_token)).status_code == 403
    assert client.get("/api/v1/devices", headers=auth(owner_token)).status_code == 404


def test_aiven_postgres_urls_select_psycopg():
    settings = Settings(
        database_url="postgres://sample:placeholder@db.example:13837/defaultdb?sslmode=require",
        jwt_secret_key="test-secret-key-with-at-least-thirty-two-characters",
    )
    assert settings.database_url.startswith("postgresql+psycopg://")
    assert "sslmode=require" in settings.database_url


def test_admin_creates_staff_with_temporary_password(client, db_session):
    admin = create_user(db_session, "admin@example.com", "system_admin")
    admin_token = login(client, admin.email)
    created = client.post(
        "/api/v1/admin/users",
        headers=auth(admin_token),
        json={"email": "reviewer@example.com", "role": "case_reviewer"},
    )
    assert created.status_code == 201
    body = created.json()
    assert body["user"]["role"] == "case_reviewer"
    assert body["user"]["must_change_password"] is True
    assert len(body["temporary_password"]) >= 20
    assert "password_hash" not in body["user"]

    reviewer_login = client.post(
        "/api/v1/auth/login",
        json={"email": "reviewer@example.com", "password": body["temporary_password"]},
    )
    assert reviewer_login.status_code == 200
    reviewer_token = reviewer_login.json()["access_token"]
    assert client.get("/api/v1/admin/reports", headers=auth(reviewer_token)).status_code == 403
    assert client.post(
        "/api/v1/auth/change-password",
        headers=auth(reviewer_token),
        json={"current_password": body["temporary_password"], "new_password": "reviewer-new-secure-password"},
    ).status_code == 200
    assert client.get("/api/v1/admin/reports", headers=auth(reviewer_token)).status_code == 200
    assert client.get("/api/v1/admin/users", headers=auth(reviewer_token)).status_code == 403


def test_registrar_registers_device_contact_without_owner_account(client, db_session):
    registrar = create_user(db_session, "registrar@example.com", "device_registrar")
    registrar_token = login(client, registrar.email)
    registered = client.post(
        "/api/v1/admin/devices",
        headers=auth(registrar_token),
        json={
            "owner_name": "Aline Uwimana",
            "owner_phone": "+250 788 123 456",
            "identifier": "REG123456789",
            "label": "Owner phone",
        },
    )

    assert registered.status_code == 201
    body = registered.json()
    assert body["identifier"] == "REG123456789"
    assert body["owner_name"] == "Aline Uwimana"
    assert body["owner_phone"] == "+250 788 123 456"
    device = db_session.query(Device).filter_by(identifier="REG123456789").one()
    assert device.owner_id is None
    assert db_session.query(User).filter_by(role="owner").count() == 0
    duplicate = client.post(
        "/api/v1/admin/devices",
        headers=auth(registrar_token),
        json={
            "owner_name": "Another Owner",
            "owner_phone": "+250 788 555 555",
            "identifier": "reg123456789",
            "label": "Duplicate phone",
        },
    )
    assert duplicate.status_code == 409


def test_registrar_can_add_contact_details_to_legacy_device(client, db_session):
    legacy_owner = create_user(db_session, "legacy-owner@example.com", "owner")
    legacy_device = Device(
        owner_id=legacy_owner.id,
        identifier="LEGACY123456",
        label="Older phone",
    )
    db_session.add(legacy_device)
    db_session.commit()
    registrar = create_user(db_session, "registrar@example.com", "device_registrar")
    registrar_token = login(client, registrar.email)

    updated = client.post(
        "/api/v1/admin/devices",
        headers=auth(registrar_token),
        json={
            "owner_name": "Aline Uwimana",
            "owner_phone": "+250 788 123 456",
            "identifier": "legacy123456",
            "label": "Updated phone",
        },
    )

    assert updated.status_code == 200
    assert updated.json()["owner_name"] == "Aline Uwimana"
    assert updated.json()["owner_phone"] == "+250 788 123 456"
    db_session.refresh(legacy_device)
    assert legacy_device.owner_id is None


def test_case_intake_review_and_owner_contact_privacy(client, db_session):
    admin = create_user(db_session, "admin@example.com", "system_admin")
    reviewer = create_user(db_session, "reviewer@example.com", "case_reviewer")
    auditor = create_user(db_session, "auditor@example.com", "read_only_auditor")
    registrar = create_user(db_session, "registrar@example.com", "device_registrar")
    admin_token = login(client, admin.email)
    reviewer_token = login(client, reviewer.email)
    auditor_token = login(client, auditor.email)
    registrar_token = login(client, registrar.email)

    registered = client.post(
        "/api/v1/admin/devices",
        headers=auth(registrar_token),
        json={
            "owner_name": "Aline Uwimana",
            "owner_phone": "+250 788 123 456",
            "identifier": "356938035643809",
            "label": "Smartphone",
        },
    )
    assert registered.status_code == 201

    intake = {
        "identifier": "356938035643809",
        "details": "Owner called the branch to report the phone stolen yesterday.",
    }
    report = client.post("/api/v1/admin/reports", headers=auth(reviewer_token), json=intake)
    assert report.status_code == 201
    assert report.json()["owner_phone"] == "+250 788 123 456"
    assert db_session.query(TheftReport).one().reporter_id == reviewer.id

    public_check = client.post("/api/v1/devices/check", json={"identifier": "356938035643809"})
    assert public_check.status_code == 200
    assert public_check.json()["status"] == "clear"
    assert set(public_check.json()) == {"status", "checked_at"}

    reviewer_queue = client.get("/api/v1/admin/reports", headers=auth(reviewer_token))
    assert reviewer_queue.status_code == 200
    assert reviewer_queue.json()[0]["owner_phone"] == "+250 788 123 456"
    auditor_queue = client.get("/api/v1/admin/reports", headers=auth(auditor_token))
    assert auditor_queue.status_code == 200
    assert auditor_queue.json()[0]["owner_phone"] is None
    assert auditor_queue.json()[0]["owner_name"] is None
    assert client.post("/api/v1/admin/reports", headers=auth(auditor_token), json=intake).status_code == 403

    duplicate_report = client.post("/api/v1/admin/reports", headers=auth(admin_token), json=intake)
    assert duplicate_report.status_code == 409
    missing_device = client.post(
        "/api/v1/admin/reports",
        headers=auth(reviewer_token),
        json={"identifier": "NOTREG123456", "details": "A sufficiently detailed report."},
    )
    assert missing_device.status_code == 404

    report_id = report.json()["id"]
    review = client.patch(
        f"/api/v1/admin/reports/{report_id}",
        headers=auth(reviewer_token),
        json={"status": "confirmed"},
    )
    assert review.status_code == 200
    assert review.json()["status"] == "confirmed"
    confirmed_check = client.post("/api/v1/devices/check", json={"identifier": "356938035643809"})
    assert confirmed_check.json()["status"] == "reported_stolen"

    invalid_transition = client.patch(
        f"/api/v1/admin/reports/{report_id}",
        headers=auth(reviewer_token),
        json={"status": "rejected"},
    )
    assert invalid_transition.status_code == 409


def test_staff_roles_restrict_registration_and_report_actions(client, db_session):
    admin = create_user(db_session, "admin@example.com", "system_admin")
    registrar = create_user(db_session, "registrar@example.com", "device_registrar")
    auditor = create_user(db_session, "auditor@example.com", "read_only_auditor")
    admin_token = login(client, admin.email)
    registrar_token = login(client, registrar.email)
    auditor_token = login(client, auditor.email)

    device_body = {
        "owner_name": "Aline Uwimana",
        "owner_phone": "+250 788 123 456",
        "identifier": "REG223456789",
        "label": "Another phone",
    }
    assert client.post("/api/v1/admin/devices", headers=auth(auditor_token), json=device_body).status_code == 403
    assert client.post("/api/v1/admin/devices", headers=auth(admin_token), json=device_body).status_code == 201
    case = client.post(
        "/api/v1/admin/reports",
        headers=auth(registrar_token),
        json={"identifier": "REG223456789", "details": "Owner visited the branch to report this device missing."},
    )
    assert case.status_code == 201
    assert client.get("/api/v1/admin/reports", headers=auth(registrar_token)).status_code == 403
    assert client.get("/api/v1/admin/reports", headers=auth(auditor_token)).status_code == 200
    assert client.patch(
        "/api/v1/admin/reports/missing",
        headers=auth(auditor_token),
        json={"status": "confirmed"},
    ).status_code == 403


def test_system_admin_cannot_demote_last_admin_or_self(client, db_session):
    admin = create_user(db_session, "only-admin@example.com", "system_admin")
    legacy_owner = create_user(db_session, "legacy-owner@example.com", "owner")
    admin_token = login(client, admin.email)

    self_demotion = client.patch(
        f"/api/v1/admin/users/{admin.id}/role",
        headers=auth(admin_token),
        json={"role": "case_reviewer"},
    )
    assert self_demotion.status_code == 409
    assert legacy_owner.email not in {
        user["email"] for user in client.get("/api/v1/admin/users", headers=auth(admin_token)).json()
    }
    legacy_promotion = client.patch(
        f"/api/v1/admin/users/{legacy_owner.id}/role",
        headers=auth(admin_token),
        json={"role": "case_reviewer"},
    )
    assert legacy_promotion.status_code == 409

    second_admin = client.post(
        "/api/v1/admin/users",
        headers=auth(admin_token),
        json={"email": "second-admin@example.com", "role": "system_admin"},
    )
    assert second_admin.status_code == 201
    second = db_session.query(User).filter_by(email="second-admin@example.com").one()
    demote_other = client.patch(
        f"/api/v1/admin/users/{second.id}/role",
        headers=auth(admin_token),
        json={"role": "read_only_auditor"},
    )
    assert demote_other.status_code == 200

from app.models import User
from app.config import Settings


def register(client, email: str = "owner@example.com") -> tuple[dict, str]:
    response = client.post(
        "/api/v1/auth/register",
        json={"email": email, "password": "a-secure-password-123"},
    )
    assert response.status_code == 201
    token = response.json()["access_token"]
    return response.json(), token


def auth(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


def test_register_login_and_duplicate_account(client):
    created, token = register(client)
    assert created["user"]["email"] == "owner@example.com"
    assert created["user"]["role"] == "owner"
    assert "password" not in created["user"]
    assert client.get("/api/v1/auth/me", headers=auth(token)).json()["email"] == "owner@example.com"

    duplicate = client.post(
        "/api/v1/auth/register",
        json={"email": "OWNER@example.com", "password": "a-secure-password-123"},
    )
    assert duplicate.status_code == 409

    login = client.post(
        "/api/v1/auth/login",
        json={"email": "owner@example.com", "password": "a-secure-password-123"},
    )
    assert login.status_code == 200
    assert client.post(
        "/api/v1/auth/login",
        json={"email": "owner@example.com", "password": "wrong-password"},
    ).status_code == 401


def test_aiven_postgres_urls_select_psycopg():
    settings = Settings(
        database_url="postgres://sample:placeholder@db.example:13837/defaultdb?sslmode=require",
        jwt_secret_key="test-secret-key-with-at-least-thirty-two-characters",
    )
    assert settings.database_url.startswith("postgresql+psycopg://")
    assert "sslmode=require" in settings.database_url


def test_owner_report_review_and_privacy_safe_public_check(client, db_session):
    _, owner_token = register(client)
    device = client.post(
        "/api/v1/devices",
        headers=auth(owner_token),
        json={"identifier": "356938035643809", "label": "Personal phone"},
    )
    assert device.status_code == 201
    device_id = device.json()["id"]

    initial_check = client.post("/api/v1/devices/check", json={"identifier": "356938035643809"})
    assert initial_check.status_code == 200
    assert initial_check.json()["status"] == "clear"
    assert set(initial_check.json()) == {"status", "checked_at"}

    report = client.post(
        f"/api/v1/devices/{device_id}/reports",
        headers=auth(owner_token),
        json={"details": "Device was taken from my bag yesterday."},
    )
    assert report.status_code == 201
    assert report.json()["status"] == "under_review"

    under_review_check = client.post("/api/v1/devices/check", json={"identifier": "356938035643809"})
    assert under_review_check.json()["status"] == "clear"
    assert set(under_review_check.json()) == {"status", "checked_at"}

    duplicate_report = client.post(
        f"/api/v1/devices/{device_id}/reports",
        headers=auth(owner_token),
        json={"details": "Another report with enough detail."},
    )
    assert duplicate_report.status_code == 409

    admin_list_for_owner = client.get("/api/v1/admin/reports", headers=auth(owner_token))
    assert admin_list_for_owner.status_code == 403

    _, admin_token = register(client, "admin@example.com")
    admin = db_session.query(User).filter_by(email="admin@example.com").one()
    admin.role = "system_admin"
    db_session.commit()

    assert client.get("/api/v1/admin/reports").status_code == 401
    assert client.get("/api/v1/admin/reports", headers=auth("invalid-token")).status_code == 401

    pending = client.get("/api/v1/admin/reports", headers=auth(admin_token))
    assert pending.status_code == 200
    assert len(pending.json()) == 1
    review = client.patch(
        f"/api/v1/admin/reports/{report.json()['id']}",
        headers=auth(admin_token),
        json={"status": "confirmed"},
    )
    assert review.status_code == 200
    assert review.json()["status"] == "confirmed"

    confirmed_check = client.post("/api/v1/devices/check", json={"identifier": "356938035643809"})
    assert confirmed_check.status_code == 200
    assert confirmed_check.json()["status"] == "reported_stolen"
    assert set(confirmed_check.json()) == {"status", "checked_at"}

    invalid_transition = client.patch(
        f"/api/v1/admin/reports/{report.json()['id']}",
        headers=auth(admin_token),
        json={"status": "rejected"},
    )
    assert invalid_transition.status_code == 409


def test_devices_and_reports_are_owner_scoped(client):
    _, first_token = register(client, "first@example.com")
    _, second_token = register(client, "second@example.com")
    device = client.post(
        "/api/v1/devices",
        headers=auth(first_token),
        json={"identifier": "ABCD1234567", "label": "Laptop"},
    ).json()

    assert client.get("/api/v1/devices", headers=auth(second_token)).json() == []
    not_owner = client.post(
        f"/api/v1/devices/{device['id']}/reports",
        headers=auth(second_token),
        json={"details": "A valid report description."},
    )
    assert not_owner.status_code == 404

    duplicate_identifier = client.post(
        "/api/v1/devices",
        headers=auth(second_token),
        json={"identifier": "abcd1234567", "label": "Same device"},
    )
    assert duplicate_identifier.status_code == 409


def test_system_admin_creates_staff_with_temporary_password(client, db_session):
    _, admin_token = register(client, "system@example.com")
    admin = db_session.query(User).filter_by(email="system@example.com").one()
    admin.role = "system_admin"
    db_session.commit()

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


def test_roles_restrict_report_actions_and_registration(client, db_session):
    _, owner_token = register(client, "owner@example.com")
    owner = db_session.query(User).filter_by(email="owner@example.com").one()

    _, registrar_token = register(client, "registrar@example.com")
    registrar = db_session.query(User).filter_by(email="registrar@example.com").one()
    registrar.role = "device_registrar"

    _, auditor_token = register(client, "auditor@example.com")
    auditor = db_session.query(User).filter_by(email="auditor@example.com").one()
    auditor.role = "read_only_auditor"

    _, reviewer_token = register(client, "reviewer@example.com")
    reviewer = db_session.query(User).filter_by(email="reviewer@example.com").one()
    reviewer.role = "case_reviewer"
    db_session.commit()

    registered = client.post(
        "/api/v1/admin/devices",
        headers=auth(registrar_token),
        json={
            "owner_email": owner.email,
            "identifier": "REG123456789",
            "label": "Owner phone",
        },
    )
    assert registered.status_code == 201
    assert registered.json()["identifier"] == "REG123456789"
    assert client.post(
        "/api/v1/admin/devices",
        headers=auth(auditor_token),
        json={"owner_email": owner.email, "identifier": "REG223456789", "label": "Another phone"},
    ).status_code == 403

    assert client.get("/api/v1/admin/reports", headers=auth(auditor_token)).status_code == 200
    assert client.patch(
        "/api/v1/admin/reports/missing",
        headers=auth(auditor_token),
        json={"status": "confirmed"},
    ).status_code == 403
    assert client.get("/api/v1/admin/reports", headers=auth(reviewer_token)).status_code == 200


def test_system_admin_cannot_demote_last_admin_or_self(client, db_session):
    _, admin_token = register(client, "only-admin@example.com")
    admin = db_session.query(User).filter_by(email="only-admin@example.com").one()
    admin.role = "system_admin"
    db_session.commit()

    self_demotion = client.patch(
        f"/api/v1/admin/users/{admin.id}/role",
        headers=auth(admin_token),
        json={"role": "case_reviewer"},
    )
    assert self_demotion.status_code == 409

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

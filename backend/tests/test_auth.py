from datetime import UTC, datetime, timedelta

import httpx
from jose import jwt
from sqlmodel import Session
from starlette.testclient import TestClient

from src.core.security import hash_password
from src.infrastructure.models.user_model import User
from src.infrastructure.repositories.user_repository import UserRepository

_PASSWORD = "password123"
_REGISTER_URL = "/api/v1/auth/register"
_LOGIN_URL = "/api/v1/auth/login"
_ADMIN_URL = "/api/v1/test-auth/admin-only"
_STAFF_URL = "/api/v1/test-auth/staff-only"
_INVALID_CREDENTIALS = {"detail": "Invalid email or password"}


def _register(
    client: TestClient, email: str = "ada@example.com", **extra: object
) -> httpx.Response:
    payload: dict[str, object] = {
        "full_name": " Ada Lovelace ",
        "email": email,
        "password": _PASSWORD,
    }
    payload.update(extra)
    return client.post(_REGISTER_URL, json=payload)


def test_register_success(client: TestClient, db_session: Session) -> None:
    response = _register(client, email="Ada@Example.com")

    assert response.status_code == 201
    body = response.json()
    assert set(body) == {"id", "full_name", "email", "role", "is_active", "created_at"}
    assert body["full_name"] == "Ada Lovelace"
    assert body["email"] == "ada@example.com"
    assert body["role"] == "customer"
    assert body["is_active"] is True
    assert "password_hash" not in body

    stored = UserRepository(db_session).get_by_email("ada@example.com")
    assert stored is not None
    assert stored.role == "customer"
    assert stored.password_hash != _PASSWORD
    assert stored.password_hash.startswith("$2")


def test_register_duplicate_email(client: TestClient) -> None:
    assert _register(client, email="dup@example.com").status_code == 201

    duplicate = _register(client, email="DUP@example.com")

    assert duplicate.status_code == 409
    assert duplicate.json()["detail"] == "An account with this email already exists"


def test_register_ignores_role_in_body(client: TestClient, db_session: Session) -> None:
    response = _register(client, email="role@example.com", role="admin")

    assert response.status_code == 201
    assert response.json()["role"] == "customer"
    stored = UserRepository(db_session).get_by_email("role@example.com")
    assert stored is not None
    assert stored.role == "customer"


def test_login_success(client: TestClient) -> None:
    created = _register(client, email="login@example.com")
    assert created.status_code == 201

    response = client.post(
        _LOGIN_URL, json={"email": "Login@Example.com", "password": _PASSWORD}
    )

    assert response.status_code == 200
    body = response.json()
    assert body["token_type"] == "bearer"
    assert "password_hash" not in body
    payload = jwt.decode(
        body["access_token"], "test-only-jwt-secret", algorithms=["HS256"]
    )
    assert payload["sub"] == str(created.json()["id"])
    assert payload["role"] == "customer"
    expires_at = datetime.fromtimestamp(payload["exp"], tz=UTC)
    remaining = expires_at - datetime.now(UTC)
    assert timedelta(hours=1, minutes=50) < remaining <= timedelta(hours=2)


def test_login_failure_uses_the_same_error(client: TestClient) -> None:
    assert _register(client, email="known@example.com").status_code == 201

    unknown = client.post(
        _LOGIN_URL, json={"email": "missing@example.com", "password": _PASSWORD}
    )
    wrong_password = client.post(
        _LOGIN_URL, json={"email": "known@example.com", "password": "wrong-password"}
    )

    assert unknown.status_code == 401
    assert wrong_password.status_code == 401
    assert unknown.json() == wrong_password.json() == _INVALID_CREDENTIALS


def test_login_blocks_inactive_user(client: TestClient, db_session: Session) -> None:
    assert _register(client, email="inactive@example.com").status_code == 201
    user = UserRepository(db_session).get_by_email("inactive@example.com")
    assert user is not None
    user.is_active = False
    UserRepository(db_session).update(user)

    response = client.post(
        _LOGIN_URL, json={"email": "inactive@example.com", "password": _PASSWORD}
    )

    assert response.status_code == 403
    assert response.json()["detail"] == "Account is inactive"


def test_invalid_or_expired_token_is_unauthorized(client: TestClient) -> None:
    expired = jwt.encode(
        {
            "sub": "1",
            "role": "admin",
            "exp": datetime.now(UTC) - timedelta(minutes=5),
        },
        "test-only-jwt-secret",
        algorithm="HS256",
    )

    invalid = client.get(_ADMIN_URL, headers={"Authorization": "Bearer not-a-token"})
    expired_response = client.get(
        _ADMIN_URL, headers={"Authorization": f"Bearer {expired}"}
    )

    assert invalid.status_code == 401
    assert expired_response.status_code == 401
    assert (
        invalid.json()["detail"]
        == expired_response.json()["detail"]
        == "Could not validate credentials"
    )


def test_customer_is_forbidden_on_admin_route(client: TestClient) -> None:
    assert _register(client, email="customer@example.com").status_code == 201
    token = client.post(
        _LOGIN_URL, json={"email": "customer@example.com", "password": _PASSWORD}
    ).json()["access_token"]

    response = client.get(_ADMIN_URL, headers={"Authorization": f"Bearer {token}"})

    assert response.status_code == 403
    assert response.json()["detail"] == "Not enough permissions"


def test_admin_can_open_admin_route(client: TestClient, db_session: Session) -> None:
    UserRepository(db_session).create(
        User(
            full_name="Admin A",
            email="admin@example.com",
            password_hash=hash_password(_PASSWORD),
            role="admin",
            is_active=True,
        )
    )
    token = client.post(
        _LOGIN_URL, json={"email": "admin@example.com", "password": _PASSWORD}
    ).json()["access_token"]

    response = client.get(_ADMIN_URL, headers={"Authorization": f"Bearer {token}"})

    assert response.status_code == 200
    assert response.json() == {"role": "admin"}


def test_login_rate_limit(client: TestClient) -> None:
    for _ in range(5):
        response = client.post(
            _LOGIN_URL,
            json={"email": "limited@example.com", "password": "wrong-password"},
        )
        assert response.status_code == 401

    blocked = client.post(
        _LOGIN_URL, json={"email": "limited@example.com", "password": _PASSWORD}
    )

    assert blocked.status_code == 429
    assert blocked.json()["detail"] == "Too many login attempts. Try again later."


def test_missing_authorization_header_is_unauthorized(client: TestClient) -> None:
    response = client.get(_ADMIN_URL)

    assert response.status_code == 401
    assert response.json()["detail"] == "Could not validate credentials"


def test_employee_can_open_staff_route(
    client: TestClient, db_session: Session
) -> None:
    UserRepository(db_session).create(
        User(
            full_name="Employee A",
            email="employee@example.com",
            password_hash=hash_password(_PASSWORD),
            role="employee",
            is_active=True,
        )
    )
    token = client.post(
        _LOGIN_URL, json={"email": "employee@example.com", "password": _PASSWORD}
    ).json()["access_token"]

    staff_response = client.get(
        _STAFF_URL, headers={"Authorization": f"Bearer {token}"}
    )
    admin_response = client.get(
        _ADMIN_URL, headers={"Authorization": f"Bearer {token}"}
    )

    assert staff_response.status_code == 200
    assert staff_response.json() == {"role": "employee"}
    assert admin_response.status_code == 403
    assert admin_response.json()["detail"] == "Not enough permissions"


def test_register_validation_errors(client: TestClient) -> None:
    short_password = client.post(
        _REGISTER_URL,
        json={
            "full_name": "Ada Lovelace",
            "email": "short@example.com",
            "password": "short",
        },
    )
    blank_name = client.post(
        _REGISTER_URL,
        json={
            "full_name": "   ",
            "email": "blank@example.com",
            "password": _PASSWORD,
        },
    )

    assert short_password.status_code == 422
    assert blank_name.status_code == 422

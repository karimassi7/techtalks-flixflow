from sqlmodel import Session
from starlette.testclient import TestClient

from src.core.security import hash_password
from src.infrastructure.models.service_model import Service
from src.infrastructure.models.user_model import User
from src.infrastructure.repositories.service_repository import ServiceRepository
from src.infrastructure.repositories.user_repository import UserRepository

_PASSWORD = "password123"
_SERVICES_URL = "/api/v1/services"
_LOGIN_URL = "/api/v1/auth/login"
_REGISTER_URL = "/api/v1/auth/register"


def _admin_headers(client: TestClient, db_session: Session) -> dict[str, str]:
    email = "catalogue-admin@example.com"
    UserRepository(db_session).create(
        User(
            full_name="Catalogue Admin",
            email=email,
            password_hash=hash_password(_PASSWORD),
            role="admin",
            is_active=True,
        )
    )
    response = client.post(_LOGIN_URL, json={"email": email, "password": _PASSWORD})
    assert response.status_code == 200
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def _customer_headers(client: TestClient) -> dict[str, str]:
    email = "catalogue-customer@example.com"
    assert (
        client.post(
            _REGISTER_URL,
            json={
                "full_name": "Catalogue Customer",
                "email": email,
                "password": _PASSWORD,
            },
        ).status_code
        == 201
    )
    response = client.post(_LOGIN_URL, json={"email": email, "password": _PASSWORD})
    assert response.status_code == 200
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def _employee_headers(client: TestClient, db_session: Session) -> dict[str, str]:
    email = "catalogue-employee@example.com"
    UserRepository(db_session).create(
        User(
            full_name="Catalogue Employee",
            email=email,
            password_hash=hash_password(_PASSWORD),
            role="employee",
            is_active=True,
        )
    )
    response = client.post(_LOGIN_URL, json={"email": email, "password": _PASSWORD})
    assert response.status_code == 200
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def _create_service(db_session: Session, **overrides: object) -> Service:
    values: dict[str, object] = {
        "name": "Screen Replacement",
        "category": "Smartphones",
        "description": "Front glass replacement",
        "price_type": "fixed",
        "price": 45,
        "is_active": True,
    }
    values.update(overrides)
    return ServiceRepository(db_session).create(Service(**values))  # type: ignore[arg-type]


def test_public_list_returns_only_active_services(
    client: TestClient, db_session: Session
) -> None:
    active = _create_service(db_session, name="Battery Replacement")
    _create_service(db_session, name="Retired Service", is_active=False)

    response = client.get(_SERVICES_URL)

    assert response.status_code == 200
    body = response.json()
    assert [item["id"] for item in body] == [active.id]
    assert set(body[0]) == {
        "id",
        "name",
        "category",
        "description",
        "price_type",
        "price",
        "is_active",
    }
    assert body[0]["name"] == "Battery Replacement"
    assert body[0]["price"] == 45.0


def test_admin_can_create_service(client: TestClient, db_session: Session) -> None:
    headers = _admin_headers(client, db_session)

    response = client.post(
        _SERVICES_URL,
        json={
            "name": "  Screen Replacement  ",
            "category": "  Smartphones ",
            "description": "  Cracked screen repair  ",
            "price_type": "starting",
            "price": 39.99,
        },
        headers=headers,
    )

    assert response.status_code == 201
    body = response.json()
    assert body["id"] > 0
    assert body["name"] == "Screen Replacement"
    assert body["category"] == "Smartphones"
    assert body["description"] == "Cracked screen repair"
    assert body["price_type"] == "starting"
    assert body["price"] == 39.99
    assert body["is_active"] is True

    stored = ServiceRepository(db_session).get_by_id(body["id"])
    assert stored is not None
    assert stored.price_type == "starting"


def test_create_service_requires_admin(client: TestClient, db_session: Session) -> None:
    payload = {
        "name": "Keyboard Replacement",
        "category": "Laptops",
        "price_type": "fixed",
        "price": 80,
    }

    unauthenticated = client.post(_SERVICES_URL, json=payload)
    assert unauthenticated.status_code == 401

    customer = client.post(
        _SERVICES_URL, json=payload, headers=_customer_headers(client)
    )
    assert customer.status_code == 403


def test_employee_cannot_add_or_update_services(
    client: TestClient, db_session: Session
) -> None:
    headers = _employee_headers(client, db_session)
    service = _create_service(db_session)
    assert service.id is not None

    create = client.post(
        _SERVICES_URL,
        json={
            "name": "Employee Service",
            "category": "Smartphones",
            "price_type": "requires_diagnosis",
        },
        headers=headers,
    )
    update = client.patch(
        f"{_SERVICES_URL}/{service.id}",
        json={"name": "Employee Edit"},
        headers=headers,
    )

    assert create.status_code == 403
    assert update.status_code == 403
    assert (
        create.json()["detail"] == update.json()["detail"] == "Not enough permissions"
    )

    unchanged = ServiceRepository(db_session).get_by_id(service.id)
    assert unchanged is not None
    assert unchanged.name == "Screen Replacement"


def test_create_service_validates_pricing_and_fields(
    client: TestClient, db_session: Session
) -> None:
    headers = _admin_headers(client, db_session)

    missing_price = client.post(
        _SERVICES_URL,
        json={
            "name": "Screen Replacement",
            "category": "Smartphones",
            "price_type": "fixed",
        },
        headers=headers,
    )
    price_on_diagnosis = client.post(
        _SERVICES_URL,
        json={
            "name": "Full Diagnosis",
            "category": "Other Electronics",
            "price_type": "requires_diagnosis",
            "price": 10,
        },
        headers=headers,
    )
    invalid_price_type = client.post(
        _SERVICES_URL,
        json={
            "name": "Full Diagnosis",
            "category": "Other Electronics",
            "price_type": "FREE",
        },
        headers=headers,
    )
    negative_price = client.post(
        _SERVICES_URL,
        json={
            "name": "Screen Replacement",
            "category": "Smartphones",
            "price_type": "fixed",
            "price": -1,
        },
        headers=headers,
    )
    blank_name = client.post(
        _SERVICES_URL,
        json={
            "name": "   ",
            "category": "Smartphones",
            "price_type": "fixed",
            "price": 10,
        },
        headers=headers,
    )

    assert missing_price.status_code == 422
    assert "price is required" in missing_price.json()["detail"]
    assert price_on_diagnosis.status_code == 422
    assert "must be omitted" in price_on_diagnosis.json()["detail"]
    assert invalid_price_type.status_code == 422
    assert negative_price.status_code == 422
    assert blank_name.status_code == 422


def test_admin_can_edit_service_and_deactivate_it(
    client: TestClient, db_session: Session
) -> None:
    headers = _admin_headers(client, db_session)
    created = _create_service(db_session)
    assert created.id is not None

    updated = client.patch(
        f"{_SERVICES_URL}/{created.id}",
        json={"name": "OLED Replacement", "price": 55.5, "is_active": True},
        headers=headers,
    )

    assert updated.status_code == 200
    assert updated.json()["name"] == "OLED Replacement"
    assert updated.json()["price"] == 55.5
    assert updated.json()["is_active"] is True

    deactivated = client.patch(
        f"{_SERVICES_URL}/{created.id}",
        json={"is_active": False},
        headers=headers,
    )
    assert deactivated.status_code == 200
    assert deactivated.json()["is_active"] is False

    public_list = client.get(_SERVICES_URL)
    assert public_list.status_code == 200
    assert [item["id"] for item in public_list.json()] == []


def test_patch_missing_service_returns_404(
    client: TestClient, db_session: Session
) -> None:
    headers = _admin_headers(client, db_session)

    response = client.patch(
        f"{_SERVICES_URL}/999999", json={"name": "Missing"}, headers=headers
    )

    assert response.status_code == 404
    assert response.json()["detail"] == "Service not found"


def test_patch_validates_pricing_against_existing_values(
    client: TestClient, db_session: Session
) -> None:
    headers = _admin_headers(client, db_session)
    service = _create_service(db_session, price_type="fixed", price=45)
    assert service.id is not None

    conflicting = client.patch(
        f"{_SERVICES_URL}/{service.id}",
        json={"price_type": "requires_diagnosis"},
        headers=headers,
    )
    assert conflicting.status_code == 422
    assert "must be omitted" in conflicting.json()["detail"]

    corrected = client.patch(
        f"{_SERVICES_URL}/{service.id}",
        json={"price_type": "requires_diagnosis", "price": None},
        headers=headers,
    )
    assert corrected.status_code == 200
    assert corrected.json()["price_type"] == "requires_diagnosis"
    assert corrected.json()["price"] is None


def test_patch_rejects_null_required_fields(
    client: TestClient, db_session: Session
) -> None:
    headers = _admin_headers(client, db_session)
    service = _create_service(db_session)
    assert service.id is not None

    response = client.patch(
        f"{_SERVICES_URL}/{service.id}",
        json={"name": None, "is_active": None},
        headers=headers,
    )

    assert response.status_code == 422
    assert "cannot be null" in response.json()["detail"]

    unchanged = ServiceRepository(db_session).get_by_id(service.id)
    assert unchanged is not None
    assert unchanged.name == "Screen Replacement"
    assert unchanged.is_active is True

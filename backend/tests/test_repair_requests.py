from sqlmodel import Session
from starlette.testclient import TestClient

from src.core.security import hash_password
from src.infrastructure.models.repair_request_model import RepairRequest
from src.infrastructure.models.service_model import Service
from src.infrastructure.models.status_history_model import StatusHistory
from src.infrastructure.models.user_model import User
from src.infrastructure.repositories.repair_request_repository import (
    RepairRequestRepository,
)
from src.infrastructure.repositories.service_repository import ServiceRepository
from src.infrastructure.repositories.user_repository import UserRepository

_PASSWORD = "password123"
_URL = "/api/v1/repair-requests"
_LOGIN_URL = "/api/v1/auth/login"
_REGISTER_URL = "/api/v1/auth/register"


def _customer(client: TestClient, email: str) -> tuple[dict[str, str], int]:
    created = client.post(
        _REGISTER_URL,
        json={"full_name": "Customer", "email": email, "password": _PASSWORD},
    )
    assert created.status_code == 201
    login = client.post(_LOGIN_URL, json={"email": email, "password": _PASSWORD})
    assert login.status_code == 200
    return (
        {"Authorization": f"Bearer {login.json()['access_token']}"},
        created.json()["id"],
    )


def _staff(
    client: TestClient, db_session: Session, role: str, email: str
) -> tuple[dict[str, str], int]:
    user = UserRepository(db_session).create(
        User(
            full_name=role.title(),
            email=email,
            password_hash=hash_password(_PASSWORD),
            role=role,
            is_active=True,
        )
    )
    login = client.post(_LOGIN_URL, json={"email": email, "password": _PASSWORD})
    assert login.status_code == 200
    assert user.id is not None
    return {"Authorization": f"Bearer {login.json()['access_token']}"}, user.id


def _service(db_session: Session, **overrides: object) -> Service:
    values: dict[str, object] = {
        "name": "Screen Replacement",
        "category": "Smartphones",
        "price_type": "starting",
        "price": 40,
        "is_active": True,
    }
    values.update(overrides)
    return ServiceRepository(db_session).create(Service(**values))  # type: ignore[arg-type]


def _payload(service_id: int, **overrides: object) -> dict[str, object]:
    payload: dict[str, object] = {
        "service_id": service_id,
        "device_type": "smartphone",
        "device_brand": "  Samsung ",
        "device_model": "Galaxy S21",
        "problem_description": "The screen is cracked and touch is not working.",
    }
    payload.update(overrides)
    return payload


def _create(client: TestClient, headers: dict[str, str], service_id: int) -> dict:
    response = client.post(_URL, json=_payload(service_id), headers=headers)
    assert response.status_code == 201
    return response.json()


def test_customer_creates_repair_request(
    client: TestClient, db_session: Session
) -> None:
    headers, customer_id = _customer(client, "a@example.com")
    service = _service(db_session)
    assert service.id is not None

    response = client.post(_URL, json=_payload(service.id), headers=headers)

    assert response.status_code == 201
    body = response.json()
    assert set(body) == {
        "id",
        "reference_number",
        "customer_id",
        "service_id",
        "device_type",
        "device_brand",
        "device_model",
        "problem_description",
        "current_status",
        "status_updated_at",
        "created_at",
    }
    assert body["customer_id"] == customer_id
    assert body["service_id"] == service.id
    assert body["device_brand"] == "Samsung"
    assert body["current_status"] == "received"
    assert body["reference_number"].startswith("FX-")


def test_reference_numbers_are_unique(client: TestClient, db_session: Session) -> None:
    headers, _ = _customer(client, "a@example.com")
    service = _service(db_session)
    assert service.id is not None

    first = _create(client, headers, service.id)
    second = _create(client, headers, service.id)

    assert first["reference_number"] != second["reference_number"]


def test_create_ignores_customer_id_and_status_in_body(
    client: TestClient, db_session: Session
) -> None:
    headers, customer_id = _customer(client, "a@example.com")
    service = _service(db_session)
    assert service.id is not None

    response = client.post(
        _URL,
        json=_payload(service.id, customer_id=999999, current_status="delivered"),
        headers=headers,
    )

    assert response.status_code == 201
    assert response.json()["customer_id"] == customer_id
    assert response.json()["current_status"] == "received"


def test_create_validation_errors_create_no_record(
    client: TestClient, db_session: Session
) -> None:
    headers, _ = _customer(client, "a@example.com")
    service = _service(db_session)
    assert service.id is not None
    missing = _payload(service.id)
    del missing["problem_description"]

    bad_payloads = [
        missing,
        _payload(service.id, problem_description="too short"),
        _payload(service.id, problem_description="x" * 1001),
        _payload(service.id, device_brand="   "),
        _payload(service.id, device_type="toaster"),
    ]
    for payload in bad_payloads:
        assert client.post(_URL, json=payload, headers=headers).status_code == 422

    assert RepairRequestRepository(db_session).list_requests(
        status=None, limit=10, offset=0
    ) == []


def test_create_unknown_service_returns_404(
    client: TestClient, db_session: Session
) -> None:
    headers, _ = _customer(client, "a@example.com")

    response = client.post(_URL, json=_payload(999999), headers=headers)

    assert response.status_code == 404
    assert response.json()["detail"] == "Service not found"


def test_create_inactive_service_returns_409(
    client: TestClient, db_session: Session
) -> None:
    headers, _ = _customer(client, "a@example.com")
    service = _service(db_session, is_active=False)
    assert service.id is not None

    response = client.post(_URL, json=_payload(service.id), headers=headers)

    assert response.status_code == 409
    assert response.json()["detail"] == "Service is not active"


def test_create_requires_customer_role(
    client: TestClient, db_session: Session
) -> None:
    service = _service(db_session)
    assert service.id is not None
    payload = _payload(service.id)

    assert client.post(_URL, json=payload).status_code == 401
    for role in ("employee", "admin"):
        headers, _ = _staff(client, db_session, role, f"{role}@example.com")
        assert client.post(_URL, json=payload, headers=headers).status_code == 403


def test_owner_can_view_request_with_status_history(
    client: TestClient, db_session: Session
) -> None:
    headers, _ = _customer(client, "a@example.com")
    _, staff_id = _staff(client, db_session, "employee", "emp@example.com")
    service = _service(db_session)
    assert service.id is not None
    created = _create(client, headers, service.id)

    empty = client.get(f"{_URL}/{created['id']}", headers=headers)
    assert empty.status_code == 200
    assert empty.json()["status_history"] == []

    db_session.add(
        StatusHistory(
            repair_request_id=created["id"],
            changed_by_id=staff_id,
            old_status="received",
            new_status="diagnosis",
        )
    )
    db_session.flush()

    response = client.get(f"{_URL}/{created['id']}", headers=headers)

    assert response.status_code == 200
    body = response.json()
    assert body["reference_number"] == created["reference_number"]
    assert len(body["status_history"]) == 1
    entry = body["status_history"][0]
    assert entry["old_status"] == "received"
    assert entry["new_status"] == "diagnosis"
    assert entry["changed_by_id"] == staff_id
    assert entry["changed_at"]


def test_other_customer_gets_404(client: TestClient, db_session: Session) -> None:
    owner_headers, _ = _customer(client, "a@example.com")
    other_headers, _ = _customer(client, "b@example.com")
    service = _service(db_session)
    assert service.id is not None
    created = _create(client, owner_headers, service.id)

    response = client.get(f"{_URL}/{created['id']}", headers=other_headers)

    assert response.status_code == 404
    assert response.json()["detail"] == "Repair request not found"
    missing = client.get(f"{_URL}/999999", headers=other_headers)
    assert missing.status_code == 404
    assert missing.json() == response.json()


def test_view_requires_authentication(client: TestClient) -> None:
    assert client.get(f"{_URL}/1").status_code == 401


def test_staff_can_view_any_request(client: TestClient, db_session: Session) -> None:
    headers, _ = _customer(client, "a@example.com")
    service = _service(db_session)
    assert service.id is not None
    created = _create(client, headers, service.id)

    for role in ("employee", "admin"):
        staff_headers, _ = _staff(client, db_session, role, f"{role}@example.com")
        response = client.get(f"{_URL}/{created['id']}", headers=staff_headers)
        assert response.status_code == 200
        assert response.json()["id"] == created["id"]


def test_staff_can_list_and_filter_requests(
    client: TestClient, db_session: Session
) -> None:
    headers, _ = _customer(client, "a@example.com")
    staff_headers, _ = _staff(client, db_session, "admin", "admin@example.com")
    service = _service(db_session)
    assert service.id is not None
    first = _create(client, headers, service.id)
    second = _create(client, headers, service.id)
    stored = RepairRequestRepository(db_session).get_by_id(second["id"])
    assert isinstance(stored, RepairRequest)
    stored.current_status = "diagnosis"
    RepairRequestRepository(db_session)._session.flush()

    everything = client.get(_URL, headers=staff_headers)
    received = client.get(_URL, params={"status": "received"}, headers=staff_headers)
    paged = client.get(_URL, params={"limit": 1}, headers=staff_headers)
    invalid = client.get(_URL, params={"status": "nope"}, headers=staff_headers)

    assert everything.status_code == 200
    assert {item["id"] for item in everything.json()} == {first["id"], second["id"]}
    assert [item["id"] for item in received.json()] == [first["id"]]
    assert len(paged.json()) == 1
    assert invalid.status_code == 422


def test_customer_cannot_list_requests(client: TestClient) -> None:
    headers, _ = _customer(client, "a@example.com")

    assert client.get(_URL).status_code == 401
    assert client.get(_URL, headers=headers).status_code == 403

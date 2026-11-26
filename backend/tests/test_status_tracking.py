from typing import cast

from sqlmodel import Session
from starlette.testclient import TestClient

from src.core.security import hash_password
from src.infrastructure.models.repair_request_model import RepairRequest
from src.infrastructure.models.service_model import Service
from src.infrastructure.models.user_model import User
from src.infrastructure.repositories.repair_request_repository import (
    RepairRequestRepository,
)
from src.infrastructure.repositories.service_repository import ServiceRepository
from src.infrastructure.repositories.status_history_repository import (
    StatusHistoryRepository,
)
from src.infrastructure.repositories.user_repository import UserRepository

_PASSWORD = "password123"


def _create_user(
    db_session: Session,
    *,
    email: str,
    full_name: str,
    role: str = "customer",
) -> User:
    return UserRepository(db_session).create(
        User(
            full_name=full_name,
            email=email,
            password_hash=hash_password(_PASSWORD),
            role=role,
            is_active=True,
        )
    )


def _login_headers(client: TestClient, email: str) -> dict[str, str]:
    response = client.post(
        "/api/v1/auth/login", json={"email": email, "password": _PASSWORD}
    )
    assert response.status_code == 200
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def _create_request(
    db_session: Session, *, customer_id: int, service_id: int
) -> RepairRequest:
    return RepairRequestRepository(db_session).create(
        RepairRequest(
            customer_id=customer_id,
            service_id=service_id,
            device_type="Laptop",
            device_brand="Lenovo",
            device_model="ThinkPad X1",
            problem_description="The laptop will not power on after a battery swap.",
        )
    )


def _context(
    client: TestClient, db_session: Session
) -> tuple[RepairRequest, dict[str, str], dict[str, str]]:
    customer = _create_user(
        db_session,
        email="status-owner@example.com",
        full_name="Status Owner",
    )
    admin = _create_user(
        db_session,
        email="status-admin@example.com",
        full_name="Status Admin",
        role="admin",
    )
    service = ServiceRepository(db_session).create(
        Service(
            name="Laptop Repair",
            category="Laptops",
            description="Laptop diagnostics and repair",
            price_type="requires_diagnosis",
            price=None,
            is_active=True,
        )
    )
    request = _create_request(
        db_session,
        customer_id=customer.id,  # type: ignore[arg-type]
        service_id=service.id,  # type: ignore[arg-type]
    )
    return (
        request,
        _login_headers(client, customer.email),
        _login_headers(client, admin.email),
    )


def test_admin_can_post_free_text_status_and_public_tracking_returns_timeline(
    client: TestClient, db_session: Session
) -> None:
    request, _, admin_headers = _context(client, db_session)

    response = client.post(
        f"/api/v1/repair-requests/{request.id}/status",
        json={"status": "Waiting for spare part", "note": "Supplier ETA Friday"},
        headers=admin_headers,
    )
    assert response.status_code == 200, response.text
    body = response.json()

    assert body["reference_number"] == request.reference_number
    assert body["current_status"] == "Waiting for spare part"
    assert body["device_type"] == "Laptop"
    assert len(body["statuses"]) == 1
    assert body["statuses"][0]["status"] == "Waiting for spare part"
    assert body["statuses"][0]["note"] == "Supplier ETA Friday"

    tracked = client.get(f"/api/v1/repair-requests/track/{request.reference_number}")
    assert tracked.status_code == 200, tracked.text
    assert tracked.json() == body

    history = StatusHistoryRepository(db_session).list_by_request(
        request.id  # type: ignore[arg-type]
    )
    assert history[0].old_status == "received"
    assert history[0].new_status == "Waiting for spare part"
    assert history[0].remarks == "Supplier ETA Friday"


def test_admin_can_repeat_the_same_status(
    client: TestClient, db_session: Session
) -> None:
    request, _, admin_headers = _context(client, db_session)
    payload = {"status": "Customer notified"}

    first = client.post(
        f"/api/v1/repair-requests/{request.id}/status",
        json=payload,
        headers=admin_headers,
    )
    second = client.post(
        f"/api/v1/repair-requests/{request.id}/status",
        json=payload,
        headers=admin_headers,
    )
    assert first.status_code == 200, first.text
    assert second.status_code == 200, second.text
    assert len(second.json()["statuses"]) == 2
    assert [entry["status"] for entry in second.json()["statuses"]] == [
        "Customer notified",
        "Customer notified",
    ]


def test_status_timeline_is_ordered_and_note_is_optional(
    client: TestClient, db_session: Session
) -> None:
    request, _, admin_headers = _context(client, db_session)

    for status, note in [
        ("Device received at counter", "   "),
        ("Technician is diagnosing", None),
    ]:
        response = client.post(
            f"/api/v1/repair-requests/{request.id}/status",
            json={"status": status, "note": note},
            headers=admin_headers,
        )
        assert response.status_code == 200, response.text

    tracked = client.get(f"/api/v1/repair-requests/track/{request.reference_number}")
    assert tracked.status_code == 200
    body = tracked.json()
    assert body["current_status"] == "Technician is diagnosing"
    assert [entry["status"] for entry in body["statuses"]] == [
        "Device received at counter",
        "Technician is diagnosing",
    ]
    assert all(entry["note"] is None for entry in body["statuses"])


def test_only_admin_can_post_status(client: TestClient, db_session: Session) -> None:
    request, customer_headers, _ = _context(client, db_session)

    customer_response = client.post(
        f"/api/v1/repair-requests/{request.id}/status",
        json={"status": "Arbitrary customer status"},
        headers=customer_headers,
    )
    assert customer_response.status_code == 403

    anonymous_response = client.post(
        f"/api/v1/repair-requests/{request.id}/status",
        json={"status": "Anonymous status"},
    )
    assert anonymous_response.status_code in (401, 403)


def test_tracking_accepts_lowercase_and_padded_reference(
    client: TestClient, db_session: Session
) -> None:
    request, _, _ = _context(client, db_session)
    loose_reference = f"  {cast(str, request.reference_number).lower()}  "

    response = client.get(f"/api/v1/repair-requests/track/{loose_reference}")
    assert response.status_code == 200, response.text
    assert response.json()["reference_number"] == request.reference_number


def test_tracking_unknown_reference_returns_404(
    client: TestClient, db_session: Session
) -> None:
    _context(client, db_session)

    response = client.get("/api/v1/repair-requests/track/FX-2099-9999")
    assert response.status_code == 404


def test_post_status_for_unknown_request_returns_404(
    client: TestClient, db_session: Session
) -> None:
    _, _, admin_headers = _context(client, db_session)

    response = client.post(
        "/api/v1/repair-requests/999999/status",
        json={"status": "Any status"},
        headers=admin_headers,
    )
    assert response.status_code == 404


def test_status_validation_rejects_empty_and_overlong_values(
    client: TestClient, db_session: Session
) -> None:
    request, _, admin_headers = _context(client, db_session)

    empty = client.post(
        f"/api/v1/repair-requests/{request.id}/status",
        json={"status": "   "},
        headers=admin_headers,
    )
    assert empty.status_code == 422

    too_long = client.post(
        f"/api/v1/repair-requests/{request.id}/status",
        json={"status": "x" * 101},
        headers=admin_headers,
    )
    assert too_long.status_code == 422

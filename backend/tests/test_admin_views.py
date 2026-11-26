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
from src.infrastructure.repositories.user_repository import UserRepository

_PASSWORD = "password123"


def _create_user(
    db_session: Session, email: str, full_name: str, role: str = "customer"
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
    db_session: Session, *, customer_id: int, service_id: int, status: str = "received"
) -> RepairRequest:
    return RepairRequestRepository(db_session).create(
        RepairRequest(
            customer_id=customer_id,
            service_id=service_id,
            device_type="Laptop",
            device_brand="Lenovo",
            device_model="ThinkPad X1",
            problem_description="The laptop does not power on after a battery change.",
            current_status=status,
        )
    )


def _setup(
    client: TestClient, db_session: Session
) -> tuple[dict[str, str], dict[str, str], User, User]:
    admin = _create_user(
        db_session, "admin-views@example.com", "Admin Views", role="admin"
    )
    customer_one = _create_user(
        db_session, "admin-view-one@example.com", "First Customer"
    )
    customer_two = _create_user(
        db_session, "admin-view-two@example.com", "Second Customer"
    )
    service = ServiceRepository(db_session).create(
        Service(
            name="Battery Replacement",
            category="Laptops",
            description="Battery diagnostics and replacement",
            price_type="fixed",
            price=80,
            is_active=True,
        )
    )
    for customer in (customer_one, customer_two):
        _create_request(
            db_session,
            customer_id=customer.id,  # type: ignore[arg-type]
            service_id=service.id,  # type: ignore[arg-type]
        )
    return (
        _login_headers(client, admin.email),
        _login_headers(client, customer_one.email),
        customer_one,
        customer_two,
    )


def test_admin_lists_requests_with_customer_info_and_pagination(
    client: TestClient, db_session: Session
) -> None:
    admin_headers, customer_headers, customer_one, customer_two = _setup(
        client, db_session
    )

    first_page = client.get(
        "/api/v1/repair-requests?page=1&page_size=1&status=received",
        headers=admin_headers,
    )
    second_page = client.get(
        "/api/v1/repair-requests?page=2&page_size=1&status=received",
        headers=admin_headers,
    )
    filtered = client.get(
        "/api/v1/repair-requests?status=diagnosis", headers=admin_headers
    )
    forbidden = client.get("/api/v1/repair-requests", headers=customer_headers)

    assert first_page.status_code == 200
    assert second_page.status_code == 200
    first = first_page.json()
    second = second_page.json()
    assert first["total"] == 2
    assert first["page"] == 1
    assert first["page_size"] == 1
    assert first["total_pages"] == 2
    assert len(first["items"]) == 1
    assert len(second["items"]) == 1
    customer_emails = {
        item["customer"]["email"] for item in first["items"] + second["items"]
    }
    assert customer_emails == {customer_one.email, customer_two.email}
    assert first["items"][0]["current_status"] == "received"
    assert "password_hash" not in first["items"][0]["customer"]
    assert filtered.json()["total"] == 0
    assert forbidden.status_code == 403


def test_admin_lists_customers_with_pagination(
    client: TestClient, db_session: Session
) -> None:
    admin_headers, customer_headers, customer_one, customer_two = _setup(
        client, db_session
    )

    first_page = client.get(
        "/api/v1/users/customers?page=1&page_size=1", headers=admin_headers
    )
    second_page = client.get(
        "/api/v1/users/customers?page=2&page_size=1", headers=admin_headers
    )
    forbidden = client.get("/api/v1/users/customers", headers=customer_headers)

    assert first_page.status_code == 200
    assert second_page.status_code == 200
    first = first_page.json()
    second = second_page.json()
    assert first["total"] == 2
    assert first["total_pages"] == 2
    assert len(first["items"]) == 1
    assert len(second["items"]) == 1
    assert set(first["items"][0]) == {
        "id",
        "full_name",
        "email",
        "is_active",
        "created_at",
    }
    emails = {first["items"][0]["email"], second["items"][0]["email"]}
    assert emails == {customer_one.email, customer_two.email}
    assert forbidden.status_code == 403


def test_admin_list_pagination_rejects_invalid_values(
    client: TestClient, db_session: Session
) -> None:
    admin_headers, _, _, _ = _setup(client, db_session)

    zero_page = client.get("/api/v1/repair-requests?page=0", headers=admin_headers)
    oversized = client.get(
        "/api/v1/users/customers?page_size=101", headers=admin_headers
    )

    assert zero_page.status_code == 422
    assert oversized.status_code == 422

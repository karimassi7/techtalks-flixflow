from sqlmodel import Session
from starlette.testclient import TestClient

from src.core.security import hash_password
from src.infrastructure.models.quotation_model import Quotation
from src.infrastructure.models.repair_request_model import RepairRequest
from src.infrastructure.models.service_model import Service
from src.infrastructure.models.user_model import User
from src.infrastructure.repositories.quotation_repository import QuotationRepository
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


def _create_service(db_session: Session) -> Service:
    return ServiceRepository(db_session).create(
        Service(
            name="Screen Replacement",
            category="Smartphones",
            description="Display repair",
            price_type="starting",
            price=40,
            is_active=True,
        )
    )


def _create_request(
    db_session: Session,
    *,
    customer_id: int,
    service_id: int,
    status: str = "received",
) -> RepairRequest:
    return RepairRequestRepository(db_session).create(
        RepairRequest(
            customer_id=customer_id,
            service_id=service_id,
            device_type="Smartphone",
            device_brand="Samsung",
            device_model="Galaxy S23",
            problem_description="The screen is cracked and touch input stopped working.",
            current_status=status,
        )
    )


def _context(
    client: TestClient, db_session: Session
) -> tuple[User, User, dict[str, str], dict[str, str], RepairRequest]:
    customer = _create_user(
        db_session, email="quote-owner@example.com", full_name="Quote Owner"
    )
    admin = _create_user(
        db_session,
        email="quote-admin@example.com",
        full_name="Quote Admin",
        role="admin",
    )
    service = _create_service(db_session)
    request = _create_request(
        db_session,
        customer_id=customer.id,  # type: ignore[arg-type]
        service_id=service.id,  # type: ignore[arg-type]
    )
    return (
        customer,
        admin,
        _login_headers(client, customer.email),
        _login_headers(client, admin.email),
        request,
    )


def _issue(
    client: TestClient,
    request_id: int,
    admin_headers: dict[str, str],
    *,
    diagnosis: str = "Cracked display and digitizer.",
    amount: float = 45.00,
) -> dict[str, object]:
    response = client.post(
        f"/api/v1/repair-requests/{request_id}/quotation",
        json={
            "diagnosis": diagnosis,
            "estimated_cost": amount,
            "notes": "Screen replacement is required.",
        },
        headers=admin_headers,
    )
    assert response.status_code == 201, response.text
    return response.json()


def test_admin_can_start_diagnosis_and_history_is_recorded(
    client: TestClient, db_session: Session
) -> None:
    _, admin, customer_headers, admin_headers, request = _context(client, db_session)

    response = client.post(
        f"/api/v1/repair-requests/{request.id}/diagnosis", headers=admin_headers
    )
    customer_response = client.post(
        f"/api/v1/repair-requests/{request.id}/diagnosis", headers=customer_headers
    )

    assert response.status_code == 200
    assert response.json()["current_status"] == "diagnosis"
    assert customer_response.status_code == 403
    history = StatusHistoryRepository(db_session).list_by_request(request.id)  # type: ignore[arg-type]
    assert [(entry.old_status, entry.new_status) for entry in history] == [
        ("received", "diagnosis")
    ]
    assert history[0].changed_by_id == admin.id


def test_issue_quotation_creates_pending_revision_and_status_history(
    client: TestClient, db_session: Session
) -> None:
    _, admin, _, admin_headers, request = _context(client, db_session)

    body = _issue(client, request.id, admin_headers)  # type: ignore[arg-type]

    assert body["repair_request_id"] == request.id
    assert body["issued_by_id"] == admin.id
    assert body["revision_no"] == 1
    assert body["decision"] == "pending"
    assert body["estimated_cost"] == 45.0
    assert body["current_status"] == "awaiting_quote_approval"
    quotations = QuotationRepository(db_session).list_by_request(request.id)  # type: ignore[arg-type]
    assert len(quotations) == 1
    assert quotations[0].diagnosis == "Cracked display and digitizer."
    history = StatusHistoryRepository(db_session).list_by_request(request.id)  # type: ignore[arg-type]
    assert [(entry.old_status, entry.new_status) for entry in history] == [
        ("received", "diagnosis"),
        ("diagnosis", "awaiting_quote_approval"),
    ]


def test_customer_can_approve_own_quotation(
    client: TestClient, db_session: Session
) -> None:
    customer, _, customer_headers, admin_headers, request = _context(client, db_session)
    quotation = _issue(client, request.id, admin_headers)  # type: ignore[arg-type]

    response = client.post(
        f"/api/v1/quotations/{quotation['id']}/decision",
        json={"decision": "approved"},
        headers=customer_headers,
    )

    assert response.status_code == 200
    body = response.json()
    assert body["decision"] == "approved"
    assert body["decided_by_id"] == customer.id
    assert body["current_status"] == "quotation_approved"
    updated = RepairRequestRepository(db_session).get_by_id(request.id)  # type: ignore[arg-type]
    assert updated is not None
    assert updated.current_status == "quotation_approved"


def test_admin_can_decide_quotation(client: TestClient, db_session: Session) -> None:
    _, admin, _, admin_headers, request = _context(client, db_session)
    quotation = _issue(client, request.id, admin_headers)  # type: ignore[arg-type]

    response = client.post(
        f"/api/v1/quotations/{quotation['id']}/decision",
        json={"decision": "rejected"},
        headers=admin_headers,
    )

    assert response.status_code == 200
    assert response.json()["decision"] == "rejected"
    assert response.json()["decided_by_id"] == admin.id
    assert response.json()["current_status"] == "quotation_rejected"


def test_rejected_quotation_can_be_revised_and_old_revision_is_preserved(
    client: TestClient, db_session: Session
) -> None:
    _, _, customer_headers, admin_headers, request = _context(client, db_session)
    first = _issue(client, request.id, admin_headers)  # type: ignore[arg-type]

    reject = client.post(
        f"/api/v1/quotations/{first['id']}/decision",
        json={"decision": "rejected"},
        headers=customer_headers,
    )
    assert reject.status_code == 200

    revised = _issue(
        client,
        request.id,  # type: ignore[arg-type]
        admin_headers,
        diagnosis="Display replacement plus digitizer calibration.",
        amount=60.00,
    )

    assert revised["revision_no"] == 2
    assert revised["decision"] == "pending"
    assert revised["estimated_cost"] == 60.0
    assert revised["current_status"] == "awaiting_quote_approval"
    quotations = QuotationRepository(db_session).list_by_request(request.id)  # type: ignore[arg-type]
    assert [item.revision_no for item in quotations] == [1, 2]
    assert [item.decision for item in quotations] == ["rejected", "pending"]
    assert quotations[0].amount != quotations[1].amount


def test_cannot_issue_another_quotation_while_one_is_active(
    client: TestClient, db_session: Session
) -> None:
    _, _, _, admin_headers, request = _context(client, db_session)
    _issue(client, request.id, admin_headers)  # type: ignore[arg-type]

    duplicate = client.post(
        f"/api/v1/repair-requests/{request.id}/quotation",
        json={"diagnosis": "Another diagnosis.", "estimated_cost": 99.00},
        headers=admin_headers,
    )

    assert duplicate.status_code == 409
    assert duplicate.json()["detail"] == "An active quotation already exists"
    quotations = QuotationRepository(db_session).list_by_request(request.id)  # type: ignore[arg-type]
    assert len(quotations) == 1


def test_customer_cannot_decide_another_customers_quotation(
    client: TestClient, db_session: Session
) -> None:
    _, _, _, admin_headers, request = _context(client, db_session)
    quotation = _issue(client, request.id, admin_headers)  # type: ignore[arg-type]
    other = _create_user(
        db_session, email="quote-other@example.com", full_name="Other Customer"
    )
    other_headers = _login_headers(client, other.email)

    response = client.post(
        f"/api/v1/quotations/{quotation['id']}/decision",
        json={"decision": "approved"},
        headers=other_headers,
    )

    assert response.status_code == 404
    assert response.json() == {"detail": "Not found"}


def test_already_decided_quotation_cannot_be_decided_again(
    client: TestClient, db_session: Session
) -> None:
    _, _, customer_headers, admin_headers, request = _context(client, db_session)
    quotation = _issue(client, request.id, admin_headers)  # type: ignore[arg-type]
    client.post(
        f"/api/v1/quotations/{quotation['id']}/decision",
        json={"decision": "approved"},
        headers=customer_headers,
    )

    response = client.post(
        f"/api/v1/quotations/{quotation['id']}/decision",
        json={"decision": "rejected"},
        headers=admin_headers,
    )

    assert response.status_code == 409
    assert response.json()["detail"] == "Quotation has already been decided"
    updated = RepairRequestRepository(db_session).get_by_id(request.id)  # type: ignore[arg-type]
    assert updated is not None
    assert updated.current_status == "quotation_approved"


def test_employee_cannot_use_admin_quotation_routes(
    client: TestClient, db_session: Session
) -> None:
    _, _, _, _, request = _context(client, db_session)
    employee = _create_user(
        db_session,
        email="quote-employee@example.com",
        full_name="MVP Employee",
        role="employee",
    )
    employee_headers = _login_headers(client, employee.email)

    diagnosis = client.post(
        f"/api/v1/repair-requests/{request.id}/diagnosis",
        headers=employee_headers,
    )
    quotation = client.post(
        f"/api/v1/repair-requests/{request.id}/quotation",
        json={"diagnosis": "Employee diagnosis.", "estimated_cost": 10},
        headers=employee_headers,
    )

    assert diagnosis.status_code == 403
    assert quotation.status_code == 403


def test_request_detail_includes_quotations_and_status_history(
    client: TestClient, db_session: Session
) -> None:
    _, _, customer_headers, admin_headers, request = _context(client, db_session)
    _issue(client, request.id, admin_headers)  # type: ignore[arg-type]

    response = client.get(
        f"/api/v1/repair-requests/{request.id}", headers=customer_headers
    )

    assert response.status_code == 200
    body = response.json()
    assert body["ai_analysis"] is None
    assert len(body["quotations"]) == 1
    assert body["quotations"][0]["estimated_cost"] == 45.0
    assert len(body["status_history"]) == 2
    assert body["status_history"][0]["new_status"] == "diagnosis"


def test_quotation_repository_tables_are_populated(
    db_session: Session,
) -> None:
    customer = _create_user(
        db_session, email="repo-check@example.com", full_name="Repo Check"
    )
    service = _create_service(db_session)
    request = _create_request(
        db_session,
        customer_id=customer.id,  # type: ignore[arg-type]
        service_id=service.id,  # type: ignore[arg-type]
    )
    quotation = QuotationRepository(db_session).add(
        Quotation(
            repair_request_id=request.id,  # type: ignore[arg-type]
            issued_by_id=customer.id,  # type: ignore[arg-type]
            revision_no=1,
            diagnosis="Direct repository diagnosis.",
            amount=12.50,
            decision="pending",
        )
    )
    db_session.commit()

    assert quotation.id is not None
    assert QuotationRepository(db_session).get_latest_revision(request.id) == 1  # type: ignore[arg-type]
    assert QuotationRepository(db_session).get_active_by_request(request.id) is not None  # type: ignore[arg-type]
    assert StatusHistoryRepository(db_session).list_by_request(request.id) == []  # type: ignore[arg-type]

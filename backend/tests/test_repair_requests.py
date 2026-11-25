from collections.abc import Generator

import pytest
from sqlmodel import Session, select
from starlette.testclient import TestClient

from main import app
from src.application.service_interfaces.ai_provider_interface import (
    AIProviderError,
    AIProviderInterface,
)
from src.core.security import hash_password
from src.infrastructure.models.repair_request_model import RepairRequest
from src.infrastructure.models.service_model import Service
from src.infrastructure.models.user_model import User
from src.infrastructure.repositories.ai_analysis_repository import AIAnalysisRepository
from src.infrastructure.repositories.repair_request_repository import (
    RepairRequestRepository,
)
from src.infrastructure.repositories.service_repository import ServiceRepository
from src.infrastructure.repositories.user_repository import UserRepository
from src.representation.controllers.repair_request_controller import (
    get_ai_provider,
    get_session_factory,
)

_REQUESTS_URL = "/api/v1/repair-requests"
_PASSWORD = "password123"
_SUGGESTION = "Check the screen connector and display cable before replacing the panel."


class FakeAIProvider(AIProviderInterface):
    def __init__(self) -> None:
        self.prompts: list[str] = []
        self.should_fail = False

    def analyze(self, prompt: str) -> str:
        self.prompts.append(prompt)
        if self.should_fail:
            raise AIProviderError("simulated provider failure")
        return _SUGGESTION


@pytest.fixture
def fake_provider() -> FakeAIProvider:
    return FakeAIProvider()


@pytest.fixture(autouse=True)
def _wire_background_dependencies(
    db_session: Session, fake_provider: FakeAIProvider
) -> Generator[None, None, None]:
    connection = db_session.get_bind()

    def factory() -> Session:
        return Session(bind=connection, join_transaction_mode="create_savepoint")

    app.dependency_overrides[get_session_factory] = lambda: factory
    app.dependency_overrides[get_ai_provider] = lambda: fake_provider
    yield
    app.dependency_overrides.pop(get_session_factory, None)
    app.dependency_overrides.pop(get_ai_provider, None)


def _customer_headers(client: TestClient, email: str) -> dict[str, str]:
    assert (
        client.post(
            "/api/v1/auth/register",
            json={"full_name": "Test Customer", "email": email, "password": _PASSWORD},
        ).status_code
        == 201
    )
    return _login_headers(client, email)


def _staff_headers(
    client: TestClient, db_session: Session, role: str
) -> dict[str, str]:
    email = f"catalogue-{role}@example.com"
    UserRepository(db_session).create(
        User(
            full_name=f"Test {role.title()}",
            email=email,
            password_hash=hash_password(_PASSWORD),
            role=role,
            is_active=True,
        )
    )
    return _login_headers(client, email)


def _login_headers(client: TestClient, email: str) -> dict[str, str]:
    response = client.post(
        "/api/v1/auth/login", json={"email": email, "password": _PASSWORD}
    )
    assert response.status_code == 200
    return {"Authorization": f"Bearer {response.json()['access_token']}"}


def _create_service(db_session: Session, **overrides: object) -> Service:
    values: dict[str, object] = {
        "name": "Smartphone Screen Replacement",
        "category": "Smartphones",
        "description": "Front glass and digitizer replacement",
        "price_type": "starting",
        "price": 40,
        "is_active": True,
    }
    values.update(overrides)
    return ServiceRepository(db_session).create(Service(**values))  # type: ignore[arg-type]


def _payload(service_id: int) -> dict[str, object]:
    return {
        "service_id": service_id,
        "device_type": "Smartphone",
        "device_brand": "Samsung",
        "device_model": "Galaxy S23",
        "problem_description": "The screen is cracked and touch input stopped working.",
    }


def test_submit_request_creates_analysis_from_service_info(
    client: TestClient, db_session: Session, fake_provider: FakeAIProvider
) -> None:
    service = _create_service(db_session)
    assert service.id is not None
    headers = _customer_headers(client, "owner@example.com")

    response = client.post(_REQUESTS_URL, json=_payload(service.id), headers=headers)

    assert response.status_code == 201
    body = response.json()
    assert set(body) == {
        "id",
        "reference_number",
        "service_id",
        "current_status",
        "created_at",
        "ai_analysis_status",
    }
    assert body["reference_number"].startswith("FX-2026-")
    assert body["service_id"] == service.id
    assert body["current_status"] == "received"
    assert body["ai_analysis_status"] == "pending"

    created = RepairRequestRepository(db_session).get_by_id(body["id"])
    assert created is not None
    assert created.customer_id is not None
    analysis = AIAnalysisRepository(db_session).get_by_request_id(body["id"])
    assert analysis is not None
    assert analysis.analysis_status == "completed"
    assert analysis.suggestion == _SUGGESTION

    assert len(fake_provider.prompts) == 1
    prompt = fake_provider.prompts[0]
    assert service.name in prompt
    assert service.category in prompt
    assert "Galaxy S23" in prompt
    assert "touch input stopped working" in prompt


def test_ai_failure_keeps_request_and_marks_analysis_failed(
    client: TestClient, db_session: Session, fake_provider: FakeAIProvider
) -> None:
    fake_provider.should_fail = True
    service = _create_service(db_session)
    assert service.id is not None
    headers = _customer_headers(client, "failure@example.com")

    response = client.post(_REQUESTS_URL, json=_payload(service.id), headers=headers)

    assert response.status_code == 201
    assert response.json()["ai_analysis_status"] == "pending"
    created = RepairRequestRepository(db_session).get_by_id(response.json()["id"])
    assert created is not None
    analysis = AIAnalysisRepository(db_session).get_by_request_id(created.id)  # type: ignore[arg-type]
    assert analysis is not None
    assert analysis.analysis_status == "failed"
    assert analysis.suggestion is None


def test_submit_requires_existing_active_service(
    client: TestClient, db_session: Session
) -> None:
    headers = _customer_headers(client, "service-check@example.com")
    inactive = _create_service(db_session, name="Retired Service", is_active=False)
    assert inactive.id is not None

    missing = client.post(_REQUESTS_URL, json=_payload(999999), headers=headers)
    disabled = client.post(_REQUESTS_URL, json=_payload(inactive.id), headers=headers)

    assert missing.status_code == 404
    assert missing.json()["detail"] == "Service not found"
    assert disabled.status_code == 409
    assert disabled.json()["detail"] == "Service is inactive"
    assert db_session.exec(select(RepairRequest)).all() == []


def test_only_customers_can_submit_requests(
    client: TestClient, db_session: Session
) -> None:
    service = _create_service(db_session)
    assert service.id is not None

    unauthenticated = client.post(_REQUESTS_URL, json=_payload(service.id))
    admin = client.post(
        _REQUESTS_URL,
        json=_payload(service.id),
        headers=_staff_headers(client, db_session, "admin"),
    )
    employee = client.post(
        _REQUESTS_URL,
        json=_payload(service.id),
        headers=_staff_headers(client, db_session, "employee"),
    )

    assert unauthenticated.status_code == 401
    assert admin.status_code == 403
    assert employee.status_code == 403


def test_submit_validates_device_information(
    client: TestClient, db_session: Session
) -> None:
    service = _create_service(db_session)
    assert service.id is not None
    headers = _customer_headers(client, "validation@example.com")

    short_problem = client.post(
        _REQUESTS_URL,
        json={**_payload(service.id), "problem_description": "broken"},
        headers=headers,
    )
    blank_brand = client.post(
        _REQUESTS_URL,
        json={**_payload(service.id), "device_brand": "   "},
        headers=headers,
    )

    assert short_problem.status_code == 422
    assert blank_brand.status_code == 422
    assert db_session.exec(select(RepairRequest)).all() == []


def test_request_detail_respects_ownership_but_staff_can_view(
    client: TestClient, db_session: Session
) -> None:
    service = _create_service(db_session)
    assert service.id is not None
    owner_headers = _customer_headers(client, "detail-owner@example.com")
    submitted = client.post(
        _REQUESTS_URL, json=_payload(service.id), headers=owner_headers
    )
    assert submitted.status_code == 201
    request_id = submitted.json()["id"]

    owner = client.get(f"{_REQUESTS_URL}/{request_id}", headers=owner_headers)
    other = client.get(
        f"{_REQUESTS_URL}/{request_id}",
        headers=_customer_headers(client, "detail-other@example.com"),
    )
    admin = client.get(
        f"{_REQUESTS_URL}/{request_id}",
        headers=_staff_headers(client, db_session, "admin"),
    )
    employee = client.get(
        f"{_REQUESTS_URL}/{request_id}",
        headers=_staff_headers(client, db_session, "employee"),
    )

    assert other.status_code == 404
    assert other.json() == {"detail": "Not found"}
    for response in (owner, admin, employee):
        assert response.status_code == 200
        body = response.json()
        assert body["id"] == request_id
        assert body["device_brand"] == "Samsung"
        assert body["ai_analysis"]["analysis_status"] == "completed"
        assert body["ai_analysis"]["suggestion"] == _SUGGESTION

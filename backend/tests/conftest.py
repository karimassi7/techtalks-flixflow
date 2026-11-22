import os
from collections.abc import Generator
from pathlib import Path

from src.core.config import normalize_database_url


def _read_env_file(path: Path) -> dict[str, str]:
    if not path.is_file():
        return {}
    values: dict[str, str] = {}
    for line in path.read_text(encoding="utf-8").splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith("#") or "=" not in stripped:
            continue
        key, value = stripped.split("=", 1)
        values[key.strip()] = value.strip().strip('"').strip("'")
    return values


def _configure_test_environment() -> None:
    backend_root = Path(__file__).resolve().parents[1]
    file_values = _read_env_file(backend_root / ".env")
    dev_database_url = os.environ.get("DATABASE_URL") or file_values.get("DATABASE_URL")
    test_database_url = os.environ.get("TEST_DATABASE_URL") or file_values.get(
        "TEST_DATABASE_URL"
    )
    if not test_database_url:
        raise RuntimeError(
            "Set TEST_DATABASE_URL to a PostgreSQL database that is separate from DATABASE_URL."
        )
    if dev_database_url and normalize_database_url(
        test_database_url
    ) == normalize_database_url(dev_database_url):
        raise RuntimeError(
            "TEST_DATABASE_URL must not point at the same database as DATABASE_URL."
        )
    os.environ["DATABASE_URL"] = test_database_url
    os.environ["JWT_SECRET"] = "test-only-jwt-secret"


_configure_test_environment()

from typing import Annotated

import pytest
from fastapi import APIRouter, Depends
from sqlalchemy import text
from sqlalchemy.exc import OperationalError, ProgrammingError
from sqlmodel import Session
from starlette.testclient import TestClient

from src.core.database import engine
from src.core.rate_limit import login_rate_limiter
from src.dependencies.auth import require_roles
from src.infrastructure.models.user_model import User
from src.main import app


def _mount_admin_probe() -> None:
    if getattr(app.state, "admin_probe_mounted", False):
        return

    probe = APIRouter()

    @probe.get("/admin-only")
    def admin_only(
        current_user: Annotated[User, Depends(require_roles("admin"))],
    ) -> dict[str, str]:
        return {"role": current_user.role}

    @probe.get("/staff-only")
    def staff_only(
        current_user: Annotated[User, Depends(require_roles("employee", "admin"))],
    ) -> dict[str, str]:
        return {"role": current_user.role}

    app.include_router(probe, prefix="/api/v1/test-auth")
    app.state.admin_probe_mounted = True


_mount_admin_probe()


@pytest.fixture(scope="session", autouse=True)
def _require_migrated_test_database() -> Generator[None, None, None]:
    try:
        with engine.connect() as connection:
            connection.execute(
                text(
                    "SELECT id, full_name, email, password_hash, role, is_active, created_at FROM users LIMIT 0"
                )
            )
    except OperationalError as exc:
        raise RuntimeError(
            "Could not connect to the TEST_DATABASE_URL database."
        ) from exc
    except ProgrammingError as exc:
        raise RuntimeError(
            "The test database has no users table. Run Alembic against TEST_DATABASE_URL before pytest."
        ) from exc
    yield
    engine.dispose()


@pytest.fixture
def db_session() -> Generator[Session, None, None]:
    connection = engine.connect()
    transaction = connection.begin()
    session = Session(bind=connection, join_transaction_mode="create_savepoint")
    try:
        yield session
    finally:
        session.close()
        if transaction.is_active:
            transaction.rollback()
        connection.close()


@pytest.fixture
def client(db_session: Session) -> Generator[TestClient, None, None]:
    def override_session() -> Generator[Session, None, None]:
        yield db_session

    from src.core.database import get_session

    app.dependency_overrides[get_session] = override_session
    login_rate_limiter.clear()
    with TestClient(app) as test_client:
        yield test_client
    app.dependency_overrides.clear()
    login_rate_limiter.clear()

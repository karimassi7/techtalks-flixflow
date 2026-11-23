from sqlalchemy.exc import IntegrityError
from sqlmodel import Session

from src.application.service_interfaces.auth_service_interface import (
    AuthServiceInterface,
)
from src.core.rate_limit import LoginRateLimiter
from src.core.security import create_access_token, hash_password, verify_password
from src.infrastructure.models.user_model import User
from src.infrastructure.repository_interfaces.user_repository_interface import (
    UserRepositoryInterface,
)

_DUMMY_PASSWORD_HASH = hash_password("not-a-real-password")


class DuplicateEmailError(Exception):
    pass


class InvalidCredentialsError(Exception):
    pass


class InactiveUserError(Exception):
    pass


class RateLimitExceededError(Exception):
    pass


class AuthService(AuthServiceInterface):
    def __init__(
        self,
        users: UserRepositoryInterface,
        rate_limiter: LoginRateLimiter,
        session: Session,
    ) -> None:
        self._users = users
        self._rate_limiter = rate_limiter
        self._session = session

    def register(self, full_name: str, email: str, password: str) -> User:
        normalized_email = email.strip().lower()
        if self._users.get_by_email(normalized_email) is not None:
            raise DuplicateEmailError
        user = User(
            full_name=full_name.strip(),
            email=normalized_email,
            password_hash=hash_password(password),
            role="customer",
            is_active=True,
        )
        try:
            return self._users.create(user)
        except IntegrityError:
            self._session.rollback()
            raise DuplicateEmailError

    def login(self, email: str, password: str) -> str:
        normalized_email = email.strip().lower()
        if self._rate_limiter.is_limited(normalized_email):
            raise RateLimitExceededError

        user = self._users.get_by_email(normalized_email)
        password_matches = self._password_matches(user, password)
        if user is None or not password_matches:
            self._rate_limiter.record_failure(normalized_email)
            raise InvalidCredentialsError
        if not user.is_active:
            raise InactiveUserError

        self._rate_limiter.reset(normalized_email)
        if user.id is None:
            raise InvalidCredentialsError
        return create_access_token(user_id=user.id, role=user.role)

    def _password_matches(self, user: User | None, password: str) -> bool:
        if user is None:
            verify_password(password, _DUMMY_PASSWORD_HASH)
            return False
        return verify_password(password, user.password_hash)

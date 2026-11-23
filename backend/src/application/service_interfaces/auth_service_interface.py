from abc import ABC, abstractmethod

from src.infrastructure.models.user_model import User


class AuthServiceInterface(ABC):
    """Contract for the authentication service."""

    @abstractmethod
    def register(self, full_name: str, email: str, password: str) -> User:
        """Register a new user and return the persisted user."""
        raise NotImplementedError

    @abstractmethod
    def login(self, email: str, password: str) -> str:
        """Authenticate a user and return an access token."""
        raise NotImplementedError

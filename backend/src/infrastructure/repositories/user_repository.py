from sqlalchemy import func
from sqlmodel import Session, select

from src.infrastructure.models.user_model import User
from src.infrastructure.repository_interfaces.user_repository_interface import (
    UserRepositoryInterface,
)


class UserRepository(UserRepositoryInterface):
    def __init__(self, session: Session):
        self._session = session

    def get_by_id(self, user_id: int) -> User | None:
        return self._session.get(User, user_id)

    def get_by_email(self, email: str) -> User | None:
        statement = select(User).where(User.email == email)
        return self._session.exec(statement).first()

    def list_all(self) -> list[User]:
        return list(self._session.exec(select(User)).all())

    def list_customers(self, page: int, page_size: int) -> tuple[list[User], int]:
        filters = (User.role == "customer",)
        total = int(
            self._session.exec(
                select(func.count()).select_from(User).where(*filters)
            ).one()
        )
        statement = (
            select(User)
            .where(*filters)
            .order_by(User.created_at.desc(), User.id.desc())
            .offset((page - 1) * page_size)
            .limit(page_size)
        )
        return list(self._session.exec(statement).all()), total

    def create(self, user: User) -> User:
        self._session.add(user)
        self._session.commit()
        self._session.refresh(user)
        return user

    def update(self, user: User) -> User:
        persisted_user = self._session.merge(user)
        self._session.commit()
        self._session.refresh(persisted_user)
        return persisted_user

    def delete(self, user: User) -> None:
        self._session.delete(user)
        self._session.commit()

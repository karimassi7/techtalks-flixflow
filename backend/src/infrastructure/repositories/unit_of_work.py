from sqlmodel import Session

from src.infrastructure.repository_interfaces.unit_of_work_interface import (
    UnitOfWorkInterface,
)


class SQLModelUnitOfWork(UnitOfWorkInterface):
    def __init__(self, session: Session) -> None:
        self._session = session

    def commit(self) -> None:
        self._session.commit()

    def rollback(self) -> None:
        self._session.rollback()

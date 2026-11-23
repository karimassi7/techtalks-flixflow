from sqlmodel import Session, select

from src.infrastructure.models.service_model import Service
from src.infrastructure.repository_interfaces.service_repository_interface import (
    ServiceRepositoryInterface,
)


class ServiceRepository(ServiceRepositoryInterface):
    def __init__(self, session: Session):
        self._session = session

    def list_active(self) -> list[Service]:
        statement = (
            select(Service)
            .where(Service.is_active.is_(True))
            .order_by(Service.category, Service.name, Service.id)
        )
        return list(self._session.exec(statement).all())

    def get_by_id(self, service_id: int) -> Service | None:
        return self._session.get(Service, service_id)

    def create(self, service: Service) -> Service:
        self._session.add(service)
        self._session.commit()
        self._session.refresh(service)
        return service

    def update(self, service: Service) -> Service:
        persisted_service = self._session.merge(service)
        self._session.commit()
        self._session.refresh(persisted_service)
        return persisted_service

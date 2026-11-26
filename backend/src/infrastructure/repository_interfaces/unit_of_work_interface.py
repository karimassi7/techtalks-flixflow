from abc import ABC, abstractmethod


class UnitOfWorkInterface(ABC):
    """Contract for committing or rolling back a group of repository writes."""

    @abstractmethod
    def commit(self) -> None:
        raise NotImplementedError

    @abstractmethod
    def rollback(self) -> None:
        raise NotImplementedError

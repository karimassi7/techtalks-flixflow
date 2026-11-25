from collections.abc import Generator

from sqlmodel import Session, create_engine

from src.core.config import get_settings

engine = create_engine(get_settings().database_url, pool_pre_ping=True)


def make_session() -> Session:
    return Session(engine)


def get_session() -> Generator[Session, None, None]:
    with make_session() as session:
        yield session

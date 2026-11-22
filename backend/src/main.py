from fastapi import FastAPI

from src.controllers.auth_controller import router as auth_router


def create_app() -> FastAPI:
    application = FastAPI(title="FixFlow")
    application.include_router(auth_router, prefix="/api/v1")
    return application


app = create_app()

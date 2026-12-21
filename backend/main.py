
import os

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from src.core.config import get_settings
from src.representation.controllers.admin_controller import router as admin_router
from src.representation.controllers.auth_controller import router as auth_router
from src.representation.controllers.catalogue_controller import (
    router as catalogue_router,
)
from src.representation.controllers.quotation_controller import (
    router as quotation_router,
)
from src.representation.controllers.repair_request_controller import (
    router as repair_request_router,
)
from src.representation.controllers.status_controller import router as status_router


def create_app() -> FastAPI:
    application = FastAPI(title="FixFlow")
    settings = get_settings()

    application.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origin_list,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @application.get("/")
    def root():
        return {
            "message": "Welcome to FixFlow API",
            "status": "running",
            "docs": "/docs",
        }

    @application.get("/health", tags=["health"])
    def health_check() -> dict[str, str]:
        return {"status": "ok"}

    application.include_router(auth_router, prefix="/api/v1")
    application.include_router(catalogue_router, prefix="/api/v1")
    application.include_router(status_router, prefix="/api/v1")
    application.include_router(repair_request_router, prefix="/api/v1")
    application.include_router(quotation_router, prefix="/api/v1")
    application.include_router(admin_router, prefix="/api/v1")

    return application


app = create_app()


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=int(os.getenv("PORT", "8000")))


from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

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

    # CORS Configuration
    application.add_middleware(
        CORSMiddleware,
        allow_origins=[
            "http://localhost:5173",
            "https://fixflow-bo7d.onrender.com",
        ],
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    # Root Endpoint
    @application.get("/")
    def root():
        return {
            "message": "Welcome to FixFlow API",
            "status": "running",
            "docs": "/docs",
        }

    # API Routers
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

    uvicorn.run(app, host="0.0.0.0", port=8000)
cd C:\Users\Admin\Desktop\FixFlow\backend

git add main.py
git commit -m "Configure CORS for deployed frontend"
git push origin main
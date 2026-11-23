from fastapi import FastAPI

from src.representation.controllers.auth_controller import router as auth_router


def create_app() -> FastAPI:
    application = FastAPI(title="FixFlow")
    application.include_router(auth_router, prefix="/api/v1")
    return application


app = create_app()


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="0.0.0.0", port=8000)

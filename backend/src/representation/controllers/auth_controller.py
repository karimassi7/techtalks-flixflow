from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, status

from src.core.auth import get_auth_service
from src.infrastructure.models.user_model import User
from src.representation.schemas.auth_schema import (
    LoginRequest,
    RegisterRequest,
    TokenResponse,
    UserResponse,
)
from src.application.services.auth_service import (
    AuthService,
    DuplicateEmailError,
    InactiveUserError,
    InvalidCredentialsError,
    RateLimitExceededError,
)

router = APIRouter(prefix="/auth", tags=["auth"])

_INVALID_CREDENTIALS = "Invalid email or password"


@router.post(
    "/register", response_model=UserResponse, status_code=status.HTTP_201_CREATED
)
def register(
    body: RegisterRequest, service: Annotated[AuthService, Depends(get_auth_service)]
) -> UserResponse:
    try:
        user = service.register(
            full_name=body.full_name, email=body.email, password=body.password
        )
    except DuplicateEmailError:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="An account with this email already exists",
        ) from None
    return _user_response(user)


@router.post("/login", response_model=TokenResponse)
def login(
    body: LoginRequest, service: Annotated[AuthService, Depends(get_auth_service)]
) -> TokenResponse:
    try:
        access_token = service.login(email=body.email, password=body.password)
    except RateLimitExceededError:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail="Too many login attempts. Try again later.",
        ) from None
    except InvalidCredentialsError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED, detail=_INVALID_CREDENTIALS
        ) from None
    except InactiveUserError:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN, detail="Account is inactive"
        ) from None
    return TokenResponse(access_token=access_token)


def _user_response(user: User) -> UserResponse:
    if user.id is None:
        raise RuntimeError("Persisted user is missing an id")
    return UserResponse(
        id=user.id,
        full_name=user.full_name,
        email=user.email,
        role=user.role,
        is_active=user.is_active,
        created_at=user.created_at,
    )

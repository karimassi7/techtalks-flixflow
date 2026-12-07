"""Create (or promote) the shop admin account for local development.

Public registration always creates customers, so the first admin has to be
made here. Reads ADMIN_EMAIL, ADMIN_PASSWORD and optionally ADMIN_NAME from
backend/.env (or the environment).

    cd backend
    .\\.venv\\Scripts\\python scripts\\create_admin.py

If the email already exists, the account is promoted to admin and its
password is reset to ADMIN_PASSWORD.
"""

import os
import sys
from pathlib import Path

BACKEND_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_ROOT))

from dotenv import load_dotenv  # noqa: E402
from sqlmodel import Session, create_engine, select  # noqa: E402

from src.core.config import get_settings  # noqa: E402
from src.core.security import hash_password  # noqa: E402
from src.infrastructure.models.user_model import User  # noqa: E402


def main() -> int:
    load_dotenv(BACKEND_ROOT / ".env")
    email = os.getenv("ADMIN_EMAIL", "").strip().lower()
    password = os.getenv("ADMIN_PASSWORD", "")
    name = os.getenv("ADMIN_NAME", "Shop Admin").strip()

    if not email or not password:
        print("Set ADMIN_EMAIL and ADMIN_PASSWORD in backend/.env first.")
        return 1
    if len(password) < 8:
        print("ADMIN_PASSWORD must be at least 8 characters.")
        return 1

    engine = create_engine(get_settings().database_url)
    with Session(engine) as session:
        user = session.exec(select(User).where(User.email == email)).first()
        if user is None:
            user = User(full_name=name, email=email, password_hash=hash_password(password), role="admin")
            session.add(user)
            action = "Created"
        else:
            user.role = "admin"
            user.is_active = True
            user.password_hash = hash_password(password)
            action = "Promoted"
        session.commit()

    print(f"{action} admin account {email}.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())

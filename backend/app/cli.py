import argparse
import getpass

from sqlalchemy import select

from app.database import SessionLocal
from app.models import User
from app.security import hash_password


def create_admin(email: str) -> None:
    password = getpass.getpass("Admin password (12+ characters): ")
    if len(password) < 12:
        raise SystemExit("Admin password must contain at least 12 characters.")

    normalized_email = email.strip().lower()
    with SessionLocal.begin() as db:
        user = db.scalar(select(User).where(User.email == normalized_email))
        if user is None:
            user = User(email=normalized_email, password_hash=hash_password(password), role="system_admin")
            db.add(user)
        else:
            user.role = "system_admin"
    print(f"Administrator access granted to {normalized_email}.")


def reset_password(email: str) -> None:
    password = getpass.getpass("New password (12+ characters): ")
    if len(password) < 12:
        raise SystemExit("Password must contain at least 12 characters.")
    confirm = getpass.getpass("Confirm new password: ")
    if password != confirm:
        raise SystemExit("Passwords do not match.")

    normalized_email = email.strip().lower()
    with SessionLocal.begin() as db:
        user = db.scalar(select(User).where(User.email == normalized_email))
        if user is None:
            raise SystemExit(f"No account found for {normalized_email}.")
        if user.role == "owner":
            raise SystemExit("Legacy device-owner accounts cannot sign in and have no password to reset.")
        user.password_hash = hash_password(password)
        user.must_change_password = False
    print(f"Password reset for {normalized_email}.")


def main() -> None:
    parser = argparse.ArgumentParser(description="Deviguard management commands")
    subparsers = parser.add_subparsers(dest="command", required=True)
    admin_parser = subparsers.add_parser("create-admin", help="create or promote an administrator account")
    admin_parser.add_argument("--email", required=True)
    reset_parser = subparsers.add_parser("reset-password", help="reset an existing staff account's password")
    reset_parser.add_argument("--email", required=True)
    args = parser.parse_args()

    if args.command == "create-admin":
        create_admin(args.email)
    elif args.command == "reset-password":
        reset_password(args.email)


if __name__ == "__main__":
    main()

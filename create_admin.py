
from getpass import getpass

from app import app
from database import db
from models import User
from werkzeug.security import generate_password_hash


with app.app_context():

    print("\n===== JAN NIVARAN SUPER ADMIN SETUP =====\n")

    full_name = input("Admin Name: ").strip()
    mobile = input("Admin Mobile Number: ").strip()
    password = getpass("Create Admin Password: ")
    confirm_password = getpass("Confirm Admin Password: ")

    if not full_name or not mobile or not password:
        print("Error: All fields are required.")
        raise SystemExit

    if not mobile.isdigit() or not 10 <= len(mobile) <= 15:
        print("Error: Invalid mobile number.")
        raise SystemExit

    if len(password) < 12:
        print("Error: Password must contain at least 12 characters.")
        raise SystemExit

    if password != confirm_password:
        print("Error: Passwords do not match.")
        raise SystemExit

    existing_user = User.query.filter_by(mobile=mobile).first()

    if existing_user:
        print("Error: This mobile number is already registered.")
        raise SystemExit

    try:
        admin = User(
            full_name=full_name,
            mobile=mobile,
            email=None,
            password_hash=generate_password_hash(password),
            role="admin"
        )

        db.session.add(admin)
        db.session.commit()

        print("\nSUPER ADMIN CREATED SUCCESSFULLY!")
        print("Admin Name:", admin.full_name)
        print("Admin Mobile:", admin.mobile)
        print("Admin Role:", admin.role)

    except Exception:
        db.session.rollback()
        print("Admin creation failed.")
        raise

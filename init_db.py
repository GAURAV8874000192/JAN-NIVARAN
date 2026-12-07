
from app import app
from database import db
import models

with app.app_context():
    db.create_all()

    print("================================")
    print("JAN NIVARAN DATABASE CREATED")
    print("All 5 tables are ready!")
    print("================================")

"""Run once after replacing models.py and app.py. Safe to re-run."""
from sqlalchemy import inspect, text
from app import app, db
import models  # ensure ComplaintFeedback is registered

with app.app_context():
    # Creates the new complaint_feedback table; existing tables are preserved.
    db.create_all()
    inspector = inspect(db.engine)
    existing = {column["name"] for column in inspector.get_columns("complaints")}
    additions = {
        "source_channel": "VARCHAR(30) NOT NULL DEFAULT 'portal'",
        "source_reference": "VARCHAR(120) NULL",
        "latitude": "DECIMAL(10, 7) NULL",
        "longitude": "DECIMAL(10, 7) NULL",
        "evidence_photo_url": "VARCHAR(500) NULL",
    }
    with db.engine.begin() as connection:
        for column_name, column_sql in additions.items():
            if column_name not in existing:
                connection.execute(text(f"ALTER TABLE complaints ADD COLUMN {column_name} {column_sql}"))
    print("JAN NIVARAN real-time statistics schema is ready.")

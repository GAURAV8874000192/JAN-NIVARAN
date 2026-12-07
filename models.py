from datetime import datetime
from database import db


# 1. Users Table
class User(db.Model):
    __tablename__ = "users"

    id = db.Column(db.Integer, primary_key=True)
    full_name = db.Column(db.String(150), nullable=False)
    email = db.Column(db.String(150), unique=True, nullable=True)
    mobile = db.Column(db.String(15), unique=True, nullable=False)
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(db.String(20), nullable=False, default="citizen")
    created_at = db.Column(db.DateTime, default=datetime.utcnow)


# 2. Departments Table
class Department(db.Model):
    __tablename__ = "departments"

    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(150), unique=True, nullable=False)
    description = db.Column(db.Text, nullable=True)
    is_active = db.Column(db.Boolean, default=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow)


# 3. Officers Table
class Officer(db.Model):
    __tablename__ = "officers"

    id = db.Column(db.Integer, primary_key=True)

    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id"),
        unique=True,
        nullable=False
    )

    department_id = db.Column(
        db.Integer,
        db.ForeignKey("departments.id"),
        nullable=False
    )

    designation = db.Column(db.String(100), nullable=True)
    employee_code = db.Column(db.String(50), unique=True, nullable=False)

    user = db.relationship("User", backref="officer_profile")
    department = db.relationship("Department", backref="officers")


# 4. Complaints Table
class Complaint(db.Model):
    __tablename__ = "complaints"

    id = db.Column(db.Integer, primary_key=True)

    complaint_number = db.Column(
        db.String(40),
        unique=True,
        nullable=False
    )

    citizen_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id"),
        nullable=False
    )

    department_id = db.Column(
        db.Integer,
        db.ForeignKey("departments.id"),
        nullable=False
    )

    assigned_officer_id = db.Column(
        db.Integer,
        db.ForeignKey("officers.id"),
        nullable=True
    )

    subject = db.Column(db.String(250), nullable=False)
    description = db.Column(db.Text, nullable=False)

    state = db.Column(db.String(100), nullable=True)
    district = db.Column(db.String(100), nullable=True)

    # Source and evidence metadata. Citizen-submitted complaints default to portal.
    source_channel = db.Column(db.String(30), nullable=False, default="portal")
    source_reference = db.Column(db.String(120), nullable=True)
    latitude = db.Column(db.Numeric(10, 7), nullable=True)
    longitude = db.Column(db.Numeric(10, 7), nullable=True)
    evidence_photo_url = db.Column(db.String(500), nullable=True)

    status = db.Column(
        db.String(30),
        nullable=False,
        default="Submitted"
    )

    created_at = db.Column(db.DateTime, default=datetime.utcnow)
    updated_at = db.Column(
        db.DateTime,
        default=datetime.utcnow,
        onupdate=datetime.utcnow
    )

    citizen = db.relationship("User", foreign_keys=[citizen_id])
    department = db.relationship("Department")
    assigned_officer = db.relationship("Officer")


# 5. Complaint History Table
class ComplaintHistory(db.Model):
    __tablename__ = "complaint_history"

    id = db.Column(db.Integer, primary_key=True)

    complaint_id = db.Column(
        db.Integer,
        db.ForeignKey("complaints.id"),
        nullable=False
    )

    updated_by = db.Column(
        db.Integer,
        db.ForeignKey("users.id"),
        nullable=True
    )

    old_status = db.Column(db.String(30), nullable=True)
    new_status = db.Column(db.String(30), nullable=False)
    remarks = db.Column(db.Text, nullable=True)

    created_at = db.Column(db.DateTime, default=datetime.utcnow)

    complaint = db.relationship(
        "Complaint",
        backref=db.backref("history", lazy=True)
    )

    updater = db.relationship("User")


# 6. Citizen Feedback Table
class ComplaintFeedback(db.Model):
    __tablename__ = "complaint_feedback"

    id = db.Column(db.Integer, primary_key=True)
    complaint_id = db.Column(
        db.Integer, db.ForeignKey("complaints.id"), unique=True, nullable=False
    )
    citizen_id = db.Column(
        db.Integer, db.ForeignKey("users.id"), nullable=False
    )
    rating = db.Column(db.Integer, nullable=False)
    comments = db.Column(db.Text, nullable=True)
    is_verified = db.Column(db.Boolean, nullable=False, default=False)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)

    complaint = db.relationship("Complaint", backref=db.backref("feedback", uselist=False))
    citizen = db.relationship("User")


# 7. One-time authentication verification tokens (MSG91 OTP verified)
class AuthVerification(db.Model):
    __tablename__ = "auth_verifications"

    id = db.Column(db.Integer, primary_key=True)
    mobile = db.Column(db.String(15), nullable=False, index=True)
    purpose = db.Column(db.String(20), nullable=False)  # register | reset_password
    token_hash = db.Column(db.String(64), unique=True, nullable=False, index=True)
    expires_at = db.Column(db.DateTime, nullable=False)
    consumed_at = db.Column(db.DateTime, nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)


# One-time email password reset links
class PasswordResetToken(db.Model):
    __tablename__ = "password_reset_tokens"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=False, index=True)
    token_hash = db.Column(db.String(64), unique=True, nullable=False, index=True)
    expires_at = db.Column(db.DateTime, nullable=False)
    used_at = db.Column(db.DateTime, nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
    user = db.relationship("User")

# Citizen requests for manual password-reset assistance
class PasswordHelpRequest(db.Model):
    __tablename__ = "password_help_requests"
    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(db.Integer, db.ForeignKey("users.id"), nullable=True, index=True)
    mobile = db.Column(db.String(15), nullable=False, index=True)
    email = db.Column(db.String(150), nullable=True)
    status = db.Column(db.String(20), nullable=False, default="open")
    admin_notes = db.Column(db.Text, nullable=True)
    created_at = db.Column(db.DateTime, default=datetime.utcnow, nullable=False)
    resolved_at = db.Column(db.DateTime, nullable=True)
    user = db.relationship("User")

# Complaint evidence files
class ComplaintDocument(db.Model):
    __tablename__ = "complaint_documents"

    id = db.Column(db.Integer, primary_key=True)

    complaint_id = db.Column(
        db.Integer,
        db.ForeignKey("complaints.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )

    original_name = db.Column(db.String(255), nullable=False)
    stored_name = db.Column(db.String(100), unique=True, nullable=False)
    mime_type = db.Column(db.String(120), nullable=False)
    size_bytes = db.Column(db.BigInteger, nullable=False)

    uploaded_at = db.Column(
        db.DateTime,
        default=datetime.utcnow,
        nullable=False
    )

    complaint = db.relationship(
        "Complaint",
        backref=db.backref(
            "documents",
            lazy=True,
            cascade="all, delete-orphan"
        )
    )

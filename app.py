import os
import uuid
import re
import hashlib
import secrets
import smtplib
from email.message import EmailMessage
from datetime import datetime, timedelta
from functools import wraps
from urllib.request import urlopen
from urllib.error import HTTPError, URLError
import json


from flask import Flask, jsonify, request, session, abort, send_file
from flask_cors import CORS
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
from sqlalchemy import text
from werkzeug.security import generate_password_hash, check_password_hash
from werkzeug.utils import secure_filename

from config import Config
from database import db
from models import User, Department, Officer, Complaint, ComplaintHistory, ComplaintFeedback, PasswordResetToken, PasswordHelpRequest, ComplaintDocument, AuthVerification


app = Flask(__name__)

# ---------------------------------------------------------
# APPLICATION CONFIGURATION
# ---------------------------------------------------------
app.config.from_object(Config)
app.config["MAX_CONTENT_LENGTH"] = 52 * 1024 * 1024  # max 5 x 10 MB plus multipart overhead
UPLOAD_FOLDER = os.path.join(os.path.dirname(os.path.abspath(__file__)), "private_uploads", "complaint_documents")
os.makedirs(UPLOAD_FOLDER, exist_ok=True)
ALLOWED_COMPLAINT_EXTENSIONS = {"pdf", "jpg", "jpeg", "png", "docx", "xlsx"}
MAX_SINGLE_UPLOAD_BYTES = 10 * 1024 * 1024
MAX_COMPLAINT_FILES = 5

def _allowed_complaint_file(filename):
    return "." in filename and filename.rsplit(".", 1)[1].lower() in ALLOWED_COMPLAINT_EXTENSIONS

if not app.config.get("SECRET_KEY"):
    raise RuntimeError("SECRET_KEY is missing. Add a strong SECRET_KEY to backend/.env")

frontend_origins = [x.strip() for x in os.getenv(
    "CORS_ORIGINS", "http://127.0.0.1:5500,http://localhost:5500"
).split(",") if x.strip()]
CORS(app, supports_credentials=True, origins=frontend_origins,
     allow_headers=["Content-Type", "X-CSRF-Token"],
     methods=["GET", "POST", "PATCH", "DELETE", "OPTIONS"])


db.init_app(app)

import models

with app.app_context():
    db.create_all()



# Use Redis in production so rate limits are shared across workers/instances.
rate_storage = os.getenv("RATELIMIT_STORAGE_URI", "memory://")
if os.getenv("APP_ENV", "development").lower() == "production" and rate_storage.startswith("memory://"):
    raise RuntimeError("Production requires Redis: set RATELIMIT_STORAGE_URI=redis://...")
limiter = Limiter(get_remote_address, app=app, storage_uri=rate_storage,
                  default_limits=["300 per day", "60 per hour"],
                  headers_enabled=True)

def _mobile10(value):
    value = re.sub(r"[\s+()-]", "", str(value or ""))
    if value.startswith("91") and len(value) == 12:
        value = value[2:]
    return value if value.isdigit() and len(value) == 10 and value[0] in "6789" else None

def _send_reset_email(recipient, reset_url):
    host = os.getenv("SMTP_HOST", "").strip()
    port = int(os.getenv("SMTP_PORT", "587"))
    username = os.getenv("SMTP_USERNAME", "").strip()
    password = os.getenv("SMTP_PASSWORD", "")
    sender = os.getenv("SMTP_FROM_EMAIL", username).strip()
    if not all([host, username, password, sender]):
        raise RuntimeError("Email service is not configured. Set SMTP settings in backend/.env")
    message = EmailMessage()
    message["Subject"] = "JAN NIVARAN - Password Reset"
    message["From"] = sender
    message["To"] = recipient
    message.set_content(
        "A password reset was requested for your JAN NIVARAN account.\n\n"
        f"Open this secure one-time link within 15 minutes: {reset_url}\n\n"
        "If you did not request this, ignore this email."
    )
    with smtplib.SMTP(host, port, timeout=15) as server:
        server.starttls()
        server.login(username, password)
        server.send_message(message)

@app.before_request
def enforce_csrf_for_unsafe_requests():
    if request.method in ("POST", "PATCH", "PUT", "DELETE"):
        expected = session.get("csrf_token")
        supplied = request.headers.get("X-CSRF-Token", "")
        if not expected or not secrets.compare_digest(expected, supplied):
            return jsonify({"success": False, "message": "Security token missing or expired. Refresh the page and try again."}), 403

@app.route("/api/auth/csrf", methods=["GET"])
def issue_csrf_token():
    if not session.get("csrf_token"):
        session["csrf_token"] = secrets.token_urlsafe(32)
    return jsonify({"success": True, "csrf_token": session["csrf_token"]})


# ---------------------------------------------------------
# HOME API
# ---------------------------------------------------------
@app.route("/", methods=["GET"])
def home():
    return jsonify({
        "success": True,
        "project": "JAN NIVARAN",
        "message": "Backend Server is Running!"
    })


# ---------------------------------------------------------
# HEALTH API
# ---------------------------------------------------------
@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({
        "success": True,
        "status": "Online",
        "backend": "Flask",
        "otp_enabled": False
    })


# ---------------------------------------------------------
# DATABASE HEALTH API
# ---------------------------------------------------------
@app.route("/api/db-health", methods=["GET"])
def database_health():
    try:
        with db.engine.connect() as connection:
            connection.execute(text("SELECT 1"))

        return jsonify({
            "success": True,
            "database": "Connected"
        })

    except Exception:
        app.logger.exception("Database connection failed")
        return jsonify({
            "success": False,
            "message": "Database connection failed"
        }), 500


# ---------------------------------------------------------


# ---------------------------------------------------------
# INDIA POST PINCODE LOOKUP (READ-ONLY PUBLIC POSTAL DATA)
# ---------------------------------------------------------
@app.route("/api/location/pincode/<pin>", methods=["GET"])
def lookup_india_pincode(pin):
    pin = str(pin or "").strip()
    if not pin.isdigit() or len(pin) != 6:
        return jsonify({"success": False, "message": "PIN code must contain exactly 6 digits"}), 400
    try:
        url = f"https://api.postalpincode.in/pincode/{pin}"
        with urlopen(url, timeout=8) as response:
            payload = json.loads(response.read().decode("utf-8"))
        record = payload[0] if isinstance(payload, list) and payload else {}
        offices = record.get("PostOffice") or []
        if str(record.get("Status", "")).lower() != "success" or not offices:
            return jsonify({"success": False, "message": "Valid post office record not found for this PIN code"}), 404
        normalized = []
        for office in offices:
            normalized.append({
                "name": office.get("Name") or "",
                "branch_type": office.get("BranchType") or "",
                "delivery_status": office.get("DeliveryStatus") or "",
                "district": office.get("District") or "",
                "state": office.get("State") or "",
                "taluk": office.get("Taluk") or office.get("SubDistrict") or "",
                "sub_district": office.get("SubDistrict") or office.get("Taluk") or "",
                "block": office.get("Block") or "",
                "village": office.get("Village") or "",
                "locality": office.get("Locality") or "",
                "country": office.get("Country") or "India"
            })
        return jsonify({"success": True, "pincode": pin, "post_offices": normalized, "source": "Postal PIN directory"})
    except (HTTPError, URLError, TimeoutError, ValueError):
        app.logger.exception("PIN code lookup failed")
        return jsonify({"success": False, "message": "Postal directory is temporarily unavailable. Please try again."}), 502

# CITIZEN REGISTRATION WITHOUT OTP
# ---------------------------------------------------------
@app.route("/api/auth/register", methods=["POST"])
@limiter.limit("5 per hour")
def register():
    data = request.get_json(silent=True) or {}
    full_name = str(data.get("full_name", "")).strip()
    mobile = _mobile10(data.get("mobile"))
    email = str(data.get("email", "")).strip().lower()
    password = str(data.get("password", ""))
    if not full_name or not mobile or not email or not password:
        return jsonify({"success": False, "message": "Name, mobile, email and password are required"}), 400
    if len(full_name) > 150 or len(password) < 12 or len(password) > 128:
        return jsonify({"success": False, "message": "Password must contain 12 to 128 characters"}), 400
    if not re.fullmatch(r"[^\s@]+@[^\s@]+\.[^\s@]+", email) or len(email) > 150:
        return jsonify({"success": False, "message": "Enter a valid email address"}), 400
    if User.query.filter_by(mobile=mobile).first():
        return jsonify({"success": False, "message": "This mobile number is already registered. Please login or reset your password."}), 409
    if User.query.filter_by(email=email).first():
        return jsonify({"success": False, "message": "This email address is already registered"}), 409
    try:
        user = User(full_name=full_name, mobile=mobile, email=email,
                    password_hash=generate_password_hash(password), role="citizen")
        db.session.add(user)
        db.session.commit()
        return jsonify({"success": True, "message": "Registration successful. You can now login."}), 201
    except Exception:
        db.session.rollback()
        app.logger.exception("Citizen registration failed")
        return jsonify({"success": False, "message": "Registration failed. Please try again."}), 500


# ---------------------------------------------------------
# FORGOT PASSWORD: EMAIL RESET LINK + ADMIN HELP
# ---------------------------------------------------------
@app.route("/api/auth/password/reset-request", methods=["POST"])
@limiter.limit("3 per 15 minutes")
def request_password_reset():
    data = request.get_json(silent=True) or {}
    mobile = _mobile10(data.get("mobile"))
    email = str(data.get("email", "")).strip().lower()
    if not mobile or not email:
        return jsonify({"success": False, "message": "Registered mobile number and email are required"}), 400
    user = User.query.filter_by(mobile=mobile, email=email, role="citizen").first()
    # Keep the response generic to avoid revealing whether an account exists.
    if user:
        try:
            raw_token = secrets.token_urlsafe(36)
            row = PasswordResetToken(user_id=user.id,
                token_hash=hashlib.sha256(raw_token.encode()).hexdigest(),
                expires_at=datetime.utcnow() + timedelta(minutes=15))
            db.session.add(row)
            db.session.commit()
            base_url = os.getenv("FRONTEND_BASE_URL", "http://127.0.0.1:5500").rstrip("/")
            reset_url = f"{base_url}/?reset_token={raw_token}"
            _send_reset_email(email, reset_url)
        except Exception as exc:
            db.session.rollback()
            app.logger.exception("Password reset email could not be sent")
            return jsonify({"success": False, "message": "Email service is not configured or temporarily unavailable. Use Admin Help."}), 503
    return jsonify({"success": True, "message": "If the registered mobile and email match, a reset link has been sent."})

@app.route("/api/auth/password/reset-confirm", methods=["POST"])
@limiter.limit("5 per hour")
def confirm_password_reset():
    data = request.get_json(silent=True) or {}
    raw_token = str(data.get("token", ""))
    password = str(data.get("new_password", ""))
    if not raw_token or len(password) < 12 or len(password) > 128:
        return jsonify({"success": False, "message": "Valid reset link and a 12-128 character password are required"}), 400
    digest = hashlib.sha256(raw_token.encode()).hexdigest()
    token = PasswordResetToken.query.filter_by(token_hash=digest, used_at=None).first()
    if not token or token.expires_at < datetime.utcnow():
        return jsonify({"success": False, "message": "Reset link is invalid, expired or already used"}), 400
    user = db.session.get(User, token.user_id)
    if not user or user.role != "citizen":
        return jsonify({"success": False, "message": "Citizen account is not active"}), 400
    try:
        user.password_hash = generate_password_hash(password)
        token.used_at = datetime.utcnow()
        db.session.commit()
        session.clear()
        session["csrf_token"] = secrets.token_urlsafe(32)
        return jsonify({"success": True, "message": "Password reset successful. Please login with your new password.", "csrf_token": session["csrf_token"]})
    except Exception:
        db.session.rollback()
        app.logger.exception("Email password reset failed")
        return jsonify({"success": False, "message": "Password reset failed. Please try again."}), 500

@app.route("/api/auth/password/admin-help", methods=["POST"])
@limiter.limit("3 per 15 minutes")
def request_admin_password_help():
    data = request.get_json(silent=True) or {}
    mobile = _mobile10(data.get("mobile"))
    email = str(data.get("email", "")).strip().lower() or None
    if not mobile:
        return jsonify({"success": False, "message": "Registered mobile number is required"}), 400
    user = User.query.filter_by(mobile=mobile, role="citizen").first()
    row = PasswordHelpRequest(user_id=user.id if user else None, mobile=mobile, email=email)
    db.session.add(row)
    db.session.commit()
    return jsonify({"success": True, "message": "Admin help request submitted. Please contact the portal support team if needed."}), 201

# ---------------------------------------------------------
# CITIZEN LOGIN
# ---------------------------------------------------------
@app.route("/api/auth/login", methods=["POST"])
@limiter.limit("5 per 10 minutes")
def login():
    data = request.get_json(silent=True) or {}

    mobile = str(data.get("mobile", "")).strip()
    password = str(data.get("password", ""))
    if len(password) > 128:
        return jsonify({"success": False, "message": "Invalid mobile number or password"}), 401

    user = User.query.filter_by(mobile=mobile).first()

    if not user or not check_password_hash(user.password_hash, password):
        return jsonify({
            "success": False,
            "message": "Invalid mobile number or password"
        }), 401

    if user.role != "citizen":
        return jsonify({
            "success": False,
            "message": "Citizen account required"
        }), 403

    session.clear()
    session.permanent = True
    session["csrf_token"] = secrets.token_urlsafe(32)
    session["user_id"] = user.id
    session["user_role"] = "citizen"

    return jsonify({
        "success": True,
        "message": "Login successful",
        "csrf_token": session["csrf_token"],
        "user": {
            "id": user.id,
            "full_name": user.full_name,
            "mobile": user.mobile,
            "role": user.role
        }
    })


# ---------------------------------------------------------
# CURRENT LOGGED-IN CITIZEN
# ---------------------------------------------------------
@app.route("/api/auth/me", methods=["GET"])
def current_user():
    user_id = session.get("user_id")

    if not user_id:
        return jsonify({
            "success": False,
            "message": "Please login first"
        }), 401

    user = db.session.get(User, user_id)

    if not user:
        session.clear()
        return jsonify({
            "success": False,
            "message": "User not found"
        }), 404

    return jsonify({
        "success": True,
        "user": {
            "id": user.id,
            "full_name": user.full_name,
            "mobile": user.mobile,
            "role": user.role
        }
    })


# ---------------------------------------------------------
# CITIZEN LOGOUT
# ---------------------------------------------------------
@app.route("/api/auth/logout", methods=["POST"])
def logout():
    session.clear()
    session["csrf_token"] = secrets.token_urlsafe(32)

    return jsonify({
        "success": True,
        "message": "Logout successful",
        "csrf_token": session["csrf_token"]
    })


# ---------------------------------------------------------
# DEPARTMENTS API
# ---------------------------------------------------------
@app.route("/api/departments", methods=["GET"])
def get_departments():
    departments = (
        Department.query
        .filter_by(is_active=True)
        .order_by(Department.name)
        .all()
    )

    return jsonify({
        "success": True,
        "departments": [
            {
                "id": item.id,
                "name": item.name
            }
            for item in departments
        ]
    })


# ---------------------------------------------------------
# ADMIN: COMPLETE GOVERNMENT DEPARTMENT CATALOGUE
# ---------------------------------------------------------
@app.route("/api/admin/department-catalog", methods=["GET"])
def admin_department_catalog():
    admin = get_logged_in_admin()
    if not admin:
        return jsonify({"success": False, "message": "Admin login required"}), 403

    departments = (Department.query
                   .filter_by(is_active=True)
                   .order_by(Department.name.asc())
                   .all())
    return jsonify({
        "success": True,
        "departments": [{"id": d.id, "name": d.name} for d in departments]
    })


# ---------------------------------------------------------
# CREATE NEW COMPLAINT
# ---------------------------------------------------------
@app.route("/api/complaints", methods=["POST"])
def create_complaint():
    user_id = session.get("user_id")
    if not user_id or session.get("user_role") != "citizen":
        return jsonify({"success": False, "message": "Citizen login required before submitting a complaint"}), 401

    # Supports multipart/form-data for evidence files and ordinary form fields.
    data = request.form if request.content_type and request.content_type.startswith("multipart/form-data") else (request.get_json(silent=True) or {})
    department_id = data.get("department_id")
    subject = str(data.get("subject", "")).strip()
    description = str(data.get("description", "")).strip()
    state = str(data.get("state", "")).strip()
    district = str(data.get("district", "")).strip()
    files = request.files.getlist("documents") if request.files else []

    if not department_id or not subject or not description:
        return jsonify({"success": False, "message": "Department, subject and description are required"}), 400
    if len(subject) > 250 or len(description) > 20000 or len(state) > 100 or len(district) > 100:
        return jsonify({"success": False, "message": "Please check the length of subject, description, state and district"}), 400
    try:
        department_id = int(department_id)
    except (TypeError, ValueError):
        return jsonify({"success": False, "message": "Invalid department"}), 400
    department = db.session.get(Department, department_id)
    if not department or not department.is_active:
        return jsonify({"success": False, "message": "Selected department is unavailable"}), 400
    files = [f for f in files if f and f.filename]
    if len(files) > MAX_COMPLAINT_FILES:
        return jsonify({"success": False, "message": f"Maximum {MAX_COMPLAINT_FILES} documents can be uploaded"}), 400
    for file in files:
        if not _allowed_complaint_file(file.filename):
            return jsonify({"success": False, "message": "Only PDF, JPG, PNG, DOCX and XLSX files are allowed"}), 400
        file.stream.seek(0, os.SEEK_END)
        size = file.stream.tell()
        file.stream.seek(0)
        if size <= 0 or size > MAX_SINGLE_UPLOAD_BYTES:
            return jsonify({"success": False, "message": "Each document must be smaller than or equal to 10 MB"}), 400

    complaint_number = "JN-" + uuid.uuid4().hex[:12].upper()
    saved_paths = []
    try:
        complaint = Complaint(complaint_number=complaint_number, citizen_id=user_id, department_id=department_id,
                              subject=subject, description=description, state=state or None, district=district or None, status="Submitted")
        db.session.add(complaint)
        db.session.flush()
        for file in files:
            original_name = secure_filename(file.filename)[:255] or "evidence-document"
            extension = original_name.rsplit(".", 1)[1].lower()
            stored_name = f"{uuid.uuid4().hex}.{extension}"
            path = os.path.join(UPLOAD_FOLDER, stored_name)
            file.save(path)
            saved_paths.append(path)
            db.session.add(ComplaintDocument(complaint_id=complaint.id, original_name=original_name, stored_name=stored_name,
                                             mime_type=file.mimetype or "application/octet-stream", size_bytes=os.path.getsize(path)))
        db.session.add(ComplaintHistory(complaint_id=complaint.id, updated_by=user_id, old_status=None, new_status="Submitted",
                                        remarks="Complaint registered successfully"))
        db.session.commit()
        return jsonify({"success": True, "message": "Complaint registered in JAN NIVARAN successfully",
                        "complaint": {"id": complaint.id, "complaint_number": complaint.complaint_number, "subject": complaint.subject,
                                      "department": department.name, "status": complaint.status, "created_at": complaint.created_at.isoformat(),
                                      "documents": [{"id": d.id, "name": d.original_name, "size_bytes": d.size_bytes,
                                                     "download_url": f"/api/complaints/documents/{d.id}"} for d in complaint.documents]}
                        }), 201
    except Exception:
        db.session.rollback()
        for path in saved_paths:
            try: os.remove(path)
            except OSError: pass
        app.logger.exception("Complaint registration or evidence upload failed")
        return jsonify({"success": False, "message": "Complaint could not be submitted. Please try again."}), 500


@app.route("/api/complaints/documents/<int:document_id>", methods=["GET"])
def download_complaint_document(document_id):
    user_id = session.get("user_id")
    if not user_id:
        return jsonify({"success": False, "message": "Login required"}), 401
    document = db.session.get(ComplaintDocument, document_id)
    if not document:
        return jsonify({"success": False, "message": "Document not found"}), 404
    complaint = db.session.get(Complaint, document.complaint_id)
    user = db.session.get(User, user_id)
    allowed = bool(user and (user.role == "admin" or complaint.citizen_id == user_id))
    if user and user.role == "officer":
        officer = Officer.query.filter_by(user_id=user_id).first()
        allowed = bool(officer and (complaint.assigned_officer_id == officer.id or officer.department_id == complaint.department_id))
    if not allowed:
        return jsonify({"success": False, "message": "You are not allowed to access this document"}), 403
    path = os.path.join(UPLOAD_FOLDER, document.stored_name)
    if not os.path.isfile(path):
        return jsonify({"success": False, "message": "Stored document is unavailable"}), 404
    return send_file(path, as_attachment=True, download_name=document.original_name, mimetype=document.mime_type)


# ---------------------------------------------------------
# GET LOGGED-IN CITIZEN'S COMPLAINTS
# ---------------------------------------------------------
@app.route("/api/complaints/my", methods=["GET"])
def my_complaints():
    user_id = session.get("user_id")

    if not user_id:
        return jsonify({
            "success": False,
            "message": "Please login first"
        }), 401

    complaints = (
        Complaint.query
        .filter_by(citizen_id=user_id)
        .order_by(Complaint.created_at.desc())
        .all()
    )

    return jsonify({
        "success": True,
        "complaints": [
            {
                "complaint_number": item.complaint_number,
                "subject": item.subject,
                "department": item.department.name,
                "status": item.status,
                "created_at": item.created_at.isoformat(),
                "documents": [{"id": d.id, "name": d.original_name, "download_url": f"/api/complaints/documents/{d.id}"} for d in item.documents]
            }
            for item in complaints
        ]
    })


# ---------------------------------------------------------
# TRACK A CITIZEN'S OWN COMPLAINT
# ---------------------------------------------------------
@app.route("/api/complaints/track/<complaint_number>", methods=["GET"])
def track_complaint(complaint_number):
    user_id = session.get("user_id")

    if not user_id:
        return jsonify({
            "success": False,
            "message": "Please login first"
        }), 401

    complaint = Complaint.query.filter_by(
        complaint_number=complaint_number,
        citizen_id=user_id
    ).first()

    if not complaint:
        return jsonify({
            "success": False,
            "message": "Complaint not found"
        }), 404

    history = sorted(
        complaint.history,
        key=lambda item: item.created_at
    )

    return jsonify({
        "success": True,
        "complaint": {
            "complaint_number": complaint.complaint_number,
            "subject": complaint.subject,
            "description": complaint.description,
            "department": complaint.department.name,
            "status": complaint.status,
            "state": complaint.state,
            "district": complaint.district,
            "created_at": complaint.created_at.isoformat() if complaint.created_at else None,
            "updated_at": complaint.updated_at.isoformat() if complaint.updated_at else None,
            "documents": [{"id": d.id, "name": d.original_name, "download_url": f"/api/complaints/documents/{d.id}"} for d in complaint.documents],
            "assigned_officer": ({
                "full_name": complaint.assigned_officer.user.full_name,
                "designation": complaint.assigned_officer.designation,
                "employee_code": complaint.assigned_officer.employee_code
            } if complaint.assigned_officer else None),
            "history": [
                {
                    "old_status": entry.old_status,
                    "new_status": entry.new_status,
                    "remarks": entry.remarks,
                    "created_at": entry.created_at.isoformat() if entry.created_at else None
                }
                for entry in history
            ]
        }
    })



# ---------------------------------------------------------
# NATIONAL DASHBOARD: LIVE STATE / UNION TERRITORY ANALYTICS
# Public, read-only aggregate data. Individual citizen details are never exposed.
# ---------------------------------------------------------
INDIA_STATES_AND_UTS = [
    ("Andhra Pradesh", "State"), ("Arunachal Pradesh", "State"),
    ("Assam", "State"), ("Bihar", "State"), ("Chhattisgarh", "State"),
    ("Goa", "State"), ("Gujarat", "State"), ("Haryana", "State"),
    ("Himachal Pradesh", "State"), ("Jharkhand", "State"),
    ("Karnataka", "State"), ("Kerala", "State"), ("Madhya Pradesh", "State"),
    ("Maharashtra", "State"), ("Manipur", "State"), ("Meghalaya", "State"),
    ("Mizoram", "State"), ("Nagaland", "State"), ("Odisha", "State"),
    ("Punjab", "State"), ("Rajasthan", "State"), ("Sikkim", "State"),
    ("Tamil Nadu", "State"), ("Telangana", "State"),
    ("Tripura", "State"), ("Uttar Pradesh", "State"),
    ("Uttarakhand", "State"), ("West Bengal", "State"),
    ("Andaman and Nicobar Islands", "Union Territory"),
    ("Chandigarh", "Union Territory"),
    ("Dadra and Nagar Haveli and Daman and Diu", "Union Territory"),
    ("Delhi", "Union Territory"), ("Jammu and Kashmir", "Union Territory"),
    ("Ladakh", "Union Territory"), ("Lakshadweep", "Union Territory"),
    ("Puducherry", "Union Territory")
]

STATE_NAME_ALIASES = {
    "nct of delhi": "Delhi", "delhi (nct)": "Delhi", "new delhi": "Delhi",
    "orissa": "Odisha", "pondicherry": "Puducherry",
    "dadra and nagar haveli": "Dadra and Nagar Haveli and Daman and Diu",
    "daman and diu": "Dadra and Nagar Haveli and Daman and Diu",
    "andaman & nicobar islands": "Andaman and Nicobar Islands",
    "andaman and nicobar": "Andaman and Nicobar Islands",
    "jammu & kashmir": "Jammu and Kashmir"
}

@app.route("/api/dashboard/national", methods=["GET"])
def national_dashboard():
    try:
        regions = {
            name: {
                "name": name, "type": region_type, "total": 0,
                "pending": 0, "in_progress": 0, "resolved": 0,
                "rejected": 0, "resolution_rate": 0.0
            }
            for name, region_type in INDIA_STATES_AND_UTS
        }
        aliases = {name.casefold(): name for name, _ in INDIA_STATES_AND_UTS}
        aliases.update({alias: canonical for alias, canonical in STATE_NAME_ALIASES.items()})

        rows = db.session.query(Complaint.state, Complaint.status, Complaint.created_at).all()
        unmapped = 0
        for state_value, status_value, _created_at in rows:
            raw_state = (state_value or "").strip().casefold()
            canonical = aliases.get(raw_state)
            if not canonical:
                unmapped += 1
                continue
            item = regions[canonical]
            item["total"] += 1
            status = (status_value or "submitted").strip().casefold().replace("_", " ")
            if status in {"resolved", "closed", "disposed", "completed"}:
                item["resolved"] += 1
            elif status in {"rejected", "declined"}:
                item["rejected"] += 1
            elif status in {"in progress", "under review", "assigned", "escalated", "processing"}:
                item["in_progress"] += 1
            else:
                item["pending"] += 1

        for item in regions.values():
            item["resolution_rate"] = round(
                (item["resolved"] / item["total"] * 100), 1
            ) if item["total"] else 0.0

        region_list = sorted(
            regions.values(),
            key=lambda item: (-item["total"], item["name"].casefold())
        )
        for rank, item in enumerate(region_list, start=1):
            item["rank"] = rank if item["total"] else None

        total = sum(x["total"] for x in region_list)
        resolved = sum(x["resolved"] for x in region_list)
        pending = sum(x["pending"] for x in region_list)
        in_progress = sum(x["in_progress"] for x in region_list)
        rejected = sum(x["rejected"] for x in region_list)

        return jsonify({
            "success": True,
            "source": "JAN NIVARAN MySQL database",
            "region_count": len(region_list),
            "state_count": 28,
            "ut_count": 8,
            "totals": {
                "total": total, "pending": pending,
                "in_progress": in_progress, "resolved": resolved,
                "rejected": rejected,
                "resolution_rate": round(resolved / total * 100, 1) if total else 0.0
            },
            "unmapped_complaints": unmapped,
            "regions": region_list,
            "last_updated": datetime.utcnow().isoformat() + "Z"
        })
    except Exception:
        app.logger.exception("National dashboard data could not be loaded")
        return jsonify({"success": False, "message": "National dashboard data unavailable"}), 500


# ---------------------------------------------------------
# NATIONAL DASHBOARD: DISTRICT-WISE AND DEPARTMENT-WISE ANALYTICS
# Read-only aggregates from JAN NIVARAN MySQL complaint records.
# ---------------------------------------------------------
def _dashboard_status_bucket(status_value):
    status = (status_value or "submitted").strip().casefold().replace("_", " ")
    if status in {"resolved", "closed", "disposed", "completed"}:
        return "resolved"
    if status in {"rejected", "declined"}:
        return "rejected"
    if status in {"in progress", "under review", "assigned", "escalated", "processing"}:
        return "in_progress"
    return "pending"


def _dashboard_empty_counts():
    return {"total": 0, "pending": 0, "in_progress": 0, "resolved": 0, "rejected": 0, "resolution_rate": 0.0}


def _dashboard_finish_counts(item):
    item["resolution_rate"] = round(item["resolved"] / item["total"] * 100, 1) if item["total"] else 0.0
    return item


@app.route("/api/dashboard/districts", methods=["GET"])
def national_dashboard_districts():
    """Return real district aggregates. A state filter is optional."""
    state_filter = str(request.args.get("state", "")).strip()
    try:
        query = db.session.query(Complaint.district, Complaint.status, Complaint.state)
        if state_filter:
            query = query.filter(Complaint.state.ilike(state_filter))
        rows = query.all()
        grouped = {}
        for district_value, status_value, state_value in rows:
            district_name = (district_value or "").strip()
            state_name = (state_value or "").strip()
            if not district_name:
                district_name = "Not specified"
            key = (state_name or "Not specified", district_name)
            item = grouped.setdefault(key, {"state": key[0], "district": key[1], **_dashboard_empty_counts()})
            item["total"] += 1
            item[_dashboard_status_bucket(status_value)] += 1
        districts = [_dashboard_finish_counts(item) for item in grouped.values()]
        districts.sort(key=lambda x: (-x["total"], x["state"].casefold(), x["district"].casefold()))
        for rank, item in enumerate(districts, start=1):
            item["rank"] = rank
        return jsonify({"success": True, "state_filter": state_filter or None, "count": len(districts), "districts": districts, "last_updated": datetime.utcnow().isoformat() + "Z"})
    except Exception:
        app.logger.exception("District dashboard data could not be loaded")
        return jsonify({"success": False, "message": "District dashboard data unavailable"}), 500


@app.route("/api/dashboard/departments", methods=["GET"])
def national_dashboard_departments():
    """Return real department aggregates, including departments with zero complaints."""
    try:
        rows = db.session.query(Department.id, Department.name, Complaint.status).outerjoin(
            Complaint, Complaint.department_id == Department.id
        ).filter(Department.is_active.is_(True)).all()
        grouped = {}
        for department_id, department_name, status_value in rows:
            item = grouped.setdefault(department_id, {"department_id": department_id, "department": department_name, **_dashboard_empty_counts()})
            if status_value is not None:
                item["total"] += 1
                item[_dashboard_status_bucket(status_value)] += 1
        departments = [_dashboard_finish_counts(item) for item in grouped.values()]
        departments.sort(key=lambda x: (-x["total"], x["department"].casefold()))
        for rank, item in enumerate(departments, start=1):
            item["rank"] = rank
        return jsonify({"success": True, "count": len(departments), "departments": departments, "last_updated": datetime.utcnow().isoformat() + "Z"})
    except Exception:
        app.logger.exception("Department dashboard data could not be loaded")
        return jsonify({"success": False, "message": "Department dashboard data unavailable"}), 500

# ---------------------------------------------------------
# ADMIN LOGIN API
# ---------------------------------------------------------
@app.route("/api/admin/login", methods=["POST"])
def admin_login():
    data = request.get_json(silent=True) or {}

    mobile = str(data.get("mobile", "")).strip()
    password = str(data.get("password", ""))

    if not mobile or not password:
        return jsonify({
            "success": False,
            "message": "Mobile and password are required"
        }), 400

    admin = User.query.filter_by(mobile=mobile).first()

    if not admin or not check_password_hash(
        admin.password_hash, password
    ):
        return jsonify({
            "success": False,
            "message": "Invalid login credentials"
        }), 401

    if admin.role != "admin":
        return jsonify({
            "success": False,
            "message": "Admin access denied"
        }), 403

    session.clear()
    session["csrf_token"] = secrets.token_urlsafe(32)
    session["user_id"] = admin.id
    session["user_role"] = "admin"

    return jsonify({
        "success": True,
        "message": "Admin login successful",
        "csrf_token": session["csrf_token"],
        "admin": {
            "id": admin.id,
            "full_name": admin.full_name,
            "mobile": admin.mobile,
            "role": admin.role
        }
    })


# ---------------------------------------------------------
# ADMIN AUTHENTICATION CHECK
# ---------------------------------------------------------
@app.route("/api/admin/me", methods=["GET"])
def admin_me():
    user_id = session.get("user_id")
    user_role = session.get("user_role")

    if not user_id or user_role != "admin":
        return jsonify({
            "success": False,
            "message": "Admin authentication required"
        }), 403

    admin = db.session.get(User, user_id)

    if not admin or admin.role != "admin":
        session.clear()
        return jsonify({
            "success": False,
            "message": "Admin access denied"
        }), 403

    return jsonify({
        "success": True,
        "admin": {
            "id": admin.id,
            "full_name": admin.full_name,
            "mobile": admin.mobile,
            "role": admin.role
        }
    })

# ---------------------------------------------------------
# ADMIN: VIEW ALL COMPLAINTS
# ---------------------------------------------------------
@app.route("/api/admin/complaints", methods=["GET"])
def admin_all_complaints():

    user_id = session.get("user_id")

    if not user_id:
        return jsonify({
            "success": False,
            "message": "Admin login required"
        }), 401

    admin = db.session.get(User, user_id)

    if not admin or admin.role != "admin":
        return jsonify({
            "success": False,
            "message": "Access denied. Admin only."
        }), 403

    # Admin assignment queue: show only complaints that are not assigned yet.
    # Assigned complaints remain in the database and appear in the assigned officer's desk.
    complaints = (
        db.session.query(Complaint, User, Department)
        .join(User, Complaint.citizen_id == User.id)
        .join(Department, Complaint.department_id == Department.id)
        .filter(Complaint.assigned_officer_id.is_(None))
        .order_by(Complaint.created_at.desc())
        .all()
    )

    return jsonify({
        "success": True,
        "total_complaints": len(complaints),
        "unassigned_complaints": len(complaints),
        "complaints": [
            {
                "id": complaint.id,
                "complaint_number": complaint.complaint_number,
                "citizen_name": citizen.full_name,
                "subject": complaint.subject,
                "description": complaint.description,
                "department": department.name,
                "department_id": complaint.department_id,
                "state": complaint.state,
                "district": complaint.district,
                "status": complaint.status,
                "created_at": complaint.created_at.isoformat(),
                "documents": [{"id": d.id, "name": d.original_name, "download_url": f"/api/complaints/documents/{d.id}"} for d in complaint.documents]
            }
            for complaint, citizen, department in complaints
        ]
    })



# ---------------------------------------------------------
# OFFICER DESK: AUTHENTICATION AND WORKFLOW APIs
# ---------------------------------------------------------
def get_logged_in_admin():
    user_id = session.get("user_id")
    if not user_id:
        return None
    user = db.session.get(User, user_id)
    return user if user and user.role == "admin" else None


def get_logged_in_officer():
    user_id = session.get("user_id")
    if not user_id or session.get("user_role") != "officer":
        return None, None
    user = db.session.get(User, user_id)
    if not user or user.role != "officer":
        session.clear()
        return None, None
    officer = Officer.query.filter_by(user_id=user.id).first()
    return user, officer


@app.route("/api/officer/login", methods=["POST"])
def officer_login():
    data = request.get_json(silent=True) or {}
    employee_code = str(data.get("employee_code", "")).strip()
    password = str(data.get("password", ""))

    if not employee_code or not password:
        return jsonify({"success": False, "message": "Employee ID and password are required"}), 400

    officer = Officer.query.filter_by(employee_code=employee_code).first()
    user = officer.user if officer else None

    if not user or user.role != "officer" or not check_password_hash(user.password_hash, password):
        return jsonify({"success": False, "message": "Invalid Officer ID or password"}), 401

    session.clear()
    session["csrf_token"] = secrets.token_urlsafe(32)
    session["user_id"] = user.id
    session["user_role"] = "officer"

    return jsonify({
        "success": True,
        "message": "Officer login successful",
        "csrf_token": session["csrf_token"],
        "officer": {
            "id": officer.id,
            "employee_code": officer.employee_code,
            "full_name": user.full_name,
            "designation": officer.designation,
            "department": officer.department.name
        }
    })


@app.route("/api/officer/me", methods=["GET"])
def officer_me():
    user, officer = get_logged_in_officer()
    if not user or not officer:
        return jsonify({"success": False, "message": "Officer login required"}), 401
    return jsonify({
        "success": True,
        "officer": {
            "id": officer.id,
            "employee_code": officer.employee_code,
            "full_name": user.full_name,
            "mobile": user.mobile,
            "designation": officer.designation,
            "department_id": officer.department_id,
            "department": officer.department.name
        }
    })


@app.route("/api/officer/complaints", methods=["GET"])
def officer_my_complaints():
    user, officer = get_logged_in_officer()
    if not user or not officer:
        return jsonify({"success": False, "message": "Officer login required"}), 401

    rows = (db.session.query(Complaint, User, Department)
            .join(User, Complaint.citizen_id == User.id)
            .join(Department, Complaint.department_id == Department.id)
            .filter(Complaint.assigned_officer_id == officer.id)
            .order_by(Complaint.updated_at.desc())
            .all())

    return jsonify({
        "success": True,
        "total": len(rows),
        "complaints": [{
            "id": c.id,
            "complaint_number": c.complaint_number,
            "citizen_name": citizen.full_name,
            "citizen_mobile": citizen.mobile,
            "subject": c.subject,
            "description": c.description,
            "department": department.name,
            "state": c.state,
            "district": c.district,
            "status": c.status,
            "created_at": c.created_at.isoformat() if c.created_at else None,
            "updated_at": c.updated_at.isoformat() if c.updated_at else None,
            "history": [
                {
                    "old_status": entry.old_status,
                    "new_status": entry.new_status,
                    "remarks": entry.remarks,
                    "created_at": entry.created_at.isoformat() if entry.created_at else None
                }
                for entry in sorted(c.history, key=lambda h: h.created_at or c.created_at)
            ]
        } for c, citizen, department in rows]
    })


@app.route("/api/officer/complaints/<int:complaint_id>/status", methods=["PATCH", "POST"])
def officer_update_complaint_status(complaint_id):
    user, officer = get_logged_in_officer()
    if not user or not officer:
        return jsonify({"success": False, "message": "Officer login required"}), 401

    complaint = Complaint.query.filter_by(id=complaint_id, assigned_officer_id=officer.id).first()
    if not complaint:
        return jsonify({"success": False, "message": "Assigned complaint not found"}), 404

    data = request.get_json(silent=True) or {}
    new_status = str(data.get("status", "")).strip()
    remarks = str(data.get("remarks", "")).strip()
    allowed_statuses = {"In Progress", "Resolved", "Rejected"}

    if new_status not in allowed_statuses:
        return jsonify({"success": False, "message": "Select a valid status"}), 400
    if len(remarks) < 5:
        return jsonify({"success": False, "message": "Please enter remarks (at least 5 characters)"}), 400
    if complaint.status == "Resolved":
        return jsonify({"success": False, "message": "Resolved complaint cannot be changed"}), 409

    old_status = complaint.status
    try:
        complaint.status = new_status
        history = ComplaintHistory(
            complaint_id=complaint.id,
            updated_by=user.id,
            old_status=old_status,
            new_status=new_status,
            remarks=remarks
        )
        db.session.add(history)
        db.session.commit()
        return jsonify({
            "success": True,
            "message": "Complaint status updated successfully",
            "complaint": {
                "complaint_number": complaint.complaint_number,
                "status": complaint.status,
                "updated_at": complaint.updated_at.isoformat() if complaint.updated_at else None
            }
        })
    except Exception:
        db.session.rollback()
        app.logger.exception("Officer complaint update failed")
        return jsonify({"success": False, "message": "Could not update complaint"}), 500


@app.route("/api/officer/logout", methods=["POST"])
def officer_logout():
    if session.get("user_role") != "officer":
        return jsonify({"success": False, "message": "Officer login required"}), 401
    session.clear()
    session["csrf_token"] = secrets.token_urlsafe(32)
    return jsonify({"success": True, "message": "Officer logout successful", "csrf_token": session["csrf_token"]})


# ---------------------------------------------------------
# ADMIN: CREATE AND LIST OFFICERS; ASSIGN COMPLAINTS
# ---------------------------------------------------------
@app.route("/api/admin/officers", methods=["GET", "POST"])
def admin_officers():
    admin = get_logged_in_admin()
    if not admin:
        return jsonify({"success": False, "message": "Admin login required"}), 403

    if request.method == "GET":
        officers = (Officer.query
                    .join(User, Officer.user_id == User.id)
                    .filter(User.role == "officer")
                    .order_by(Officer.id.desc())
                    .all())
        return jsonify({"success": True, "officers": [{
            "id": o.id,
            "employee_code": o.employee_code,
            "full_name": o.user.full_name,
            "mobile": o.user.mobile,
            "designation": o.designation,
            "department_id": o.department_id,
            "department": o.department.name
        } for o in officers]})

    data = request.get_json(silent=True) or {}
    full_name = str(data.get("full_name", "")).strip()
    mobile = str(data.get("mobile", "")).strip()
    email = str(data.get("email", "")).strip().lower() or None
    password = str(data.get("password", ""))
    employee_code = str(data.get("employee_code", "")).strip().upper()
    designation = str(data.get("designation", "")).strip()
    try:
        department_id = int(data.get("department_id"))
    except (TypeError, ValueError):
        department_id = None

    if not all([full_name, mobile, password, employee_code, department_id]):
        return jsonify({"success": False, "message": "Name, mobile, password, Employee ID and department are required"}), 400
    if len(password) < 8:
        return jsonify({"success": False, "message": "Password must contain at least 8 characters"}), 400
    if User.query.filter_by(mobile=mobile).first():
        return jsonify({"success": False, "message": "Mobile number already exists"}), 409
    if email and User.query.filter_by(email=email).first():
        return jsonify({"success": False, "message": "Email already exists"}), 409
    if Officer.query.filter_by(employee_code=employee_code).first():
        return jsonify({"success": False, "message": "Employee ID already exists"}), 409
    department = db.session.get(Department, department_id)
    if not department or not department.is_active:
        return jsonify({"success": False, "message": "Invalid or inactive department"}), 400

    try:
        officer_user = User(
            full_name=full_name,
            mobile=mobile,
            email=email,
            password_hash=generate_password_hash(password),
            role="officer"
        )
        db.session.add(officer_user)
        db.session.flush()
        officer = Officer(
            user_id=officer_user.id,
            department_id=department_id,
            designation=designation or None,
            employee_code=employee_code
        )
        db.session.add(officer)
        db.session.commit()
        return jsonify({
            "success": True,
            "message": "Officer account created successfully",
            "officer": {
                "id": officer.id,
                "employee_code": officer.employee_code,
                "full_name": officer_user.full_name,
                "department": department.name
            }
        }), 201
    except Exception:
        db.session.rollback()
        app.logger.exception("Officer creation failed")
        return jsonify({"success": False, "message": "Officer account could not be created"}), 500


@app.route("/api/admin/officers/<int:officer_id>", methods=["DELETE"])
def admin_delete_officer(officer_id):
    """Deactivate an officer while preserving audit history and database references."""
    admin = get_logged_in_admin()
    if not admin:
        return jsonify({"success": False, "message": "Admin login required"}), 403

    officer = db.session.get(Officer, officer_id)
    if not officer or officer.user.role != "officer":
        return jsonify({"success": False, "message": "Active officer not found"}), 404

    try:
        # Retain the account rows so ComplaintHistory audit references remain valid.
        # Disable future login and unassign complaints currently assigned to this officer.
        officer_user = officer.user
        Complaint.query.filter_by(assigned_officer_id=officer.id).update(
            {Complaint.assigned_officer_id: None}, synchronize_session=False
        )
        officer_user.role = "disabled"
        db.session.commit()
        return jsonify({
            "success": True,
            "message": "Officer removed from active directory. Login disabled; open complaints unassigned; history preserved."
        })
    except Exception:
        db.session.rollback()
        app.logger.exception("Officer deactivation failed")
        return jsonify({"success": False, "message": "Officer could not be deleted"}), 500


@app.route("/api/admin/citizens", methods=["GET"])
def admin_citizens():
    admin = get_logged_in_admin()
    if not admin:
        return jsonify({"success": False, "message": "Admin login required"}), 403
    # Permanently deleted accounts are removed from users, so only active citizens remain.
    users = User.query.filter_by(role="citizen").order_by(User.created_at.desc()).all()
    return jsonify({"success": True, "citizens": [{
        "id": u.id, "full_name": u.full_name, "mobile": u.mobile,
        "email": u.email, "created_at": u.created_at.isoformat() if u.created_at else None,
        "status": "Active"
    } for u in users]})


@app.route("/api/admin/citizens/<int:citizen_id>", methods=["DELETE"])
def admin_delete_citizen(citizen_id):
    """Permanently remove a citizen and every complaint-related record they own."""
    admin = get_logged_in_admin()
    if not admin:
        return jsonify({"success": False, "message": "Admin login required"}), 403

    citizen = db.session.get(User, citizen_id)
    if not citizen or citizen.role != "citizen":
        return jsonify({"success": False, "message": "Citizen account not found"}), 404
    if citizen.id == admin.id:
        return jsonify({"success": False, "message": "You cannot delete your own admin account"}), 400

    stored_files = []
    try:
        complaint_ids = [row[0] for row in db.session.query(Complaint.id).filter_by(citizen_id=citizen.id).all()]

        if complaint_ids:
            docs = ComplaintDocument.query.filter(ComplaintDocument.complaint_id.in_(complaint_ids)).all()
            stored_files = [doc.stored_name for doc in docs if doc.stored_name]
            # Remove dependent rows before parent complaints (works without relying on DB cascade settings).
            ComplaintDocument.query.filter(ComplaintDocument.complaint_id.in_(complaint_ids)).delete(synchronize_session=False)
            ComplaintFeedback.query.filter(
                (ComplaintFeedback.complaint_id.in_(complaint_ids)) |
                (ComplaintFeedback.citizen_id == citizen.id)
            ).delete(synchronize_session=False)
            ComplaintHistory.query.filter(ComplaintHistory.complaint_id.in_(complaint_ids)).delete(synchronize_session=False)
            Complaint.query.filter(Complaint.id.in_(complaint_ids)).delete(synchronize_session=False)

        # A citizen may have authored history entries on other complaints; preserve those complaints
        # while clearing the optional updater reference to the user being permanently removed.
        ComplaintHistory.query.filter_by(updated_by=citizen.id).update(
            {ComplaintHistory.updated_by: None}, synchronize_session=False
        )
        PasswordResetToken.query.filter_by(user_id=citizen.id).delete(synchronize_session=False)
        AuthVerification.query.filter_by(mobile=citizen.mobile).delete(synchronize_session=False)
        PasswordHelpRequest.query.filter_by(user_id=citizen.id).delete(synchronize_session=False)
        db.session.delete(citizen)
        db.session.commit()

        # Delete the private evidence files after the database transaction succeeds.
        for stored_name in stored_files:
            safe_name = os.path.basename(stored_name)
            file_path = os.path.join(UPLOAD_FOLDER, safe_name)
            try:
                if os.path.isfile(file_path):
                    os.remove(file_path)
            except OSError:
                app.logger.exception("Could not remove citizen evidence file %s", safe_name)

        return jsonify({
            "success": True,
            "message": "Citizen permanently deleted. Account, complaints, complaint history, feedback, password requests and attached evidence records have been removed."
        })
    except Exception:
        db.session.rollback()
        app.logger.exception("Permanent citizen deletion failed")
        return jsonify({"success": False, "message": "Citizen could not be permanently deleted. No database changes were committed."}), 500

@app.route("/api/admin/password-help", methods=["GET"])
def admin_password_help_list():
    if not get_logged_in_admin():
        return jsonify({"success": False, "message": "Admin login required"}), 403
    rows = PasswordHelpRequest.query.order_by(PasswordHelpRequest.created_at.desc()).limit(200).all()
    return jsonify({"success": True, "requests": [{
        "id": r.id, "mobile": r.mobile, "email": r.email,
        "citizen_name": r.user.full_name if r.user else "Unmatched account",
        "status": r.status, "created_at": r.created_at.isoformat() if r.created_at else None
    } for r in rows]})

@app.route("/api/admin/password-help/<int:request_id>/resolve", methods=["PATCH"])
def admin_resolve_password_help(request_id):
    admin = get_logged_in_admin()
    if not admin:
        return jsonify({"success": False, "message": "Admin login required"}), 403
    row = db.session.get(PasswordHelpRequest, request_id)
    if not row:
        return jsonify({"success": False, "message": "Help request not found"}), 404
    row.status = "resolved"
    row.admin_notes = "Reviewed by administrator"
    row.resolved_at = datetime.utcnow()
    db.session.commit()
    return jsonify({"success": True, "message": "Help request marked as resolved"})

@app.route("/api/admin/password-help/<int:request_id>/temporary-password", methods=["POST"])
def admin_issue_temporary_password(request_id):
    admin = get_logged_in_admin()
    if not admin:
        return jsonify({"success": False, "message": "Admin login required"}), 403
    row = db.session.get(PasswordHelpRequest, request_id)
    if not row:
        return jsonify({"success": False, "message": "Help request not found"}), 404
    citizen = User.query.filter_by(mobile=row.mobile, role="citizen").first()
    if not citizen:
        return jsonify({"success": False, "message": "No active citizen account matches this request"}), 404
    temporary_password = secrets.token_urlsafe(12)
    try:
        citizen.password_hash = generate_password_hash(temporary_password)
        row.status = "resolved"
        row.admin_notes = f"Temporary password issued by admin user {admin.id}"
        row.resolved_at = datetime.utcnow()
        db.session.commit()
        return jsonify({"success": True, "message": "Temporary password generated. Share it with the citizen through a verified private channel.", "temporary_password": temporary_password})
    except Exception:
        db.session.rollback()
        app.logger.exception("Admin temporary password issuance failed")
        return jsonify({"success": False, "message": "Could not reset citizen password"}), 500

@app.route("/api/admin/complaints/<int:complaint_id>", methods=["DELETE"])
def admin_delete_unassigned_complaint(complaint_id):
    """Permanently remove an unassigned complaint and its dependent records/files."""
    admin = get_logged_in_admin()
    if not admin:
        return jsonify({"success": False, "message": "Admin login required"}), 403

    complaint = db.session.get(Complaint, complaint_id)
    if not complaint:
        return jsonify({"success": False, "message": "Complaint not found"}), 404
    if complaint.assigned_officer_id is not None:
        return jsonify({"success": False, "message": "Only unassigned complaints can be deleted from this queue"}), 409

    document_paths = [os.path.join(UPLOAD_FOLDER, d.stored_name) for d in complaint.documents]
    try:
        # Explicitly remove dependent rows because existing model relationships do not
        # cascade ComplaintHistory / ComplaintFeedback deletes.
        ComplaintHistory.query.filter_by(complaint_id=complaint.id).delete(synchronize_session=False)
        ComplaintFeedback.query.filter_by(complaint_id=complaint.id).delete(synchronize_session=False)
        db.session.delete(complaint)  # ComplaintDocument uses delete-orphan cascade.
        db.session.commit()
        for path in document_paths:
            try:
                safe_path = os.path.abspath(path)
                if os.path.commonpath([os.path.abspath(UPLOAD_FOLDER), safe_path]) == os.path.abspath(UPLOAD_FOLDER) and os.path.isfile(safe_path):
                    os.remove(safe_path)
            except (OSError, ValueError):
                app.logger.warning("Could not remove deleted complaint evidence file: %s", path)
        return jsonify({"success": True, "message": "Unassigned complaint and its attached records/documents deleted successfully"})
    except Exception:
        db.session.rollback()
        app.logger.exception("Admin complaint deletion failed")
        return jsonify({"success": False, "message": "Complaint could not be deleted"}), 500


@app.route("/api/admin/complaints/<int:complaint_id>/assign", methods=["PATCH", "POST"])
def admin_assign_complaint(complaint_id):
    admin = get_logged_in_admin()
    if not admin:
        return jsonify({"success": False, "message": "Admin login required"}), 403

    complaint = db.session.get(Complaint, complaint_id)
    if not complaint:
        return jsonify({"success": False, "message": "Complaint not found"}), 404
    if complaint.assigned_officer_id is not None:
        return jsonify({"success": False, "message": "This complaint is already assigned to an officer"}), 409

    data = request.get_json(silent=True) or {}
    try:
        officer_id = int(data.get("officer_id"))
    except (TypeError, ValueError):
        return jsonify({"success": False, "message": "Valid officer is required"}), 400

    officer = db.session.get(Officer, officer_id)
    if not officer:
        return jsonify({"success": False, "message": "Officer not found"}), 404
    if officer.user.role != "officer":
        return jsonify({"success": False, "message": "Selected officer account is inactive"}), 400
    if officer.department_id != complaint.department_id:
        return jsonify({"success": False, "message": "Officer must belong to the complaint department"}), 400

    try:
        complaint.assigned_officer_id = officer.id
        history = ComplaintHistory(
            complaint_id=complaint.id,
            updated_by=admin.id,
            old_status=complaint.status,
            new_status=complaint.status,
            remarks=f"Complaint assigned to Officer {officer.employee_code}"
        )
        db.session.add(history)
        db.session.commit()
        return jsonify({"success": True, "message": "Complaint assigned successfully"})
    except Exception:
        db.session.rollback()
        app.logger.exception("Complaint assignment failed")
        return jsonify({"success": False, "message": "Could not assign complaint"}), 500


# ---------------------------------------------------------
# START DEVELOPMENT SERVER
# ---------------------------------------------------------
if __name__ == "__main__":
    app.run(
        host="127.0.0.1",
        port=5000,
        debug=True
    )

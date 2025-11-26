import os
from datetime import datetime, timedelta
from functools import wraps

from dotenv import load_dotenv
from flask import Flask, jsonify, request, send_from_directory
from flask_cors import CORS
from flask_sqlalchemy import SQLAlchemy
from werkzeug.security import check_password_hash, generate_password_hash
import jwt

load_dotenv()

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
default_db = "sqlite:///" + os.path.join(BASE_DIR, "school.db")

app = Flask(__name__, static_folder="static", static_url_path="/static")
app.config["SECRET_KEY"] = os.getenv("SECRET_KEY", "dev-secret")
app.config["SQLALCHEMY_DATABASE_URI"] = os.getenv("DATABASE_URI", default_db)
app.config["SQLALCHEMY_TRACK_MODIFICATIONS"] = False

CORS(app)
db = SQLAlchemy(app)


class User(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    username = db.Column(db.String(80), unique=True, nullable=False)
    password = db.Column(db.String(200), nullable=False)


class Student(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    age = db.Column(db.Integer, nullable=False)
    grade = db.Column(db.String(50), nullable=False)


class Subject(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    name = db.Column(db.String(120), nullable=False)
    teacher = db.Column(db.String(120), nullable=False)


class Marks(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    student_id = db.Column(db.Integer, db.ForeignKey("student.id"), nullable=False)
    subject_id = db.Column(db.Integer, db.ForeignKey("subject.id"), nullable=False)
    marks = db.Column(db.Float, nullable=False)
    student = db.relationship("Student", backref=db.backref("marks", lazy=True))
    subject = db.relationship("Subject", backref=db.backref("marks", lazy=True))


class Attendance(db.Model):
    id = db.Column(db.Integer, primary_key=True)
    student_id = db.Column(db.Integer, db.ForeignKey("student.id"), nullable=False)
    date = db.Column(db.Date, nullable=False, default=datetime.utcnow)
    status = db.Column(db.String(20), nullable=False)
    student = db.relationship("Student", backref=db.backref("attendance", lazy=True))


def seed_admin():
    if not User.query.filter_by(username="admin").first():
        admin = User(username="admin", password=generate_password_hash("admin123"))
        db.session.add(admin)
        db.session.commit()


def token_required(f):
    @wraps(f)
    def decorated(*args, **kwargs):
        token = None
        if "Authorization" in request.headers:
            parts = request.headers.get("Authorization").split()
            if len(parts) == 2 and parts[0].lower() == "bearer":
                token = parts[1]
        if not token:
            return jsonify({"success": False, "message": "Token missing"}), 401
        try:
            data = jwt.decode(token, app.config["SECRET_KEY"], algorithms=["HS256"])
            current_user = User.query.get(data["user_id"])
            if not current_user:
                raise ValueError("User not found")
        except Exception as exc:  # broad to surface message
            return jsonify({"success": False, "message": f"Token invalid: {exc}"}), 401
        return f(current_user, *args, **kwargs)

    return decorated


def generate_token(user):
    payload = {
        "user_id": user.id,
        "exp": datetime.utcnow() + timedelta(hours=4)
    }
    return jwt.encode(payload, app.config["SECRET_KEY"], algorithm="HS256")


@app.route("/")
def root():
    return send_from_directory(app.static_folder, "login.html")


@app.route("/api/register", methods=["POST"])
def register():
    data = request.get_json() or {}
    username = data.get("username")
    password = data.get("password")
    if not username or not password:
        return jsonify({"success": False, "message": "Username and password required"}), 400
    if User.query.filter_by(username=username).first():
        return jsonify({"success": False, "message": "Username already exists"}), 400
    user = User(username=username, password=generate_password_hash(password))
    db.session.add(user)
    db.session.commit()
    return jsonify({"success": True, "message": "User registered"}), 201


@app.route("/api/login", methods=["POST"])
def login():
    data = request.get_json() or {}
    username = data.get("username")
    password = data.get("password")
    if not username or not password:
        return jsonify({"success": False, "message": "Username and password required"}), 400
    user = User.query.filter_by(username=username).first()
    if not user or not check_password_hash(user.password, password):
        return jsonify({"success": False, "message": "Invalid credentials"}), 401
    token = generate_token(user)
    return jsonify({"success": True, "message": "Login successful", "token": token})


# ----- Student Routes -----
@app.route("/api/students", methods=["GET"])
def get_students():
    students = Student.query.all()
    data = [{"id": s.id, "name": s.name, "age": s.age, "grade": s.grade} for s in students]
    return jsonify({"success": True, "data": data})


@app.route("/api/students", methods=["POST"])
@token_required
def create_student(current_user):
    payload = request.get_json() or {}
    if not all(key in payload for key in ("name", "age", "grade")):
        return jsonify({"success": False, "message": "Missing fields"}), 400
    student = Student(name=payload["name"], age=payload["age"], grade=payload["grade"])
    db.session.add(student)
    db.session.commit()
    return jsonify({"success": True, "data": {"id": student.id}}), 201


@app.route("/api/students/<int:student_id>", methods=["PUT"])
@token_required
def update_student(current_user, student_id):
    student = Student.query.get_or_404(student_id)
    payload = request.get_json() or {}
    if "name" in payload:
        student.name = payload["name"]
    if "age" in payload:
        student.age = payload["age"]
    if "grade" in payload:
        student.grade = payload["grade"]
    db.session.commit()
    return jsonify({"success": True, "message": "Student updated"})


@app.route("/api/students/<int:student_id>", methods=["DELETE"])
@token_required
def delete_student(current_user, student_id):
    student = Student.query.get_or_404(student_id)
    db.session.delete(student)
    db.session.commit()
    return jsonify({"success": True, "message": "Student deleted"})


# ----- Subject Routes -----
@app.route("/api/subjects", methods=["GET"])
def get_subjects():
    subjects = Subject.query.all()
    data = [{"id": subj.id, "name": subj.name, "teacher": subj.teacher} for subj in subjects]
    return jsonify({"success": True, "data": data})


@app.route("/api/subjects", methods=["POST"])
@token_required
def create_subject(current_user):
    payload = request.get_json() or {}
    if not all(k in payload for k in ("name", "teacher")):
        return jsonify({"success": False, "message": "Missing fields"}), 400
    subject = Subject(name=payload["name"], teacher=payload["teacher"])
    db.session.add(subject)
    db.session.commit()
    return jsonify({"success": True, "data": {"id": subject.id}}), 201


@app.route("/api/subjects/<int:subject_id>", methods=["PUT"])
@token_required
def update_subject(current_user, subject_id):
    subject = Subject.query.get_or_404(subject_id)
    payload = request.get_json() or {}
    subject.name = payload.get("name", subject.name)
    subject.teacher = payload.get("teacher", subject.teacher)
    db.session.commit()
    return jsonify({"success": True, "message": "Subject updated"})


@app.route("/api/subjects/<int:subject_id>", methods=["DELETE"])
@token_required
def delete_subject(current_user, subject_id):
    subject = Subject.query.get_or_404(subject_id)
    db.session.delete(subject)
    db.session.commit()
    return jsonify({"success": True, "message": "Subject deleted"})


# ----- Marks Routes -----
@app.route("/api/marks", methods=["GET"])
def get_marks():
    marks = Marks.query.all()
    data = [
        {
            "id": item.id,
            "student_id": item.student_id,
            "subject_id": item.subject_id,
            "marks": item.marks,
            "student_name": item.student.name,
            "subject_name": item.subject.name,
        }
        for item in marks
    ]
    return jsonify({"success": True, "data": data})


@app.route("/api/marks", methods=["POST"])
@token_required
def create_marks(current_user):
    payload = request.get_json() or {}
    if not all(k in payload for k in ("student_id", "subject_id", "marks")):
        return jsonify({"success": False, "message": "Missing fields"}), 400
    mark = Marks(student_id=payload["student_id"], subject_id=payload["subject_id"], marks=payload["marks"])
    db.session.add(mark)
    db.session.commit()
    return jsonify({"success": True, "data": {"id": mark.id}}), 201


@app.route("/api/marks/<int:mark_id>", methods=["PUT"])
@token_required
def update_marks(current_user, mark_id):
    mark = Marks.query.get_or_404(mark_id)
    payload = request.get_json() or {}
    if "student_id" in payload:
        mark.student_id = payload["student_id"]
    if "subject_id" in payload:
        mark.subject_id = payload["subject_id"]
    if "marks" in payload:
        mark.marks = payload["marks"]
    db.session.commit()
    return jsonify({"success": True, "message": "Marks updated"})


@app.route("/api/marks/<int:mark_id>", methods=["DELETE"])
@token_required
def delete_marks(current_user, mark_id):
    mark = Marks.query.get_or_404(mark_id)
    db.session.delete(mark)
    db.session.commit()
    return jsonify({"success": True, "message": "Marks deleted"})


# ----- Attendance Routes -----
@app.route("/api/attendance", methods=["GET"])
def get_attendance():
    records = Attendance.query.all()
    data = [
        {
            "id": rec.id,
            "student_id": rec.student_id,
            "date": rec.date.isoformat(),
            "status": rec.status,
            "student_name": rec.student.name,
        }
        for rec in records
    ]
    return jsonify({"success": True, "data": data})


@app.route("/api/attendance", methods=["POST"])
@token_required
def create_attendance(current_user):
    payload = request.get_json() or {}
    if not all(k in payload for k in ("student_id", "date", "status")):
        return jsonify({"success": False, "message": "Missing fields"}), 400
    try:
        date_value = datetime.fromisoformat(payload["date"]).date()
    except ValueError:
        return jsonify({"success": False, "message": "Invalid date format"}), 400
    record = Attendance(student_id=payload["student_id"], date=date_value, status=payload["status"])
    db.session.add(record)
    db.session.commit()
    return jsonify({"success": True, "data": {"id": record.id}}), 201


@app.route("/api/attendance/<int:record_id>", methods=["PUT"])
@token_required
def update_attendance(current_user, record_id):
    record = Attendance.query.get_or_404(record_id)
    payload = request.get_json() or {}
    if "student_id" in payload:
        record.student_id = payload["student_id"]
    if "date" in payload:
        try:
            record.date = datetime.fromisoformat(payload["date"]).date()
        except ValueError:
            return jsonify({"success": False, "message": "Invalid date format"}), 400
    if "status" in payload:
        record.status = payload["status"]
    db.session.commit()
    return jsonify({"success": True, "message": "Attendance updated"})


@app.route("/api/attendance/<int:record_id>", methods=["DELETE"])
@token_required
def delete_attendance(current_user, record_id):
    record = Attendance.query.get_or_404(record_id)
    db.session.delete(record)
    db.session.commit()
    return jsonify({"success": True, "message": "Attendance deleted"})


@app.errorhandler(404)
def not_found(_):
    return jsonify({"success": False, "message": "Resource not found"}), 404


@app.errorhandler(500)
def server_error(error):
    return jsonify({"success": False, "message": str(error)}), 500


if __name__ == "__main__":
    host = os.getenv("HOST", "0.0.0.0")
    port = int(os.getenv("PORT", 5000))
    with app.app_context():
        db.create_all()
        seed_admin()
    app.run(host=host, port=port)

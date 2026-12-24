"""Trade Fair Automation System - Python Flask REST API Backend."""

import csv
import io
import os
import sqlite3
from datetime import datetime
from flask import Flask, Response, jsonify, request, send_from_directory
from flask_cors import CORS

from auth import create_token, get_current_user, hash_password, require_auth, verify_password
from database import get_conn, init_db

DIST_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "frontend", "dist"))

app = Flask(__name__, static_folder=DIST_DIR if os.path.isdir(DIST_DIR) else None, static_url_path="")
CORS(app, resources={r"/api/*": {"origins": "*"}})

# Ensure DB exists & seeded at startup
init_db()


def row_to_dict(row):
    return dict(row) if row is not None else None


def rows_to_list(rows):
    return [dict(r) for r in rows]


def parse_positive_float(val, field_name):
    try:
        num = float(val)
    except (TypeError, ValueError):
        return None, f"{field_name} must be a valid number."
    if num < 0:
        return None, f"{field_name} cannot be negative."
    return num, None


def parse_positive_int(val, field_name, min_val=1):
    try:
        num = int(val)
    except (TypeError, ValueError):
        return None, f"{field_name} must be a valid whole number."
    if num < min_val:
        return None, f"{field_name} must be at least {min_val}."
    return num, None


# ---------------------------------------------------------------------------
# Health & Project Info
# ---------------------------------------------------------------------------
@app.route("/api/health", methods=["GET"])
def health():
    return jsonify({
        "status": "ok",
        "project": "Trade Fair Automation System",
        "developer": "Vishal Dwivedi",
        "roll_number": "PU24/184296",
        "fathers_name": "Daya Shankar Dwivedi",
        "supervisor": "Dr. Abhishek Kumar",
        "stack": "React JS, Python",
    })


# ---------------------------------------------------------------------------
# 1. Authentication Module
# ---------------------------------------------------------------------------
@app.route("/api/login", methods=["POST"])
def login():
    data = request.get_json(silent=True) or {}
    username = str(data.get("username", "")).strip()
    password = str(data.get("password", ""))
    if not username or not password:
        return jsonify({"error": "Username and password are required."}), 400

    conn = get_conn()
    user = conn.execute(
        "SELECT id, username, password_hash, role FROM login WHERE username = ?",
        (username,),
    ).fetchone()
    conn.close()

    if not user or not verify_password(password, user["password_hash"]):
        return jsonify({"error": "Invalid username or password."}), 401

    token = create_token(user["id"], user["username"], user["role"])
    return jsonify({
        "token": token,
        "user": {
            "id": user["id"],
            "username": user["username"],
            "role": user["role"],
        },
    })


@app.route("/api/me", methods=["GET"])
def me():
    user = get_current_user()
    if not user:
        return jsonify({"error": "Not authenticated"}), 401
    return jsonify({"user": {"id": user["sub"], "username": user["username"], "role": user["role"]}})


@app.route("/api/users", methods=["GET"])
@require_auth
def list_users():
    conn = get_conn()
    rows = conn.execute("SELECT id, username, role FROM login ORDER BY id").fetchall()
    conn.close()
    return jsonify(rows_to_list(rows))


@app.route("/api/users", methods=["POST"])
@require_auth
def create_user():
    if request.user.get("role") != "admin":
        return jsonify({"error": "Only administrators can add users."}), 403
    data = request.get_json(silent=True) or {}
    username = str(data.get("username", "")).strip()
    password = str(data.get("password", ""))
    role = str(data.get("role", "operator")).strip().lower()
    if len(username) < 3 or len(password) < 4:
        return jsonify({"error": "Username (3+ chars) and password (4+ chars) required."}), 400
    if role not in ("admin", "operator"):
        role = "operator"
    conn = get_conn()
    try:
        conn.execute(
            "INSERT INTO login (username, password_hash, role) VALUES (?, ?, ?)",
            (username, hash_password(password), role),
        )
        conn.commit()
    except sqlite3.IntegrityError:
        conn.close()
        return jsonify({"error": "Username already exists."}), 409
    conn.close()
    return jsonify({"message": "User created successfully."}), 201


# ---------------------------------------------------------------------------
# Dashboard KPI Summary
# ---------------------------------------------------------------------------
@app.route("/api/dashboard", methods=["GET"])
def dashboard():
    conn = get_conn()
    stats = {
        "total_exhibitions": conn.execute("SELECT COUNT(*) FROM exhibition_detail").fetchone()[0],
        "total_applications": conn.execute("SELECT COUNT(*) FROM company_application").fetchone()[0],
        "approved_applications": conn.execute("SELECT COUNT(*) FROM company_application WHERE status = 'Approved'").fetchone()[0],
        "pending_applications": conn.execute("SELECT COUNT(*) FROM company_application WHERE status = 'Pending'").fetchone()[0],
        "total_stalls_allotted": conn.execute("SELECT COUNT(*) FROM stall").fetchone()[0],
        "total_sales_revenue": round(conn.execute("SELECT COALESCE(SUM(total), 0) FROM product_sold").fetchone()[0], 2),
        "total_bills": conn.execute("SELECT COUNT(*) FROM product_sold").fetchone()[0],
        "total_tickets_sold": conn.execute("SELECT COALESCE(SUM(ticket_sold), 0) FROM ticket_sold").fetchone()[0],
        "total_ticket_revenue": round(conn.execute("SELECT COALESCE(SUM(amount_collected), 0) FROM ticket_sold").fetchone()[0], 2),
        "total_enquiries": conn.execute("SELECT COUNT(*) FROM customer_enquiry").fetchone()[0],
    }

    exhibition_chart = rows_to_list(conn.execute("""
        SELECT
            e.exhibition_code,
            e.exhibition_title,
            e.exhibition_city,
            COALESCE((SELECT COUNT(*) FROM stall s WHERE s.exhibition_code = e.exhibition_code), 0) AS stalls,
            COALESCE((SELECT SUM(p.total) FROM product_sold p WHERE p.exhibition_code = e.exhibition_code), 0) AS sales_revenue,
            COALESCE((SELECT SUM(t.amount_collected) FROM ticket_sold t WHERE t.exhibition_code = e.exhibition_code), 0) AS ticket_revenue,
            COALESCE((SELECT SUM(t.ticket_sold) FROM ticket_sold t WHERE t.exhibition_code = e.exhibition_code), 0) AS tickets
        FROM exhibition_detail e
        ORDER BY e.exhibition_date_start ASC
    """).fetchall())

    recent_sales = rows_to_list(conn.execute("""
        SELECT p.*, e.exhibition_title
        FROM product_sold p
        JOIN exhibition_detail e ON e.exhibition_code = p.exhibition_code
        ORDER BY p.bill_no DESC LIMIT 5
    """).fetchall())

    upcoming = rows_to_list(conn.execute("""
        SELECT e.*,
               f.application_fee, f.stall_fee, f.entry_fee, f.place_fee
        FROM exhibition_detail e
        LEFT JOIN processing_fee f ON f.exhibition_code = e.exhibition_code
        ORDER BY e.exhibition_date_start ASC
        LIMIT 6
    """).fetchall())
    conn.close()

    return jsonify({
        "stats": stats,
        "exhibition_chart": exhibition_chart,
        "recent_sales": recent_sales,
        "upcoming": upcoming,
    })


# ---------------------------------------------------------------------------
# 2. Exhibition Management Module
# ---------------------------------------------------------------------------
@app.route("/api/exhibitions", methods=["GET"])
def list_exhibitions():
    q = str(request.args.get("q", "")).strip()
    city = str(request.args.get("city", "")).strip()
    conn = get_conn()
    sql = """
        SELECT e.*,
               f.application_fee, f.stall_fee, f.entry_fee, f.place_fee,
               (SELECT COUNT(*) FROM company_application a WHERE a.exhibition_code = e.exhibition_code) AS app_count,
               (SELECT COUNT(*) FROM stall s WHERE s.exhibition_code = e.exhibition_code) AS stall_count
        FROM exhibition_detail e
        LEFT JOIN processing_fee f ON f.exhibition_code = e.exhibition_code
        WHERE 1=1
    """
    params = []
    if q:
        sql += " AND (e.exhibition_title LIKE ? OR e.exhibition_place LIKE ? OR e.exhibition_city LIKE ? OR e.manager_name LIKE ?)"
        like = f"%{q}%"
        params.extend([like, like, like, like])
    if city:
        sql += " AND e.exhibition_city LIKE ?"
        params.append(f"%{city}%")
    sql += " ORDER BY e.exhibition_code DESC"
    rows = rows_to_list(conn.execute(sql, params).fetchall())
    conn.close()
    return jsonify(rows)


@app.route("/api/exhibitions", methods=["POST"])
@require_auth
def create_exhibition():
    data = request.get_json(silent=True) or {}
    title = str(data.get("exhibition_title", "")).strip()
    place = str(data.get("exhibition_place", "")).strip()
    address = str(data.get("exhibition_address", "")).strip()
    start_date = str(data.get("exhibition_date_start", "")).strip()
    end_date = str(data.get("exhibition_date_end", "")).strip()
    city = str(data.get("exhibition_city", "")).strip()
    manager_name = str(data.get("manager_name", "")).strip()
    manager_contact = str(data.get("manager_contact", "")).strip()
    manager_mail = str(data.get("manager_mail", "")).strip()
    comment = str(data.get("comment", "")).strip()

    if not all([title, place, start_date, end_date, city]):
        return jsonify({"error": "Title, place, city, start date, and end date are required."}), 400
    if end_date < start_date:
        return jsonify({"error": "End date cannot be earlier than start date."}), 400

    conn = get_conn()
    cur = conn.execute("""
        INSERT INTO exhibition_detail (
            exhibition_title, exhibition_place, exhibition_address,
            exhibition_date_start, exhibition_date_end, exhibition_city,
            manager_name, manager_contact, manager_mail, comment
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    """, (title, place, address, start_date, end_date, city, manager_name, manager_contact, manager_mail, comment))
    new_code = cur.lastrowid

    # Auto-create default processing fee row so ticket pricing works cleanly
    conn.execute("""
        INSERT OR IGNORE INTO processing_fee (exhibition_code, application_fee, stall_fee, entry_fee, place_fee)
        VALUES (?, ?, ?, ?, ?)
    """, (new_code, 500, 10000, 40, 2000))
    conn.commit()
    row = row_to_dict(conn.execute("SELECT * FROM exhibition_detail WHERE exhibition_code = ?", (new_code,)).fetchone())
    conn.close()
    return jsonify(row), 201


@app.route("/api/exhibitions/<int:code>", methods=["PUT"])
@require_auth
def update_exhibition(code):
    data = request.get_json(silent=True) or {}
    title = str(data.get("exhibition_title", "")).strip()
    place = str(data.get("exhibition_place", "")).strip()
    address = str(data.get("exhibition_address", "")).strip()
    start_date = str(data.get("exhibition_date_start", "")).strip()
    end_date = str(data.get("exhibition_date_end", "")).strip()
    city = str(data.get("exhibition_city", "")).strip()
    manager_name = str(data.get("manager_name", "")).strip()
    manager_contact = str(data.get("manager_contact", "")).strip()
    manager_mail = str(data.get("manager_mail", "")).strip()
    comment = str(data.get("comment", "")).strip()

    if not all([title, place, start_date, end_date, city]):
        return jsonify({"error": "Title, place, city, start date, and end date are required."}), 400
    if end_date < start_date:
        return jsonify({"error": "End date cannot be earlier than start date."}), 400

    conn = get_conn()
    cur = conn.execute("""
        UPDATE exhibition_detail
        SET exhibition_title=?, exhibition_place=?, exhibition_address=?,
            exhibition_date_start=?, exhibition_date_end=?, exhibition_city=?,
            manager_name=?, manager_contact=?, manager_mail=?, comment=?
        WHERE exhibition_code=?
    """, (title, place, address, start_date, end_date, city, manager_name, manager_contact, manager_mail, comment, code))
    conn.commit()
    if cur.rowcount == 0:
        conn.close()
        return jsonify({"error": "Exhibition not found."}), 404
    row = row_to_dict(conn.execute("SELECT * FROM exhibition_detail WHERE exhibition_code = ?", (code,)).fetchone())
    conn.close()
    return jsonify(row)


@app.route("/api/exhibitions/<int:code>", methods=["DELETE"])
@require_auth
def delete_exhibition(code):
    conn = get_conn()
    cur = conn.execute("DELETE FROM exhibition_detail WHERE exhibition_code = ?", (code,))
    conn.commit()
    conn.close()
    if cur.rowcount == 0:
        return jsonify({"error": "Exhibition not found."}), 404
    return jsonify({"message": "Exhibition deleted."})


# ---------------------------------------------------------------------------
# 3. Processing Fee Module
# ---------------------------------------------------------------------------
@app.route("/api/fees", methods=["GET"])
def list_fees():
    conn = get_conn()
    rows = rows_to_list(conn.execute("""
        SELECT e.exhibition_code, e.exhibition_title, e.exhibition_city,
               COALESCE(f.application_fee, 0) AS application_fee,
               COALESCE(f.stall_fee, 0) AS stall_fee,
               COALESCE(f.entry_fee, 0) AS entry_fee,
               COALESCE(f.place_fee, 0) AS place_fee
        FROM exhibition_detail e
        LEFT JOIN processing_fee f ON f.exhibition_code = e.exhibition_code
        ORDER BY e.exhibition_code DESC
    """).fetchall())
    conn.close()
    return jsonify(rows)


@app.route("/api/fees", methods=["POST"])
@require_auth
def upsert_fee():
    data = request.get_json(silent=True) or {}
    code, err = parse_positive_int(data.get("exhibition_code"), "Exhibition code")
    if err:
        return jsonify({"error": err}), 400
    app_fee, err = parse_positive_float(data.get("application_fee"), "Application fee")
    if err:
        return jsonify({"error": err}), 400
    stall_fee, err = parse_positive_float(data.get("stall_fee"), "Stall fee")
    if err:
        return jsonify({"error": err}), 400
    entry_fee, err = parse_positive_float(data.get("entry_fee"), "Entry fee")
    if err:
        return jsonify({"error": err}), 400
    place_fee, err = parse_positive_float(data.get("place_fee"), "Place fee")
    if err:
        return jsonify({"error": err}), 400

    conn = get_conn()
    exists = conn.execute("SELECT 1 FROM exhibition_detail WHERE exhibition_code = ?", (code,)).fetchone()
    if not exists:
        conn.close()
        return jsonify({"error": "Exhibition not found."}), 404

    conn.execute("""
        INSERT INTO processing_fee (exhibition_code, application_fee, stall_fee, entry_fee, place_fee)
        VALUES (?, ?, ?, ?, ?)
        ON CONFLICT(exhibition_code) DO UPDATE SET
            application_fee=excluded.application_fee,
            stall_fee=excluded.stall_fee,
            entry_fee=excluded.entry_fee,
            place_fee=excluded.place_fee
    """, (code, app_fee, stall_fee, entry_fee, place_fee))
    conn.commit()
    row = row_to_dict(conn.execute("SELECT * FROM processing_fee WHERE exhibition_code = ?", (code,)).fetchone())
    conn.close()
    return jsonify(row)


# ---------------------------------------------------------------------------
# 4. Company Application Module
# ---------------------------------------------------------------------------
@app.route("/api/applications", methods=["GET"])
def list_applications():
    exh_code = request.args.get("exhibition_code", "")
    status = request.args.get("status", "")
    q = str(request.args.get("q", "")).strip()
    conn = get_conn()
    sql = """
        SELECT a.*, e.exhibition_title, e.exhibition_city,
               (SELECT s.stall_no FROM stall s WHERE s.form_no = a.form_no LIMIT 1) AS allotted_stall_no
        FROM company_application a
        JOIN exhibition_detail e ON e.exhibition_code = a.exhibition_code
        WHERE 1=1
    """
    params = []
    if exh_code:
        sql += " AND a.exhibition_code = ?"
        params.append(exh_code)
    if status:
        sql += " AND a.status = ?"
        params.append(status)
    if q:
        sql += " AND (a.company_name LIKE ? OR a.contact_person LIKE ? OR a.service_product LIKE ? OR a.company_city LIKE ?)"
        like = f"%{q}%"
        params.extend([like, like, like, like])
    sql += " ORDER BY a.form_no DESC"
    rows = rows_to_list(conn.execute(sql, params).fetchall())
    conn.close()
    return jsonify(rows)


@app.route("/api/applications", methods=["POST"])
def create_application():
    """Public or admin stall application form."""
    data = request.get_json(silent=True) or {}
    exh_code, err = parse_positive_int(data.get("exhibition_code"), "Exhibition")
    if err:
        return jsonify({"error": err}), 400
    company_name = str(data.get("company_name", "")).strip()
    company_address = str(data.get("company_address", "")).strip()
    company_city = str(data.get("company_city", "")).strip()
    company_phone = str(data.get("company_phone", "")).strip()
    company_email = str(data.get("company_email", "")).strip()
    company_site = str(data.get("company_site", "")).strip()
    contact_person = str(data.get("contact_person", "")).strip()
    service_product = str(data.get("service_product", "")).strip()

    if not all([company_name, company_phone, contact_person, service_product]):
        return jsonify({"error": "Company name, phone, contact person, and product/service are required."}), 400

    conn = get_conn()
    exists = conn.execute("SELECT 1 FROM exhibition_detail WHERE exhibition_code = ?", (exh_code,)).fetchone()
    if not exists:
        conn.close()
        return jsonify({"error": "Selected exhibition does not exist."}), 404

    cur = conn.execute("""
        INSERT INTO company_application (
            exhibition_code, company_name, company_address, company_city,
            company_phone, company_email, company_site, contact_person,
            service_product, status
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Pending')
    """, (exh_code, company_name, company_address, company_city, company_phone, company_email, company_site, contact_person, service_product))
    conn.commit()
    new_id = cur.lastrowid
    row = row_to_dict(conn.execute("""
        SELECT a.*, e.exhibition_title
        FROM company_application a
        JOIN exhibition_detail e ON e.exhibition_code = a.exhibition_code
        WHERE a.form_no = ?
    """, (new_id,)).fetchone())
    conn.close()
    return jsonify(row), 201


@app.route("/api/applications/<int:form_no>/status", methods=["PUT"])
@require_auth
def update_application_status(form_no):
    data = request.get_json(silent=True) or {}
    status = str(data.get("status", "")).strip().title()
    if status not in ("Pending", "Approved", "Rejected"):
        return jsonify({"error": "Status must be Pending, Approved, or Rejected."}), 400
    conn = get_conn()
    cur = conn.execute("UPDATE company_application SET status = ? WHERE form_no = ?", (status, form_no))
    conn.commit()
    conn.close()
    if cur.rowcount == 0:
        return jsonify({"error": "Application not found."}), 404
    return jsonify({"form_no": form_no, "status": status})


@app.route("/api/applications/<int:form_no>", methods=["DELETE"])
@require_auth
def delete_application(form_no):
    conn = get_conn()
    cur = conn.execute("DELETE FROM company_application WHERE form_no = ?", (form_no,))
    conn.commit()
    conn.close()
    if cur.rowcount == 0:
        return jsonify({"error": "Application not found."}), 404
    return jsonify({"message": "Application deleted."})


# ---------------------------------------------------------------------------
# 5. Stall Allotment Module
# ---------------------------------------------------------------------------
@app.route("/api/stalls", methods=["GET"])
def list_stalls():
    exh_code = request.args.get("exhibition_code", "")
    stall_no = request.args.get("stall_no", "")
    conn = get_conn()
    sql = """
        SELECT s.*,
               e.exhibition_title, e.exhibition_place, e.exhibition_city,
               e.exhibition_date_start, e.exhibition_date_end,
               a.company_name, a.service_product, a.company_email,
               COALESCE(f.stall_fee, 0) AS stall_fee,
               COALESCE(f.place_fee, 0) AS place_fee
        FROM stall s
        JOIN exhibition_detail e ON e.exhibition_code = s.exhibition_code
        JOIN company_application a ON a.form_no = s.form_no
        LEFT JOIN processing_fee f ON f.exhibition_code = s.exhibition_code
        WHERE 1=1
    """
    params = []
    if exh_code:
        sql += " AND s.exhibition_code = ?"
        params.append(exh_code)
    if stall_no:
        sql += " AND s.stall_no = ?"
        params.append(stall_no)
    sql += " ORDER BY s.exhibition_code DESC, s.stall_no ASC"
    rows = rows_to_list(conn.execute(sql, params).fetchall())
    conn.close()
    return jsonify(rows)


@app.route("/api/stalls/check", methods=["GET"])
def check_stall():
    exh_code = request.args.get("exhibition_code")
    stall_no = request.args.get("stall_no")
    if not exh_code or not stall_no:
        return jsonify({"error": "exhibition_code and stall_no required"}), 400
    conn = get_conn()
    found = conn.execute(
        "SELECT id, stall_person, form_no FROM stall WHERE exhibition_code = ? AND stall_no = ?",
        (exh_code, stall_no),
    ).fetchone()
    conn.close()
    if found:
        return jsonify({"available": False, "allotted_to": found["stall_person"], "form_no": found["form_no"]})
    return jsonify({"available": True})


@app.route("/api/stalls", methods=["POST"])
@require_auth
def allot_stall():
    data = request.get_json(silent=True) or {}
    exh_code, err = parse_positive_int(data.get("exhibition_code"), "Exhibition")
    if err:
        return jsonify({"error": err}), 400
    form_no, err = parse_positive_int(data.get("form_no"), "Application Form No.")
    if err:
        return jsonify({"error": err}), 400
    stall_no, err = parse_positive_int(data.get("stall_no"), "Stall Number")
    if err:
        return jsonify({"error": err}), 400
    stall_person = str(data.get("stall_person", "")).strip()
    stall_contact_no = str(data.get("stall_contact_no", "")).strip()
    if not stall_person or not stall_contact_no:
        return jsonify({"error": "Stall representative name and contact number are required."}), 400

    conn = get_conn()
    app_row = conn.execute("SELECT * FROM company_application WHERE form_no = ?", (form_no,)).fetchone()
    if not app_row:
        conn.close()
        return jsonify({"error": "Application Form No. not found."}), 404
    if app_row["exhibition_code"] != exh_code:
        conn.close()
        return jsonify({"error": "Selected Form No. belongs to a different exhibition."}), 400

    try:
        cur = conn.execute("""
            INSERT INTO stall (exhibition_code, form_no, stall_no, stall_person, stall_contact_no, status)
            VALUES (?, ?, ?, ?, ?, 'Allotted')
        """, (exh_code, form_no, stall_no, stall_person, stall_contact_no))
        # Automatically mark application as Approved
        conn.execute("UPDATE company_application SET status = 'Approved' WHERE form_no = ?", (form_no,))
        conn.commit()
    except sqlite3.IntegrityError:
        conn.close()
        return jsonify({"error": f"Stall #{stall_no} is already allotted in this exhibition."}), 409

    row = row_to_dict(conn.execute("""
        SELECT s.*, e.exhibition_title, e.exhibition_place, e.exhibition_city,
               e.exhibition_date_start, e.exhibition_date_end,
               a.company_name, a.service_product,
               COALESCE(f.stall_fee, 0) AS stall_fee,
               COALESCE(f.place_fee, 0) AS place_fee
        FROM stall s
        JOIN exhibition_detail e ON e.exhibition_code = s.exhibition_code
        JOIN company_application a ON a.form_no = s.form_no
        LEFT JOIN processing_fee f ON f.exhibition_code = s.exhibition_code
        WHERE s.id = ?
    """, (cur.lastrowid,)).fetchone())
    conn.close()
    return jsonify(row), 201


@app.route("/api/stalls/<int:stall_id>", methods=["DELETE"])
@require_auth
def delete_stall(stall_id):
    conn = get_conn()
    cur = conn.execute("DELETE FROM stall WHERE id = ?", (stall_id,))
    conn.commit()
    conn.close()
    if cur.rowcount == 0:
        return jsonify({"error": "Stall record not found."}), 404
    return jsonify({"message": "Stall allotment released."})


# ---------------------------------------------------------------------------
# 6. Product Sale & Billing Module
# ---------------------------------------------------------------------------
@app.route("/api/sales", methods=["GET"])
def list_sales():
    exh_code = request.args.get("exhibition_code", "")
    stall_no = request.args.get("stall_no", "")
    conn = get_conn()
    sql = """
        SELECT p.*, e.exhibition_title, e.exhibition_city
        FROM product_sold p
        JOIN exhibition_detail e ON e.exhibition_code = p.exhibition_code
        WHERE 1=1
    """
    params = []
    if exh_code:
        sql += " AND p.exhibition_code = ?"
        params.append(exh_code)
    if stall_no:
        sql += " AND p.stall_no = ?"
        params.append(stall_no)
    sql += " ORDER BY p.bill_no DESC"
    rows = rows_to_list(conn.execute(sql, params).fetchall())
    conn.close()
    return jsonify(rows)


@app.route("/api/sales", methods=["POST"])
@require_auth
def create_sale():
    data = request.get_json(silent=True) or {}
    exh_code, err = parse_positive_int(data.get("exhibition_code"), "Exhibition")
    if err:
        return jsonify({"error": err}), 400
    stall_no, err = parse_positive_int(data.get("stall_no"), "Stall Number")
    if err:
        return jsonify({"error": err}), 400
    particular = str(data.get("particular", "")).strip()
    if not particular:
        return jsonify({"error": "Item particular / name is required."}), 400
    qty, err = parse_positive_int(data.get("quantity"), "Quantity", min_val=1)
    if err:
        return jsonify({"error": err}), 400
    rate, err = parse_positive_float(data.get("rate"), "Rate")
    if err or rate <= 0:
        return jsonify({"error": "Rate must be greater than zero."}), 400

    total = round(qty * rate, 2)
    sale_date = str(data.get("sale_date", "")).strip() or datetime.now().strftime("%Y-%m-%d %H:%M")

    conn = get_conn()
    exists = conn.execute("SELECT 1 FROM exhibition_detail WHERE exhibition_code = ?", (exh_code,)).fetchone()
    if not exists:
        conn.close()
        return jsonify({"error": "Exhibition not found."}), 404

    cur = conn.execute("""
        INSERT INTO product_sold (exhibition_code, stall_no, particular, quantity, rate, total, sale_date)
        VALUES (?, ?, ?, ?, ?, ?, ?)
    """, (exh_code, stall_no, particular, qty, rate, total, sale_date))
    conn.commit()
    row = row_to_dict(conn.execute("""
        SELECT p.*, e.exhibition_title, e.exhibition_place, e.exhibition_city
        FROM product_sold p
        JOIN exhibition_detail e ON e.exhibition_code = p.exhibition_code
        WHERE p.bill_no = ?
    """, (cur.lastrowid,)).fetchone())
    conn.close()
    return jsonify(row), 201


@app.route("/api/sales/<int:bill_no>", methods=["DELETE"])
@require_auth
def delete_sale(bill_no):
    conn = get_conn()
    cur = conn.execute("DELETE FROM product_sold WHERE bill_no = ?", (bill_no,))
    conn.commit()
    conn.close()
    if cur.rowcount == 0:
        return jsonify({"error": "Bill not found."}), 404
    return jsonify({"message": "Sales bill deleted."})


# ---------------------------------------------------------------------------
# 7. Ticket Sales Module
# ---------------------------------------------------------------------------
@app.route("/api/tickets", methods=["GET"])
def list_tickets():
    exh_code = request.args.get("exhibition_code", "")
    conn = get_conn()
    sql = """
        SELECT t.*, e.exhibition_title, e.exhibition_city,
               COALESCE(f.entry_fee, 0) AS entry_fee
        FROM ticket_sold t
        JOIN exhibition_detail e ON e.exhibition_code = t.exhibition_code
        LEFT JOIN processing_fee f ON f.exhibition_code = t.exhibition_code
        WHERE 1=1
    """
    params = []
    if exh_code:
        sql += " AND t.exhibition_code = ?"
        params.append(exh_code)
    sql += " ORDER BY t.ticket_serial DESC"
    rows = rows_to_list(conn.execute(sql, params).fetchall())
    conn.close()
    return jsonify(rows)


@app.route("/api/tickets", methods=["POST"])
@require_auth
def issue_ticket():
    data = request.get_json(silent=True) or {}
    exh_code, err = parse_positive_int(data.get("exhibition_code"), "Exhibition")
    if err:
        return jsonify({"error": err}), 400
    ticket_count, err = parse_positive_int(data.get("ticket_sold"), "Tickets sold", min_val=1)
    if err:
        return jsonify({"error": err}), 400
    ticket_date = str(data.get("ticket_date", "")).strip() or datetime.now().strftime("%Y-%m-%d %H:%M")

    conn = get_conn()
    exh = conn.execute("SELECT 1 FROM exhibition_detail WHERE exhibition_code = ?", (exh_code,)).fetchone()
    if not exh:
        conn.close()
        return jsonify({"error": "Exhibition not found."}), 404

    fee_row = conn.execute("SELECT entry_fee FROM processing_fee WHERE exhibition_code = ?", (exh_code,)).fetchone()
    entry_fee = float(fee_row["entry_fee"]) if fee_row else 0.0
    amount = round(ticket_count * entry_fee, 2)

    cur = conn.execute("""
        INSERT INTO ticket_sold (exhibition_code, ticket_date, ticket_sold, amount_collected)
        VALUES (?, ?, ?, ?)
    """, (exh_code, ticket_date, ticket_count, amount))
    conn.commit()
    row = row_to_dict(conn.execute("""
        SELECT t.*, e.exhibition_title, e.exhibition_place, e.exhibition_city,
               COALESCE(f.entry_fee, 0) AS entry_fee
        FROM ticket_sold t
        JOIN exhibition_detail e ON e.exhibition_code = t.exhibition_code
        LEFT JOIN processing_fee f ON f.exhibition_code = t.exhibition_code
        WHERE t.ticket_serial = ?
    """, (cur.lastrowid,)).fetchone())
    conn.close()
    return jsonify(row), 201


@app.route("/api/tickets/<int:serial>", methods=["DELETE"])
@require_auth
def delete_ticket(serial):
    conn = get_conn()
    cur = conn.execute("DELETE FROM ticket_sold WHERE ticket_serial = ?", (serial,))
    conn.commit()
    conn.close()
    if cur.rowcount == 0:
        return jsonify({"error": "Ticket record not found."}), 404
    return jsonify({"message": "Ticket record deleted."})


# ---------------------------------------------------------------------------
# 8. Customer Enquiry & Multi-Criteria Lookup Module
# ---------------------------------------------------------------------------
@app.route("/api/enquiries", methods=["GET"])
def list_enquiries():
    exh_code = request.args.get("exhibition_code", "")
    q = str(request.args.get("q", "")).strip()
    conn = get_conn()
    sql = """
        SELECT c.*, e.exhibition_title, e.exhibition_city
        FROM customer_enquiry c
        JOIN exhibition_detail e ON e.exhibition_code = c.exhibition_code
        WHERE 1=1
    """
    params = []
    if exh_code:
        sql += " AND c.exhibition_code = ?"
        params.append(exh_code)
    if q:
        sql += " AND (c.c_name LIKE ? OR c.c_city LIKE ? OR c.enquiry_description LIKE ? OR c.c_phone LIKE ?)"
        like = f"%{q}%"
        params.extend([like, like, like, like])
    sql += " ORDER BY c.serial_no DESC"
    rows = rows_to_list(conn.execute(sql, params).fetchall())
    conn.close()
    return jsonify(rows)


@app.route("/api/enquiries", methods=["POST"])
def create_enquiry():
    """Public or operator customer enquiry form."""
    data = request.get_json(silent=True) or {}
    exh_code, err = parse_positive_int(data.get("exhibition_code"), "Exhibition")
    if err:
        return jsonify({"error": err}), 400
    c_name = str(data.get("c_name", "")).strip()
    c_add = str(data.get("c_add", "")).strip()
    c_city = str(data.get("c_city", "")).strip()
    c_phone = str(data.get("c_phone", "")).strip()
    desc = str(data.get("enquiry_description", "")).strip()
    enquiry_date = str(data.get("enquiry_date", "")).strip() or datetime.now().strftime("%Y-%m-%d")
    comment = str(data.get("comment", "")).strip()

    if not all([c_name, c_phone, desc]):
        return jsonify({"error": "Customer name, phone, and enquiry description are required."}), 400

    conn = get_conn()
    exists = conn.execute("SELECT 1 FROM exhibition_detail WHERE exhibition_code = ?", (exh_code,)).fetchone()
    if not exists:
        conn.close()
        return jsonify({"error": "Exhibition not found."}), 404

    cur = conn.execute("""
        INSERT INTO customer_enquiry (
            exhibition_code, c_name, c_add, c_city, c_phone,
            enquiry_description, enquiry_date, comment
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    """, (exh_code, c_name, c_add, c_city, c_phone, desc, enquiry_date, comment))
    conn.commit()
    row = row_to_dict(conn.execute("""
        SELECT c.*, e.exhibition_title
        FROM customer_enquiry c
        JOIN exhibition_detail e ON e.exhibition_code = c.exhibition_code
        WHERE c.serial_no = ?
    """, (cur.lastrowid,)).fetchone())
    conn.close()
    return jsonify(row), 201


@app.route("/api/enquiries/<int:serial_no>", methods=["PUT"])
@require_auth
def update_enquiry_comment(serial_no):
    data = request.get_json(silent=True) or {}
    comment = str(data.get("comment", "")).strip()
    conn = get_conn()
    cur = conn.execute("UPDATE customer_enquiry SET comment = ? WHERE serial_no = ?", (comment, serial_no))
    conn.commit()
    conn.close()
    if cur.rowcount == 0:
        return jsonify({"error": "Enquiry not found."}), 404
    return jsonify({"serial_no": serial_no, "comment": comment})


# ---------------------------------------------------------------------------
# 9. Report Generation Module (All 6 Reports + CSV Export)
# ---------------------------------------------------------------------------
def build_report(report_type, exh_code="", stall_no=""):
    conn = get_conn()
    title = ""
    columns = []
    rows = []
    summary = {}

    if report_type == "exhibitions":
        title = "Report of Exhibitions Organized"
        columns = [
            ("exhibition_code", "Code"),
            ("exhibition_title", "Title"),
            ("exhibition_place", "Venue"),
            ("exhibition_city", "City"),
            ("exhibition_date_start", "Start Date"),
            ("exhibition_date_end", "End Date"),
            ("manager_name", "Manager"),
            ("manager_contact", "Contact"),
        ]
        sql = "SELECT * FROM exhibition_detail ORDER BY exhibition_date_start ASC"
        rows = rows_to_list(conn.execute(sql).fetchall())
        summary = {"Total Exhibitions": len(rows)}

    elif report_type == "applications":
        title = "Report of Applications Accepted"
        columns = [
            ("form_no", "Form No."),
            ("exhibition_title", "Exhibition"),
            ("company_name", "Company"),
            ("company_city", "City"),
            ("company_phone", "Phone"),
            ("contact_person", "Contact Person"),
            ("service_product", "Product / Service"),
            ("status", "Status"),
        ]
        sql = """
            SELECT a.*, e.exhibition_title
            FROM company_application a
            JOIN exhibition_detail e ON e.exhibition_code = a.exhibition_code
            WHERE 1=1
        """
        params = []
        if exh_code:
            sql += " AND a.exhibition_code = ?"
            params.append(exh_code)
        sql += " ORDER BY a.form_no ASC"
        rows = rows_to_list(conn.execute(sql, params).fetchall())
        approved = sum(1 for r in rows if r["status"] == "Approved")
        summary = {"Total Applications": len(rows), "Approved": approved, "Pending": sum(1 for r in rows if r["status"] == "Pending")}

    elif report_type == "stalls":
        title = "Report of Stalls Allotted"
        columns = [
            ("stall_no", "Stall No."),
            ("exhibition_title", "Exhibition"),
            ("form_no", "Form No."),
            ("company_name", "Company"),
            ("stall_person", "Representative"),
            ("stall_contact_no", "Contact"),
            ("status", "Status"),
        ]
        sql = """
            SELECT s.*, e.exhibition_title, a.company_name
            FROM stall s
            JOIN exhibition_detail e ON e.exhibition_code = s.exhibition_code
            JOIN company_application a ON a.form_no = s.form_no
            WHERE 1=1
        """
        params = []
        if exh_code:
            sql += " AND s.exhibition_code = ?"
            params.append(exh_code)
        sql += " ORDER BY s.exhibition_code ASC, s.stall_no ASC"
        rows = rows_to_list(conn.execute(sql, params).fetchall())
        summary = {"Total Stalls Allotted": len(rows)}

    elif report_type == "sales":
        title = "Report of Sales on Stall"
        columns = [
            ("bill_no", "Bill No."),
            ("exhibition_title", "Exhibition"),
            ("stall_no", "Stall No."),
            ("particular", "Particular"),
            ("quantity", "Qty"),
            ("rate", "Rate (INR)"),
            ("total", "Total (INR)"),
            ("sale_date", "Sale Date"),
        ]
        sql = """
            SELECT p.*, e.exhibition_title
            FROM product_sold p
            JOIN exhibition_detail e ON e.exhibition_code = p.exhibition_code
            WHERE 1=1
        """
        params = []
        if exh_code:
            sql += " AND p.exhibition_code = ?"
            params.append(exh_code)
        if stall_no:
            sql += " AND p.stall_no = ?"
            params.append(stall_no)
        sql += " ORDER BY p.bill_no DESC"
        rows = rows_to_list(conn.execute(sql, params).fetchall())
        grand = round(sum(float(r["total"]) for r in rows), 2)
        summary = {"Total Bills": len(rows), "Grand Sales Total (INR)": grand}

    elif report_type == "enquiries":
        title = "Report of Customer Enquiries"
        columns = [
            ("serial_no", "ID"),
            ("exhibition_title", "Exhibition"),
            ("c_name", "Customer"),
            ("c_city", "City"),
            ("c_phone", "Phone"),
            ("enquiry_description", "Enquiry"),
            ("enquiry_date", "Date"),
            ("comment", "Notes"),
        ]
        sql = """
            SELECT c.*, e.exhibition_title
            FROM customer_enquiry c
            JOIN exhibition_detail e ON e.exhibition_code = c.exhibition_code
            WHERE 1=1
        """
        params = []
        if exh_code:
            sql += " AND c.exhibition_code = ?"
            params.append(exh_code)
        sql += " ORDER BY c.serial_no DESC"
        rows = rows_to_list(conn.execute(sql, params).fetchall())
        summary = {"Total Enquiries": len(rows)}

    elif report_type == "revenue":
        title = "Ticket & Revenue Summary Report"
        columns = [
            ("exhibition_code", "Code"),
            ("exhibition_title", "Exhibition"),
            ("entry_fee", "Entry Fee (INR)"),
            ("tickets_sold", "Tickets Sold"),
            ("ticket_revenue", "Ticket Revenue (INR)"),
            ("stall_sales", "Stall Sales (INR)"),
            ("combined_revenue", "Combined Total (INR)"),
        ]
        sql = """
            SELECT e.exhibition_code, e.exhibition_title,
                   COALESCE(f.entry_fee, 0) AS entry_fee,
                   COALESCE((SELECT SUM(t.ticket_sold) FROM ticket_sold t WHERE t.exhibition_code = e.exhibition_code), 0) AS tickets_sold,
                   ROUND(COALESCE((SELECT SUM(t.amount_collected) FROM ticket_sold t WHERE t.exhibition_code = e.exhibition_code), 0), 2) AS ticket_revenue,
                   ROUND(COALESCE((SELECT SUM(p.total) FROM product_sold p WHERE p.exhibition_code = e.exhibition_code), 0), 2) AS stall_sales
            FROM exhibition_detail e
            LEFT JOIN processing_fee f ON f.exhibition_code = e.exhibition_code
            WHERE 1=1
        """
        params = []
        if exh_code:
            sql += " AND e.exhibition_code = ?"
            params.append(exh_code)
        sql += " ORDER BY e.exhibition_code ASC"
        rows = rows_to_list(conn.execute(sql, params).fetchall())
        for r in rows:
            r["combined_revenue"] = round(float(r["ticket_revenue"]) + float(r["stall_sales"]), 2)
        summary = {
            "Total Tickets": sum(int(r["tickets_sold"]) for r in rows),
            "Ticket Revenue (INR)": round(sum(float(r["ticket_revenue"]) for r in rows), 2),
            "Stall Sales (INR)": round(sum(float(r["stall_sales"]) for r in rows), 2),
            "Grand Total (INR)": round(sum(float(r["combined_revenue"]) for r in rows), 2),
        }
    else:
        conn.close()
        return None

    conn.close()
    return {
        "type": report_type,
        "title": title,
        "generated_at": datetime.now().strftime("%Y-%m-%d %H:%M"),
        "columns": [{"key": k, "label": lbl} for k, lbl in columns],
        "rows": rows,
        "summary": summary,
    }


@app.route("/api/reports/<report_type>", methods=["GET"])
def get_report(report_type):
    exh_code = request.args.get("exhibition_code", "")
    stall_no = request.args.get("stall_no", "")
    fmt = request.args.get("format", "json")
    rep = build_report(report_type, exh_code, stall_no)
    if rep is None:
        return jsonify({"error": "Invalid report type."}), 404

    if fmt == "csv":
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow([c["label"] for c in rep["columns"]])
        for r in rep["rows"]:
            writer.writerow([r.get(c["key"], "") for c in rep["columns"]])
        return Response(
            buf.getvalue(),
            mimetype="text/csv",
            headers={"Content-Disposition": f"attachment; filename=tradefair_{report_type}_report.csv"},
        )

    return jsonify(rep)


# ---------------------------------------------------------------------------
# Serve Built React Frontend (for single-command demo)
# ---------------------------------------------------------------------------
@app.route("/", defaults={"path": ""})
@app.route("/<path:path>")
def serve_spa(path):
    if app.static_folder and os.path.isdir(app.static_folder):
        full = os.path.join(app.static_folder, path)
        if path and os.path.isfile(full):
            return send_from_directory(app.static_folder, path)
        index_file = os.path.join(app.static_folder, "index.html")
        if os.path.isfile(index_file):
            return send_from_directory(app.static_folder, "index.html")
    return jsonify({
        "message": "Trade Fair Automation System API is running.",
        "frontend": "Run 'npm run dev' inside frontend/ or build frontend/dist/.",
    })


if __name__ == "__main__":
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port, debug=False)

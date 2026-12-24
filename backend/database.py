"""SQLite3 database schema (8 normalized tables) and realistic seed data."""

import os
import sqlite3
from auth import hash_password

DB_PATH = os.environ.get(
    "TF_DB_PATH",
    os.path.join(os.path.dirname(os.path.abspath(__file__)), "tradefair.db"),
)


def get_conn():
    db_dir = os.path.dirname(DB_PATH)
    if db_dir:
        os.makedirs(db_dir, exist_ok=True)
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA foreign_keys = ON;")
    return conn


def init_db():
    conn = get_conn()
    cur = conn.cursor()

    # Table 1: EXHIBITION_DETAIL
    cur.execute("""
        CREATE TABLE IF NOT EXISTS exhibition_detail (
            exhibition_code INTEGER PRIMARY KEY AUTOINCREMENT,
            exhibition_title TEXT NOT NULL,
            exhibition_place TEXT NOT NULL,
            exhibition_address TEXT NOT NULL DEFAULT '',
            exhibition_date_start TEXT NOT NULL,
            exhibition_date_end TEXT NOT NULL,
            exhibition_city TEXT NOT NULL,
            manager_name TEXT NOT NULL DEFAULT '',
            manager_contact TEXT NOT NULL DEFAULT '',
            manager_mail TEXT NOT NULL DEFAULT '',
            comment TEXT NOT NULL DEFAULT ''
        );
    """)

    # Table 2: COMPANY_APPLICATION
    cur.execute("""
        CREATE TABLE IF NOT EXISTS company_application (
            form_no INTEGER PRIMARY KEY AUTOINCREMENT,
            exhibition_code INTEGER NOT NULL,
            company_name TEXT NOT NULL,
            company_address TEXT NOT NULL DEFAULT '',
            company_city TEXT NOT NULL DEFAULT '',
            company_phone TEXT NOT NULL,
            company_email TEXT NOT NULL DEFAULT '',
            company_site TEXT NOT NULL DEFAULT '',
            contact_person TEXT NOT NULL,
            service_product TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'Pending',
            FOREIGN KEY (exhibition_code) REFERENCES exhibition_detail(exhibition_code) ON DELETE CASCADE
        );
    """)

    # Table 3: PROCESSING_FEE
    cur.execute("""
        CREATE TABLE IF NOT EXISTS processing_fee (
            exhibition_code INTEGER PRIMARY KEY,
            application_fee REAL NOT NULL DEFAULT 0,
            stall_fee REAL NOT NULL DEFAULT 0,
            entry_fee REAL NOT NULL DEFAULT 0,
            place_fee REAL NOT NULL DEFAULT 0,
            FOREIGN KEY (exhibition_code) REFERENCES exhibition_detail(exhibition_code) ON DELETE CASCADE
        );
    """)

    # Table 4: STALL
    cur.execute("""
        CREATE TABLE IF NOT EXISTS stall (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            exhibition_code INTEGER NOT NULL,
            form_no INTEGER NOT NULL,
            stall_no INTEGER NOT NULL,
            stall_person TEXT NOT NULL,
            stall_contact_no TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'Allotted',
            UNIQUE(exhibition_code, stall_no),
            FOREIGN KEY (exhibition_code) REFERENCES exhibition_detail(exhibition_code) ON DELETE CASCADE,
            FOREIGN KEY (form_no) REFERENCES company_application(form_no) ON DELETE CASCADE
        );
    """)

    # Table 5: PRODUCT_SOLD (Sales & Billing)
    cur.execute("""
        CREATE TABLE IF NOT EXISTS product_sold (
            bill_no INTEGER PRIMARY KEY AUTOINCREMENT,
            exhibition_code INTEGER NOT NULL,
            stall_no INTEGER NOT NULL,
            particular TEXT NOT NULL,
            quantity INTEGER NOT NULL CHECK(quantity > 0),
            rate REAL NOT NULL CHECK(rate > 0),
            total REAL NOT NULL,
            sale_date TEXT NOT NULL,
            FOREIGN KEY (exhibition_code) REFERENCES exhibition_detail(exhibition_code) ON DELETE CASCADE
        );
    """)

    # Table 6: TICKET_SOLD
    cur.execute("""
        CREATE TABLE IF NOT EXISTS ticket_sold (
            ticket_serial INTEGER PRIMARY KEY AUTOINCREMENT,
            exhibition_code INTEGER NOT NULL,
            ticket_date TEXT NOT NULL,
            ticket_sold INTEGER NOT NULL CHECK(ticket_sold > 0),
            amount_collected REAL NOT NULL DEFAULT 0,
            FOREIGN KEY (exhibition_code) REFERENCES exhibition_detail(exhibition_code) ON DELETE CASCADE
        );
    """)

    # Table 7: CUSTOMER_ENQUIRY
    cur.execute("""
        CREATE TABLE IF NOT EXISTS customer_enquiry (
            serial_no INTEGER PRIMARY KEY AUTOINCREMENT,
            exhibition_code INTEGER NOT NULL,
            c_name TEXT NOT NULL,
            c_add TEXT NOT NULL DEFAULT '',
            c_city TEXT NOT NULL DEFAULT '',
            c_phone TEXT NOT NULL,
            enquiry_description TEXT NOT NULL,
            enquiry_date TEXT NOT NULL,
            comment TEXT NOT NULL DEFAULT '',
            FOREIGN KEY (exhibition_code) REFERENCES exhibition_detail(exhibition_code) ON DELETE CASCADE
        );
    """)

    # Table 8: LOGIN
    cur.execute("""
        CREATE TABLE IF NOT EXISTS login (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT NOT NULL UNIQUE,
            password_hash TEXT NOT NULL,
            role TEXT NOT NULL DEFAULT 'admin'
        );
    """)

    # Seed default users if empty
    if cur.execute("SELECT COUNT(*) FROM login").fetchone()[0] == 0:
        cur.execute(
            "INSERT INTO login (username, password_hash, role) VALUES (?, ?, ?)",
            ("admin", hash_password("admin123"), "admin"),
        )
        cur.execute(
            "INSERT INTO login (username, password_hash, role) VALUES (?, ?, ?)",
            ("operator", hash_password("operator123"), "operator"),
        )

    # Seed realistic demo trade fair records if empty
    if cur.execute("SELECT COUNT(*) FROM exhibition_detail").fetchone()[0] == 0:
        exhibitions = [
            (
                "Purvanchal Mega Trade Fair 2027",
                "TD College Exhibition Ground",
                "Olandganj Main Road, Near Station Crossing",
                "2027-01-12",
                "2027-01-20",
                "Jaunpur",
                "Rajesh Srivastava",
                "9839012345",
                "rajesh@purvanchalfair.in",
                "Annual multi-sector consumer, electronics, and handloom exhibition.",
            ),
            (
                "UP Tech & Startup Expo 2027",
                "Indira Gandhi Pratishthan",
                "Vibhuti Khand, Gomti Nagar",
                "2027-02-05",
                "2027-02-10",
                "Lucknow",
                "Ananya Verma",
                "9415023456",
                "ananya@uptechexpo.in",
                "Software demos, robotics pavilions, and student startup showcases.",
            ),
            (
                "Kashi Handicraft & Silk Utsav",
                "Trade Facilitation Centre (TFC)",
                "Bada Lalpur, Ring Road",
                "2027-03-01",
                "2027-03-08",
                "Varanasi",
                "Mahesh Tripathi",
                "9935034567",
                "mahesh@kashiutsav.in",
                "Heritage Banarasi textiles, brassware, pottery, and artisan stalls.",
            ),
        ]
        cur.executemany("""
            INSERT INTO exhibition_detail (
                exhibition_title, exhibition_place, exhibition_address,
                exhibition_date_start, exhibition_date_end, exhibition_city,
                manager_name, manager_contact, manager_mail, comment
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, exhibitions)

        fees = [
            (1, 500, 12000, 40, 2500),
            (2, 1000, 22000, 100, 5000),
            (3, 400, 9500, 30, 1800),
        ]
        cur.executemany("""
            INSERT INTO processing_fee (exhibition_code, application_fee, stall_fee, entry_fee, place_fee)
            VALUES (?, ?, ?, ?, ?)
        """, fees)

        apps = [
            (1, "Bharat Agro Foods Pvt. Ltd.", "14 Industrial Area, Naini", "Prayagraj", "9838111222", "sales@bharatagro.in", "www.bharatagro.in", "Suresh Yadav", "Organic Spices & Packaged Foods", "Approved"),
            (1, "Jaunpur Solar Solutions", "Civil Lines, Court Road", "Jaunpur", "9450222333", "info@jaunpursolar.in", "www.jaunpursolar.in", "Amit Tiwari", "Rooftop Solar Panels & Inverters", "Approved"),
            (1, "Gomti Home Appliances", "Polytechnic Chauraha", "Jaunpur", "9918333444", "contact@gomtihome.in", "www.gomtihome.in", "Neha Gupta", "Kitchen & Smart Home Electronics", "Approved"),
            (1, "Aavishkar Handloom Co-op", "Mubarakpur Road", "Azamgarh", "9794444555", "aavishkar@handloom.in", "", "Imran Ansari", "Handwoven Sarees & Kurta Fabrics", "Pending"),
            (2, "NovaByte Software Labs", "IT Park Phase 2, Gomti Nagar", "Lucknow", "9616555666", "hello@novabyte.in", "www.novabyte.in", "Priya Sharma", "Cloud Billing & ERP Solutions", "Approved"),
            (2, "RoboKriti Automation", "Lanka Main Road", "Varanasi", "9415666777", "team@robokriti.in", "www.robokriti.in", "Rohan Mishra", "Educational Robotics Kits", "Pending"),
            (3, "Banaras Silk Heritage", "Chowk Weaver Lane", "Varanasi", "9839777888", "orders@banarassilk.in", "www.banarassilk.in", "Kailash Maurya", "Pure Zari Banarasi Silk Sarees", "Approved"),
            (3, "Awadh Brass & Craft", "Katghar Market", "Moradabad", "9451888999", "craft@awadhbrass.in", "", "Deepak Chauhan", "Handcrafted Brass Decor Items", "Pending"),
        ]
        cur.executemany("""
            INSERT INTO company_application (
                exhibition_code, company_name, company_address, company_city,
                company_phone, company_email, company_site, contact_person,
                service_product, status
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        """, apps)

        stalls = [
            (1, 1, 101, "Suresh Yadav", "9838111222", "Allotted"),
            (1, 2, 102, "Amit Tiwari", "9450222333", "Allotted"),
            (1, 3, 103, "Neha Gupta", "9918333444", "Allotted"),
            (2, 5, 201, "Priya Sharma", "9616555666", "Allotted"),
            (3, 7, 301, "Kailash Maurya", "9839777888", "Allotted"),
        ]
        cur.executemany("""
            INSERT INTO stall (exhibition_code, form_no, stall_no, stall_person, stall_contact_no, status)
            VALUES (?, ?, ?, ?, ?, ?)
        """, stalls)

        sales = [
            (1, 101, "Organic Turmeric & Masala Gift Pack", 6, 350.0, 2100.0, "2026-12-20 11:30"),
            (1, 102, "Solar Lantern LED Kit", 4, 850.0, 3400.0, "2026-12-21 14:15"),
            (1, 103, "Smart Electric Kettle 1.8L", 3, 1250.0, 3750.0, "2026-12-22 16:40"),
            (2, 201, "Annual POS License Voucher", 2, 4500.0, 9000.0, "2026-12-23 12:10"),
            (3, 301, "Zari Silk Stole", 5, 1600.0, 8000.0, "2026-12-24 15:20"),
        ]
        cur.executemany("""
            INSERT INTO product_sold (exhibition_code, stall_no, particular, quantity, rate, total, sale_date)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        """, sales)

        tickets = [
            (1, "2026-12-20 10:00", 145, 5800.0),
            (1, "2026-12-21 10:15", 210, 8400.0),
            (2, "2026-12-22 09:45", 95, 9500.0),
            (3, "2026-12-23 11:00", 180, 5400.0),
        ]
        cur.executemany("""
            INSERT INTO ticket_sold (exhibition_code, ticket_date, ticket_sold, amount_collected)
            VALUES (?, ?, ?, ?)
        """, tickets)

        enquiries = [
            (1, "Ramesh Singh", "Shastri Nagar", "Jaunpur", "9839001122", "What are the daily opening and closing timings for visitors?", "2026-12-20", "Informed 10:00 AM to 8:30 PM."),
            (1, "Kavita Pandey", "Line Bazar", "Jaunpur", "9415112233", "Is parking available near Gate 2 for four-wheelers?", "2026-12-21", "Free visitor parking next to ground."),
            (2, "Vivek Dubey", "Aliganj", "Lucknow", "9794223344", "Can final-year BCA students book a startup demo booth at discounted fee?", "2026-12-22", "Pending manager confirmation."),
            (3, "Meera Joshi", "Sigra", "Varanasi", "9918445566", "Which stall offers pure Banarasi silk stoles in bulk?", "2026-12-23", "Directed to Stall 301."),
        ]
        cur.executemany("""
            INSERT INTO customer_enquiry (
                exhibition_code, c_name, c_add, c_city, c_phone,
                enquiry_description, enquiry_date, comment
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
        """, enquiries)

    conn.commit()
    conn.close()

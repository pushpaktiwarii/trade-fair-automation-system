# Trade Fair Automation System

Full-stack web application built strictly according to the approved BCA Project-1 Report (**[Trade_Fair_Automation_System_Report.pdf](./Trade_Fair_Automation_System_Report.pdf)**).

## Project & Developer Details
- **Project Title:** Trade Fair Automation System
- **Registration / Roll Number:** PU24/184296
- **Developer / Student Name:** Vishal Dwivedi
- **Father's Name:** Daya Shankar Dwivedi
- **Supervisor / Guide:** Dr. Abhishek Kumar
- **Technology Stack:** React JS, Python
- **College:** Maa Gujarati Mahavidyalaya, Jaunpur
- **University:** Veer Bahadur Singh Purvanchal University, Jaunpur

## Folder Structure
```text
new/
├── Trade_Fair_Automation_System_Report.pdf
├── README.md
├── backend/
│   ├── app.py              # Flask REST API server (all 9 modules & 6 reports)
│   ├── database.py         # SQLite3 schema (8 normalized tables) & demo seed data
│   ├── auth.py             # PBKDF2-SHA256 hashing & HMAC signed session tokens
│   ├── requirements.txt    # flask, flask-cors
│   └── tradefair.db        # Auto-created SQLite database on first start
└── frontend/
    ├── index.html
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── main.jsx
        ├── api.js
        ├── styles.css
        ├── App.jsx
        └── components/
            ├── Icons.jsx
            ├── Dashboard.jsx
            ├── Exhibitions.jsx
            ├── Fees.jsx
            ├── Applications.jsx
            ├── Stalls.jsx
            ├── Sales.jsx
            ├── Tickets.jsx
            ├── Enquiries.jsx
            ├── Reports.jsx
            ├── AboutDeveloper.jsx
            ├── LoginModal.jsx
            └── PrintSlipModal.jsx
```

## Database Tables (8 Normalized Tables)
1. `exhibition_detail`
2. `company_application`
3. `processing_fee`
4. `stall` (`UNIQUE(exhibition_code, stall_no)`)
5. `product_sold`
6. `ticket_sold`
7. `customer_enquiry`
8. `login`

## Demo Login Credentials
- **Admin:** `admin` / `admin123`
- **Operator:** `operator` / `operator123`

## How to Run (Step-by-Step)

### Option A — Single-Command Production Mode (Recommended for Demo/Viva)
```powershell
cd backend
pip install -r requirements.txt
python app.py
```
Then open **http://127.0.0.1:5000** in your browser (Flask serves both the REST API and the built React frontend from `frontend/dist/`).

### Option B — Development Mode (Two Terminals)
**Terminal 1 (Backend):**
```powershell
cd backend
pip install -r requirements.txt
python app.py
```
**Terminal 2 (Frontend):**
```powershell
cd frontend
npm install
npm run dev
```
Then open **http://localhost:5173** in your browser.

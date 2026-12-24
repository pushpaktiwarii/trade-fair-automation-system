import React from 'react';
import { IconInfo } from './Icons.jsx';

export default function AboutDeveloper() {
  return (
    <div>
      <div className="dev-card" style={{ marginBottom: 20 }}>
        <h2 style={{ color: 'var(--navy)', fontSize: 20, marginBottom: 6, display: 'flex', alignItems: 'center', gap: 8 }}>
          <IconInfo size={20} /> Project &amp; Developer Details
        </h2>
        <p style={{ color: 'var(--muted)', fontSize: 13.5 }}>
          Developed as a full-stack BCA Project-1 web application strictly following the approved Trade Fair Automation System specification, ER model, DFDs, and relational database design.
        </p>
        <div className="dev-grid">
          <div className="dev-item">
            <span>Project Title</span>
            <strong>Trade Fair Automation System</strong>
          </div>
          <div className="dev-item">
            <span>Registration / Roll Number</span>
            <strong>PU24/184296</strong>
          </div>
          <div className="dev-item">
            <span>Developer / Student Name</span>
            <strong>Vishal Dwivedi</strong>
          </div>
          <div className="dev-item">
            <span>Father&apos;s Name</span>
            <strong>Daya Shankar Dwivedi</strong>
          </div>
          <div className="dev-item">
            <span>Supervisor / Guide</span>
            <strong>Dr. Abhishek Kumar</strong>
          </div>
          <div className="dev-item">
            <span>Technology Stack</span>
            <strong>React JS, Python</strong>
          </div>
        </div>
      </div>

      <div className="two-col">
        <div className="card">
          <div className="card-header">
            <div className="card-title">System Modules Covered</div>
          </div>
          <div className="card-body">
            <ul style={{ paddingLeft: 18, fontSize: 13.5, lineHeight: 1.8, color: '#334155' }}>
              <li><strong>Login &amp; Authentication:</strong> PBKDF2-SHA256 hashed passwords &amp; signed tokens</li>
              <li><strong>Exhibition Management:</strong> Full CRUD with start/end date validation</li>
              <li><strong>Processing Fee Setup:</strong> Application, stall, entry &amp; place fee configuration</li>
              <li><strong>Company Applications:</strong> Public &amp; admin stall requests with status tracking</li>
              <li><strong>Stall Allotment:</strong> Conflict-free booking with printable allotment slips</li>
              <li><strong>Sale &amp; Billing:</strong> Automatic total calculation &amp; itemized customer bills</li>
              <li><strong>Ticket Sales:</strong> Sequential tickets linked to live exhibition entry fees</li>
              <li><strong>Enquiries &amp; Lookup:</strong> Multi-criteria search across fairs, stalls &amp; applications</li>
              <li><strong>Reports:</strong> 6 live analytical reports with Print &amp; CSV export</li>
            </ul>
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div className="card-title">Academic Affiliation &amp; Database</div>
          </div>
          <div className="card-body">
            <p style={{ fontSize: 13.5, color: '#334155', marginBottom: 12 }}>
              <strong>College:</strong> Maa Gujarati Mahavidyalaya, Jaunpur<br />
              <strong>University:</strong> Veer Bahadur Singh Purvanchal University, Jaunpur<br />
              <strong>Program:</strong> Bachelor of Computer Applications (BCA Project - 1)<br />
              <strong>Database Engine:</strong> SQLite 3 (8 Normalized Tables with Foreign Keys)
            </p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {[
                'exhibition_detail',
                'company_application',
                'processing_fee',
                'stall',
                'product_sold',
                'ticket_sold',
                'customer_enquiry',
                'login',
              ].map((t) => (
                <span key={t} className="badge badge-navy">{t}</span>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import { apiRequest, formatINR } from '../api.js';
import { IconCalendar, IconChart, IconFileText, IconReceipt, IconStore, IconTicket } from './Icons.jsx';

export default function Dashboard({ onNavigate, refreshKey }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    apiRequest('/dashboard')
      .then((res) => { if (active) setData(res); })
      .catch(() => {})
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [refreshKey]);

  const stats = data?.stats || {};
  const chart = data?.exhibition_chart || [];
  const maxCombined = Math.max(
    1,
    ...chart.map((c) => Number(c.sales_revenue || 0) + Number(c.ticket_revenue || 0))
  );

  return (
    <div>
      <div className="hero-banner">
        <div>
          <div className="hero-eyebrow">BCA Project - 1 • React JS &amp; Python</div>
          <h1>Trade Fair Automation System</h1>
          <p>
            Manage exhibitions, processing fees, company stall applications, conflict-free stall allotments,
            entry ticketing, stall billing, customer enquiries, and analytical reports from one unified dashboard.
          </p>
        </div>
        <div className="hero-actions">
          <button className="btn btn-gold" onClick={() => onNavigate('applications')}>
            <IconFileText size={16} /> Apply for Stall
          </button>
          <button className="btn btn-outline" style={{ background: 'rgba(255,255,255,0.12)', color: '#fff', borderColor: 'rgba(255,255,255,0.35)' }} onClick={() => onNavigate('reports')}>
            <IconChart size={16} /> View Reports
          </button>
        </div>
      </div>

      <div className="kpi-grid">
        <div className="kpi-card">
          <span className="kpi-label">Exhibitions Organized</span>
          <span className="kpi-value">{loading ? '—' : stats.total_exhibitions}</span>
          <span className="kpi-meta">Active &amp; scheduled fairs</span>
        </div>
        <div className="kpi-card maroon">
          <span className="kpi-label">Company Applications</span>
          <span className="kpi-value">{loading ? '—' : stats.total_applications}</span>
          <span className="kpi-meta">{stats.approved_applications || 0} approved • {stats.pending_applications || 0} pending</span>
        </div>
        <div className="kpi-card gold">
          <span className="kpi-label">Stalls Allotted</span>
          <span className="kpi-value">{loading ? '—' : stats.total_stalls_allotted}</span>
          <span className="kpi-meta">Unique verified bookings</span>
        </div>
        <div className="kpi-card green">
          <span className="kpi-label">Stall Sales Revenue</span>
          <span className="kpi-value">{loading ? '—' : formatINR(stats.total_sales_revenue)}</span>
          <span className="kpi-meta">{stats.total_bills || 0} sales bills generated</span>
        </div>
        <div className="kpi-card">
          <span className="kpi-label">Tickets Sold</span>
          <span className="kpi-value">{loading ? '—' : stats.total_tickets_sold}</span>
          <span className="kpi-meta">{formatINR(stats.total_ticket_revenue)} collected</span>
        </div>
        <div className="kpi-card maroon">
          <span className="kpi-label">Customer Enquiries</span>
          <span className="kpi-value">{loading ? '—' : stats.total_enquiries}</span>
          <span className="kpi-meta">Logged visitor queries</span>
        </div>
      </div>

      <div className="two-col">
        <div className="card">
          <div className="card-header">
            <div className="card-title"><IconChart size={17} /> Exhibition Revenue Comparison</div>
            <button className="btn btn-outline btn-sm" onClick={() => onNavigate('reports')}>Full Report</button>
          </div>
          <div className="card-body">
            {chart.length === 0 ? (
              <p style={{ color: 'var(--muted)', fontSize: 13 }}>No exhibition data available yet.</p>
            ) : (
              chart.map((c) => {
                const total = Number(c.sales_revenue || 0) + Number(c.ticket_revenue || 0);
                const pct = Math.max(4, Math.round((total / maxCombined) * 100));
                return (
                  <div className="bar-row" key={c.exhibition_code}>
                    <div className="bar-label">
                      <span>{c.exhibition_title} ({c.exhibition_city})</span>
                      <span>{formatINR(total)}</span>
                    </div>
                    <div className="bar-track">
                      <div className="bar-fill" style={{ width: `${pct}%` }} />
                    </div>
                    <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 3 }}>
                      Stalls: {c.stalls} • Tickets: {c.tickets} • Sales: {formatINR(c.sales_revenue)} • Entry: {formatINR(c.ticket_revenue)}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header">
            <div className="card-title"><IconReceipt size={17} /> Quick Modules</div>
          </div>
          <div className="card-body" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <button className="btn btn-outline" style={{ justifyContent: 'flex-start' }} onClick={() => onNavigate('exhibitions')}>
              <IconCalendar size={16} /> Exhibitions
            </button>
            <button className="btn btn-outline" style={{ justifyContent: 'flex-start' }} onClick={() => onNavigate('stalls')}>
              <IconStore size={16} /> Allot Stall
            </button>
            <button className="btn btn-outline" style={{ justifyContent: 'flex-start' }} onClick={() => onNavigate('sales')}>
              <IconReceipt size={16} /> Stall Billing
            </button>
            <button className="btn btn-outline" style={{ justifyContent: 'flex-start' }} onClick={() => onNavigate('tickets')}>
              <IconTicket size={16} /> Issue Tickets
            </button>
          </div>
          <div className="card-body" style={{ borderTop: '1px solid var(--border)', paddingTop: 14 }}>
            <div style={{ fontSize: 12.5, fontWeight: 700, color: 'var(--maroon)', marginBottom: 6 }}>
              Recent Sales Bills
            </div>
            {(data?.recent_sales || []).length === 0 ? (
              <p style={{ fontSize: 12.5, color: 'var(--muted)' }}>No bills recorded yet.</p>
            ) : (
              (data?.recent_sales || []).map((s) => (
                <div key={s.bill_no} style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, padding: '5px 0', borderBottom: '1px dashed #e2e8f0' }}>
                  <span><strong>#{s.bill_no}</strong> {s.particular} (Stall {s.stall_no})</span>
                  <strong style={{ color: 'var(--navy)' }}>{formatINR(s.total)}</strong>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title"><IconCalendar size={17} /> Upcoming &amp; Active Trade Fairs</div>
          <button className="btn btn-outline btn-sm" onClick={() => onNavigate('exhibitions')}>Manage All</button>
        </div>
        <div className="card-body">
          <div className="exh-cards">
            {(data?.upcoming || []).map((ex) => (
              <div className="exh-card" key={ex.exhibition_code}>
                <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                  <h4>{ex.exhibition_title}</h4>
                  <span className="badge badge-navy">{ex.exhibition_city}</span>
                </div>
                <div className="exh-meta"><strong>Venue:</strong> {ex.exhibition_place}</div>
                <div className="exh-meta"><strong>Dates:</strong> {ex.exhibition_date_start} to {ex.exhibition_date_end}</div>
                <div className="exh-meta"><strong>Manager:</strong> {ex.manager_name} ({ex.manager_contact})</div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 4 }}>
                  <span className="badge badge-green">Entry: ₹{ex.entry_fee ?? 0}</span>
                  <span className="badge badge-amber">Stall: ₹{ex.stall_fee ?? 0}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Project & Developer Details on Main Page (NO serial number) */}
      <div className="dev-card">
        <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--maroon)', textTransform: 'uppercase', letterSpacing: 0.6 }}>
          Project &amp; Developer Information
        </div>
        <div className="dev-grid">
          <div className="dev-item"><span>Project Title</span><strong>Trade Fair Automation System</strong></div>
          <div className="dev-item"><span>Registration / Roll Number</span><strong>PU24/184296</strong></div>
          <div className="dev-item"><span>Developer / Student Name</span><strong>Vishal Dwivedi</strong></div>
          <div className="dev-item"><span>Father&apos;s Name</span><strong>Daya Shankar Dwivedi</strong></div>
          <div className="dev-item"><span>Supervisor / Guide</span><strong>Dr. Abhishek Kumar</strong></div>
          <div className="dev-item"><span>Technology Stack</span><strong>React JS, Python</strong></div>
        </div>
      </div>
    </div>
  );
}

import React, { useEffect, useState } from 'react';
import { apiRequest } from '../api.js';
import { IconFileText, IconSearch, IconTrash } from './Icons.jsx';

const emptyApp = {
  exhibition_code: '',
  company_name: '',
  company_address: '',
  company_city: '',
  company_phone: '',
  company_email: '',
  company_site: '',
  contact_person: '',
  service_product: '',
};

export default function Applications({ user, onRequireLogin, onToast, onDataChange }) {
  const [exhibitions, setExhibitions] = useState([]);
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState(emptyApp);
  const [filterExh, setFilterExh] = useState('');
  const [filterStatus, setFilterStatus] = useState('');
  const [query, setQuery] = useState('');
  const [error, setError] = useState('');

  async function loadAll(exh = filterExh, st = filterStatus, q = query) {
    try {
      const qs = new URLSearchParams();
      if (exh) qs.set('exhibition_code', exh);
      if (st) qs.set('status', st);
      if (q) qs.set('q', q);
      const [exhs, apps] = await Promise.all([
        apiRequest('/exhibitions'),
        apiRequest(`/applications?${qs.toString()}`),
      ]);
      setExhibitions(exhs);
      setRows(apps);
      if (exhs.length > 0 && !form.exhibition_code) {
        setForm((p) => ({ ...p, exhibition_code: String(exhs[0].exhibition_code) }));
      }
    } catch (err) {
      onToast(err.message, 'error');
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    try {
      const created = await apiRequest('/applications', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      onToast(`Application submitted! Assigned Form No. #${created.form_no}`);
      setForm({ ...emptyApp, exhibition_code: form.exhibition_code });
      await loadAll();
      onDataChange();
    } catch (err) {
      setError(err.message);
    }
  }

  async function changeStatus(formNo, status) {
    if (!user) return onRequireLogin();
    try {
      await apiRequest(`/applications/${formNo}/status`, {
        method: 'PUT',
        body: JSON.stringify({ status }),
      });
      onToast(`Application #${formNo} marked as ${status}.`);
      await loadAll();
      onDataChange();
    } catch (err) {
      onToast(err.message, 'error');
    }
  }

  async function handleDelete(formNo) {
    if (!user) return onRequireLogin();
    if (!window.confirm(`Delete application Form #${formNo}?`)) return;
    try {
      await apiRequest(`/applications/${formNo}`, { method: 'DELETE' });
      onToast('Application deleted.');
      await loadAll();
      onDataChange();
    } catch (err) {
      onToast(err.message, 'error');
    }
  }

  const update = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  return (
    <div>
      <div className="card">
        <div className="card-header">
          <div className="card-title"><IconFileText size={17} /> Company Stall Application Form</div>
          <span className="badge badge-green">Open for Public &amp; Admin Submission</span>
        </div>
        <div className="card-body">
          {error && <div className="alert alert-error">{error}</div>}
          <form onSubmit={handleSubmit}>
            <div className="form-grid">
              <div className="form-field">
                <label>Exhibition *</label>
                <select value={form.exhibition_code} onChange={(e) => update('exhibition_code', e.target.value)} required>
                  <option value="">— Choose Exhibition —</option>
                  {exhibitions.map((ex) => (
                    <option key={ex.exhibition_code} value={ex.exhibition_code}>
                      {ex.exhibition_title} ({ex.exhibition_city})
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label>Company / Business Name *</label>
                <input value={form.company_name} onChange={(e) => update('company_name', e.target.value)} placeholder="e.g., Ganga Electronics Pvt. Ltd." required />
              </div>
              <div className="form-field">
                <label>Contact Person *</label>
                <input value={form.contact_person} onChange={(e) => update('contact_person', e.target.value)} placeholder="Representative name" required />
              </div>
              <div className="form-field">
                <label>Phone Number *</label>
                <input value={form.company_phone} onChange={(e) => update('company_phone', e.target.value)} placeholder="10-digit mobile number" required />
              </div>
              <div className="form-field">
                <label>Email Address</label>
                <input type="email" value={form.company_email} onChange={(e) => update('company_email', e.target.value)} placeholder="contact@company.in" />
              </div>
              <div className="form-field">
                <label>City</label>
                <input value={form.company_city} onChange={(e) => update('company_city', e.target.value)} placeholder="e.g., Varanasi" />
              </div>
              <div className="form-field">
                <label>Website (Optional)</label>
                <input value={form.company_site} onChange={(e) => update('company_site', e.target.value)} placeholder="www.company.in" />
              </div>
              <div className="form-field">
                <label>Product / Service to Exhibit *</label>
                <input value={form.service_product} onChange={(e) => update('service_product', e.target.value)} placeholder="e.g., Handicrafts, Electronics" required />
              </div>
              <div className="form-field full">
                <label>Company Address</label>
                <input value={form.company_address} onChange={(e) => update('company_address', e.target.value)} placeholder="Full office/shop address" />
              </div>
            </div>
            <div className="form-actions">
              <button type="submit" className="btn btn-primary">Submit Stall Application</button>
            </div>
          </form>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title">Submitted Applications ({rows.length})</div>
          <div className="toolbar">
            <div className="search-box" style={{ minWidth: 170 }}>
              <IconSearch size={14} />
              <input value={query} onChange={(e) => { setQuery(e.target.value); loadAll(filterExh, filterStatus, e.target.value); }} placeholder="Search company..." />
            </div>
            <select className="select-sm" value={filterExh} onChange={(e) => { setFilterExh(e.target.value); loadAll(e.target.value, filterStatus, query); }}>
              <option value="">All Exhibitions</option>
              {exhibitions.map((ex) => (
                <option key={ex.exhibition_code} value={ex.exhibition_code}>{ex.exhibition_title}</option>
              ))}
            </select>
            <select className="select-sm" value={filterStatus} onChange={(e) => { setFilterStatus(e.target.value); loadAll(filterExh, e.target.value, query); }}>
              <option value="">All Status</option>
              <option value="Pending">Pending</option>
              <option value="Approved">Approved</option>
              <option value="Rejected">Rejected</option>
            </select>
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Form #</th>
                <th>Company &amp; Product</th>
                <th>Exhibition</th>
                <th>Contact</th>
                <th>Status</th>
                <th>Stall</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr><td colSpan={7} className="empty-cell">No applications found.</td></tr>
              ) : rows.map((a) => (
                <tr key={a.form_no}>
                  <td><strong>#{a.form_no}</strong></td>
                  <td>
                    <strong>{a.company_name}</strong>
                    <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>{a.service_product}</div>
                  </td>
                  <td>{a.exhibition_title}</td>
                  <td>{a.contact_person}<div style={{ fontSize: 11.5, color: 'var(--muted)' }}>{a.company_phone} • {a.company_city}</div></td>
                  <td>
                    <span className={`badge badge-${a.status.toLowerCase()}`}>{a.status}</span>
                  </td>
                  <td>{a.allotted_stall_no ? <span className="badge badge-allotted">Stall #{a.allotted_stall_no}</span> : <span style={{ fontSize: 12, color: 'var(--muted)' }}>Unassigned</span>}</td>
                  <td>
                    <div className="action-row">
                      {a.status !== 'Approved' && (
                        <button className="btn btn-outline btn-sm" onClick={() => changeStatus(a.form_no, 'Approved')}>Approve</button>
                      )}
                      {a.status !== 'Rejected' && (
                        <button className="btn btn-outline btn-sm" onClick={() => changeStatus(a.form_no, 'Rejected')}>Reject</button>
                      )}
                      <button className="btn btn-danger btn-sm" onClick={() => handleDelete(a.form_no)} title="Delete"><IconTrash size={13} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

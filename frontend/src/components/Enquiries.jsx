import React, { useEffect, useState } from 'react';
import { apiRequest } from '../api.js';
import { IconMessage, IconSearch } from './Icons.jsx';

const emptyEnq = {
  exhibition_code: '',
  c_name: '',
  c_add: '',
  c_city: '',
  c_phone: '',
  enquiry_description: '',
};

export default function Enquiries({ user, onRequireLogin, onToast, onDataChange }) {
  const [exhibitions, setExhibitions] = useState([]);
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState(emptyEnq);
  const [query, setQuery] = useState('');
  const [noteEdit, setNoteEdit] = useState({});
  const [lookupType, setLookupType] = useState('fair');
  const [lookupResults, setLookupResults] = useState([]);
  const [lookupKey, setLookupKey] = useState('');
  const [error, setError] = useState('');

  async function loadAll(q = query) {
    try {
      const [e, enq] = await Promise.all([
        apiRequest('/exhibitions'),
        apiRequest(`/enquiries${q ? `?q=${encodeURIComponent(q)}` : ''}`),
      ]);
      setExhibitions(e);
      setRows(enq);
      if (e.length > 0 && !form.exhibition_code) {
        setForm((p) => ({ ...p, exhibition_code: String(e[0].exhibition_code) }));
      }
    } catch (err) {
      onToast(err.message, 'error');
    }
  }

  useEffect(() => {
    loadAll('');
  }, []);

  async function runLookup(e) {
    e.preventDefault();
    try {
      const key = lookupKey.trim().toLowerCase();
      if (lookupType === 'fair') {
        const res = await apiRequest(`/exhibitions${key ? `?q=${encodeURIComponent(key)}` : ''}`);
        setLookupResults(res);
      } else if (lookupType === 'stall') {
        const res = await apiRequest('/stalls');
        setLookupResults(key ? res.filter((s) => `${s.stall_no} ${s.company_name} ${s.service_product}`.toLowerCase().includes(key)) : res);
      } else {
        const res = await apiRequest(`/applications${key ? `?q=${encodeURIComponent(key)}` : ''}`);
        setLookupResults(res);
      }
    } catch (err) {
      onToast(err.message, 'error');
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    try {
      await apiRequest('/enquiries', { method: 'POST', body: JSON.stringify(form) });
      onToast('Customer enquiry recorded successfully.');
      setForm({ ...emptyEnq, exhibition_code: form.exhibition_code });
      await loadAll();
      onDataChange();
    } catch (err) {
      setError(err.message);
    }
  }

  async function saveNote(serialNo) {
    if (!user) return onRequireLogin();
    try {
      await apiRequest(`/enquiries/${serialNo}`, {
        method: 'PUT',
        body: JSON.stringify({ comment: noteEdit[serialNo] ?? '' }),
      });
      onToast('Follow-up note updated.');
      await loadAll();
    } catch (err) {
      onToast(err.message, 'error');
    }
  }

  return (
    <div>
      {/* Quick Lookup matching Level-1 DFD Customer Enquiry */}
      <div className="card">
        <div className="card-header">
          <div className="card-title"><IconSearch size={17} /> Quick Item / Fair / Stall Lookup</div>
        </div>
        <div className="card-body">
          <form onSubmit={runLookup} className="toolbar">
            <select className="select-sm" value={lookupType} onChange={(e) => { setLookupType(e.target.value); setLookupResults([]); }}>
              <option value="fair">Search Fair Detail</option>
              <option value="stall">Search Stall &amp; Item Detail</option>
              <option value="application">Search Application Detail</option>
            </select>
            <div className="search-box">
              <IconSearch size={14} />
              <input value={lookupKey} onChange={(e) => setLookupKey(e.target.value)} placeholder="Type keyword (city, company, item, stall no)..." />
            </div>
            <button type="submit" className="btn btn-primary btn-sm">Search</button>
          </form>
          {lookupResults.length > 0 && (
            <div className="table-wrap" style={{ marginTop: 12 }}>
              <table className="data-table">
                <thead>
                  <tr>
                    {lookupType === 'fair' && <><th>Code</th><th>Title</th><th>Venue &amp; City</th><th>Dates</th></>}
                    {lookupType === 'stall' && <><th>Stall #</th><th>Company</th><th>Product / Service</th><th>Contact</th></>}
                    {lookupType === 'application' && <><th>Form #</th><th>Company</th><th>Product / Service</th><th>Status</th></>}
                  </tr>
                </thead>
                <tbody>
                  {lookupResults.map((r, i) => (
                    <tr key={i}>
                      {lookupType === 'fair' && <><td>#{r.exhibition_code}</td><td><strong>{r.exhibition_title}</strong></td><td>{r.exhibition_place}, {r.exhibition_city}</td><td>{r.exhibition_date_start} to {r.exhibition_date_end}</td></>}
                      {lookupType === 'stall' && <><td><strong>#{r.stall_no}</strong></td><td>{r.company_name}</td><td>{r.service_product}</td><td>{r.stall_person} ({r.stall_contact_no})</td></>}
                      {lookupType === 'application' && <><td>#{r.form_no}</td><td><strong>{r.company_name}</strong></td><td>{r.service_product}</td><td><span className={`badge badge-${r.status.toLowerCase()}`}>{r.status}</span></td></>}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* Submit Enquiry Form */}
      <div className="card">
        <div className="card-header">
          <div className="card-title"><IconMessage size={17} /> Submit Customer Enquiry</div>
          <span className="badge badge-green">Public Enquiry Desk</span>
        </div>
        <div className="card-body">
          {error && <div className="alert alert-error">{error}</div>}
          <form onSubmit={handleSubmit}>
            <div className="form-grid">
              <div className="form-field">
                <label>Exhibition *</label>
                <select value={form.exhibition_code} onChange={(e) => setForm({ ...form, exhibition_code: e.target.value })} required>
                  <option value="">— Select Exhibition —</option>
                  {exhibitions.map((ex) => (
                    <option key={ex.exhibition_code} value={ex.exhibition_code}>{ex.exhibition_title}</option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label>Customer Name *</label>
                <input value={form.c_name} onChange={(e) => setForm({ ...form, c_name: e.target.value })} placeholder="Full name" required />
              </div>
              <div className="form-field">
                <label>Phone Number *</label>
                <input value={form.c_phone} onChange={(e) => setForm({ ...form, c_phone: e.target.value })} placeholder="10-digit phone" required />
              </div>
              <div className="form-field">
                <label>City</label>
                <input value={form.c_city} onChange={(e) => setForm({ ...form, c_city: e.target.value })} placeholder="City" />
              </div>
              <div className="form-field full">
                <label>Address</label>
                <input value={form.c_add} onChange={(e) => setForm({ ...form, c_add: e.target.value })} placeholder="Optional address" />
              </div>
              <div className="form-field full">
                <label>Enquiry Description *</label>
                <textarea value={form.enquiry_description} onChange={(e) => setForm({ ...form, enquiry_description: e.target.value })} placeholder="Write your question about timings, stalls, entry fees, or items..." required />
              </div>
            </div>
            <div className="form-actions">
              <button type="submit" className="btn btn-primary">Submit Enquiry</button>
            </div>
          </form>
        </div>
      </div>

      {/* Logged Enquiries */}
      <div className="card">
        <div className="card-header">
          <div className="card-title">Logged Customer Enquiries ({rows.length})</div>
          <div className="search-box" style={{ maxWidth: 260 }}>
            <IconSearch size={14} />
            <input value={query} onChange={(e) => { setQuery(e.target.value); loadAll(e.target.value); }} placeholder="Search enquiries..." />
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Customer</th>
                <th>Exhibition</th>
                <th>Enquiry</th>
                <th>Date</th>
                <th>Follow-up Note</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr><td colSpan={6} className="empty-cell">No enquiries logged.</td></tr>
              ) : rows.map((r) => (
                <tr key={r.serial_no}>
                  <td><strong>#{r.serial_no}</strong></td>
                  <td><strong>{r.c_name}</strong><div style={{ fontSize: 11.5, color: 'var(--muted)' }}>{r.c_phone} • {r.c_city}</div></td>
                  <td>{r.exhibition_title}</td>
                  <td style={{ maxWidth: 260 }}>{r.enquiry_description}</td>
                  <td style={{ whiteSpace: 'nowrap', fontSize: 12 }}>{r.enquiry_date}</td>
                  <td style={{ minWidth: 200 }}>
                    {user ? (
                      <div style={{ display: 'flex', gap: 6 }}>
                        <input
                          className="select-sm"
                          style={{ flex: 1 }}
                          value={noteEdit[r.serial_no] !== undefined ? noteEdit[r.serial_no] : r.comment}
                          onChange={(e) => setNoteEdit({ ...noteEdit, [r.serial_no]: e.target.value })}
                          placeholder="Add reply..."
                        />
                        <button className="btn btn-outline btn-sm" onClick={() => saveNote(r.serial_no)}>Save</button>
                      </div>
                    ) : (
                      <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>{r.comment || '—'}</span>
                    )}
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

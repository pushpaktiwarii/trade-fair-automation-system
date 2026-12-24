import React, { useEffect, useState } from 'react';
import { apiRequest, formatINR } from '../api.js';
import { IconFee } from './Icons.jsx';

export default function Fees({ user, onRequireLogin, onToast, onDataChange }) {
  const [rows, setRows] = useState([]);
  const [form, setForm] = useState({
    exhibition_code: '',
    application_fee: '',
    stall_fee: '',
    entry_fee: '',
    place_fee: '',
  });
  const [error, setError] = useState('');

  async function load() {
    try {
      const data = await apiRequest('/fees');
      setRows(data);
      if (data.length > 0 && !form.exhibition_code) {
        selectExhibition(data[0]);
      }
    } catch (err) {
      onToast(err.message, 'error');
    }
  }

  useEffect(() => {
    load();
  }, []);

  function selectExhibition(ex) {
    setForm({
      exhibition_code: String(ex.exhibition_code),
      application_fee: String(ex.application_fee ?? 0),
      stall_fee: String(ex.stall_fee ?? 0),
      entry_fee: String(ex.entry_fee ?? 0),
      place_fee: String(ex.place_fee ?? 0),
    });
  }

  function handleExhChange(code) {
    const found = rows.find((r) => String(r.exhibition_code) === String(code));
    if (found) {
      selectExhibition(found);
    } else {
      setForm((p) => ({ ...p, exhibition_code: code }));
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!user) return onRequireLogin();
    setError('');
    try {
      await apiRequest('/fees', { method: 'POST', body: JSON.stringify(form) });
      onToast('Processing fee structure saved.');
      await load();
      onDataChange();
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div>
      <div className="card">
        <div className="card-header">
          <div className="card-title"><IconFee size={17} /> Configure Exhibition Processing Fees</div>
          {!user && <button className="btn btn-maroon btn-sm" onClick={onRequireLogin}>Login Required to Update</button>}
        </div>
        <div className="card-body">
          {error && <div className="alert alert-error">{error}</div>}
          <form onSubmit={handleSubmit}>
            <div className="form-grid">
              <div className="form-field full">
                <label>Select Exhibition *</label>
                <select value={form.exhibition_code} onChange={(e) => handleExhChange(e.target.value)} required>
                  <option value="">— Choose Exhibition —</option>
                  {rows.map((r) => (
                    <option key={r.exhibition_code} value={r.exhibition_code}>
                      #{r.exhibition_code} — {r.exhibition_title} ({r.exhibition_city})
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label>Application Fee (INR) *</label>
                <input type="number" min="0" step="0.01" value={form.application_fee} onChange={(e) => setForm({ ...form, application_fee: e.target.value })} required />
              </div>
              <div className="form-field">
                <label>Stall Fee (INR) *</label>
                <input type="number" min="0" step="0.01" value={form.stall_fee} onChange={(e) => setForm({ ...form, stall_fee: e.target.value })} required />
              </div>
              <div className="form-field">
                <label>Visitor Entry Fee (INR) *</label>
                <input type="number" min="0" step="0.01" value={form.entry_fee} onChange={(e) => setForm({ ...form, entry_fee: e.target.value })} required />
              </div>
              <div className="form-field">
                <label>Place / Additional Fee (INR) *</label>
                <input type="number" min="0" step="0.01" value={form.place_fee} onChange={(e) => setForm({ ...form, place_fee: e.target.value })} required />
              </div>
            </div>
            <div className="form-actions">
              <button type="submit" className="btn btn-primary">Save Fee Structure</button>
            </div>
          </form>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title">Fee Structure Summary ({rows.length})</div>
        </div>
        <div className="table-wrap">
          <table className="data-table maroon-head">
            <thead>
              <tr>
                <th>Code</th>
                <th>Exhibition</th>
                <th>Application Fee</th>
                <th>Stall Fee</th>
                <th>Entry Fee (Ticket)</th>
                <th>Place Fee</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.exhibition_code}>
                  <td><strong>#{r.exhibition_code}</strong></td>
                  <td><strong>{r.exhibition_title}</strong><div style={{ fontSize: 11.5, color: 'var(--muted)' }}>{r.exhibition_city}</div></td>
                  <td>{formatINR(r.application_fee)}</td>
                  <td>{formatINR(r.stall_fee)}</td>
                  <td><strong>{formatINR(r.entry_fee)}</strong></td>
                  <td>{formatINR(r.place_fee)}</td>
                  <td>
                    <button className="btn btn-outline btn-sm" onClick={() => selectExhibition(r)}>Edit</button>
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

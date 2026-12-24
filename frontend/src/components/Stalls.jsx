import React, { useEffect, useState } from 'react';
import { apiRequest, formatINR } from '../api.js';
import { IconPrinter, IconStore, IconTrash } from './Icons.jsx';

export default function Stalls({ user, onRequireLogin, onToast, onPrintSlip, onDataChange }) {
  const [exhibitions, setExhibitions] = useState([]);
  const [apps, setApps] = useState([]);
  const [stalls, setStalls] = useState([]);
  const [form, setForm] = useState({
    exhibition_code: '',
    form_no: '',
    stall_no: '',
    stall_person: '',
    stall_contact_no: '',
  });
  const [checkMsg, setCheckMsg] = useState(null);
  const [filterExh, setFilterExh] = useState('');
  const [error, setError] = useState('');

  async function loadAll(exh = filterExh) {
    try {
      const [e, a, s] = await Promise.all([
        apiRequest('/exhibitions'),
        apiRequest('/applications'),
        apiRequest(`/stalls${exh ? `?exhibition_code=${exh}` : ''}`),
      ]);
      setExhibitions(e);
      setApps(a);
      setStalls(s);
      if (e.length > 0 && !form.exhibition_code) {
        setForm((p) => ({ ...p, exhibition_code: String(e[0].exhibition_code) }));
      }
    } catch (err) {
      onToast(err.message, 'error');
    }
  }

  useEffect(() => {
    loadAll();
  }, []);

  const availableApps = apps.filter(
    (a) => String(a.exhibition_code) === String(form.exhibition_code) && !a.allotted_stall_no
  );

  function handleSelectApp(formNo) {
    const found = apps.find((a) => String(a.form_no) === String(formNo));
    if (found) {
      setForm((p) => ({
        ...p,
        form_no: formNo,
        stall_person: found.contact_person,
        stall_contact_no: found.company_phone,
      }));
    } else {
      setForm((p) => ({ ...p, form_no: formNo }));
    }
  }

  async function checkAvailability() {
    if (!form.exhibition_code || !form.stall_no) return;
    try {
      const res = await apiRequest(`/stalls/check?exhibition_code=${form.exhibition_code}&stall_no=${form.stall_no}`);
      setCheckMsg(res);
    } catch (err) {
      onToast(err.message, 'error');
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    if (!user) return onRequireLogin();
    setError('');
    try {
      const created = await apiRequest('/stalls', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      onToast(`Stall #${created.stall_no} allotted successfully!`);
      setForm((p) => ({ ...p, form_no: '', stall_no: '', stall_person: '', stall_contact_no: '' }));
      setCheckMsg(null);
      await loadAll();
      onDataChange();
      openSlip(created);
    } catch (err) {
      setError(err.message);
    }
  }

  function openSlip(st) {
    onPrintSlip({
      modalTitle: `Stall Allotment Slip — Stall #${st.stall_no}`,
      subtitle: 'Official Stall Allotment Confirmation',
      rows: [
        ['Exhibition', st.exhibition_title],
        ['Venue / City', `${st.exhibition_place}, ${st.exhibition_city}`],
        ['Exhibition Dates', `${st.exhibition_date_start} to ${st.exhibition_date_end}`],
        ['Application Form No.', `#${st.form_no}`],
        ['Company Name', st.company_name],
        ['Product / Service', st.service_product],
        ['Allotted Stall Number', `Stall #${st.stall_no}`],
        ['Stall Representative', st.stall_person],
        ['Contact Number', st.stall_contact_no],
        ['Stall Fee', formatINR(st.stall_fee)],
        ['Place Fee', formatINR(st.place_fee)],
      ],
      totalLabel: 'Total Payable (Counter)',
      totalValue: formatINR(Number(st.stall_fee || 0) + Number(st.place_fee || 0)),
    });
  }

  async function handleDelete(id) {
    if (!user) return onRequireLogin();
    if (!window.confirm('Release this stall allotment?')) return;
    try {
      await apiRequest(`/stalls/${id}`, { method: 'DELETE' });
      onToast('Stall allotment released.');
      await loadAll();
      onDataChange();
    } catch (err) {
      onToast(err.message, 'error');
    }
  }

  return (
    <div>
      <div className="card">
        <div className="card-header">
          <div className="card-title"><IconStore size={17} /> Allot Stall to Applicant</div>
          {!user && <button className="btn btn-maroon btn-sm" onClick={onRequireLogin}>Login Required to Allot</button>}
        </div>
        <div className="card-body">
          {error && <div className="alert alert-error">{error}</div>}
          {checkMsg && (
            <div className={`alert ${checkMsg.available ? 'alert-success' : 'alert-error'}`}>
              {checkMsg.available
                ? `Stall #${form.stall_no} is AVAILABLE for allotment!`
                : `Stall #${form.stall_no} is already allotted to ${checkMsg.allotted_to} (Form #${checkMsg.form_no}).`}
            </div>
          )}
          <form onSubmit={handleSubmit}>
            <div className="form-grid">
              <div className="form-field">
                <label>Exhibition *</label>
                <select value={form.exhibition_code} onChange={(e) => { setForm({ ...form, exhibition_code: e.target.value, form_no: '' }); setCheckMsg(null); }} required>
                  <option value="">— Select Exhibition —</option>
                  {exhibitions.map((ex) => (
                    <option key={ex.exhibition_code} value={ex.exhibition_code}>{ex.exhibition_title}</option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label>Unassigned Application Form *</label>
                <select value={form.form_no} onChange={(e) => handleSelectApp(e.target.value)} required>
                  <option value="">— Select Applicant ({availableApps.length} available) —</option>
                  {availableApps.map((a) => (
                    <option key={a.form_no} value={a.form_no}>
                      #{a.form_no} — {a.company_name} ({a.status})
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label>Stall Number *</label>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input type="number" min="1" value={form.stall_no} onChange={(e) => { setForm({ ...form, stall_no: e.target.value }); setCheckMsg(null); }} placeholder="e.g., 104" required />
                  <button type="button" className="btn btn-outline btn-sm" onClick={checkAvailability}>Check</button>
                </div>
              </div>
              <div className="form-field">
                <label>Stall Person Name *</label>
                <input value={form.stall_person} onChange={(e) => setForm({ ...form, stall_person: e.target.value })} required />
              </div>
              <div className="form-field">
                <label>Stall Contact Number *</label>
                <input value={form.stall_contact_no} onChange={(e) => setForm({ ...form, stall_contact_no: e.target.value })} required />
              </div>
            </div>
            <div className="form-actions">
              <button type="submit" className="btn btn-primary">Allot Stall &amp; Generate Slip</button>
            </div>
          </form>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title">Allotted Stalls ({stalls.length})</div>
          <select className="select-sm" value={filterExh} onChange={(e) => { setFilterExh(e.target.value); loadAll(e.target.value); }}>
            <option value="">All Exhibitions</option>
            {exhibitions.map((ex) => (
              <option key={ex.exhibition_code} value={ex.exhibition_code}>{ex.exhibition_title}</option>
            ))}
          </select>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Stall #</th>
                <th>Exhibition</th>
                <th>Form #</th>
                <th>Company &amp; Product</th>
                <th>Representative</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {stalls.length === 0 ? (
                <tr><td colSpan={7} className="empty-cell">No stalls allotted yet.</td></tr>
              ) : stalls.map((s) => (
                <tr key={s.id}>
                  <td><strong>Stall #{s.stall_no}</strong></td>
                  <td>{s.exhibition_title}</td>
                  <td>#{s.form_no}</td>
                  <td><strong>{s.company_name}</strong><div style={{ fontSize: 11.5, color: 'var(--muted)' }}>{s.service_product}</div></td>
                  <td>{s.stall_person}<div style={{ fontSize: 11.5, color: 'var(--muted)' }}>{s.stall_contact_no}</div></td>
                  <td><span className="badge badge-allotted">{s.status}</span></td>
                  <td>
                    <div className="action-row">
                      <button className="btn btn-outline btn-sm" onClick={() => openSlip(s)} title="Print Slip"><IconPrinter size={14} /> Slip</button>
                      <button className="btn btn-danger btn-sm" onClick={() => handleDelete(s.id)} title="Release"><IconTrash size={14} /></button>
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

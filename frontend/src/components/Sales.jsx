import React, { useEffect, useState } from 'react';
import { apiRequest, formatINR } from '../api.js';
import { IconPrinter, IconReceipt, IconTrash } from './Icons.jsx';

export default function Sales({ user, onRequireLogin, onToast, onPrintSlip, onDataChange }) {
  const [exhibitions, setExhibitions] = useState([]);
  const [sales, setSales] = useState([]);
  const [form, setForm] = useState({
    exhibition_code: '',
    stall_no: '',
    particular: '',
    quantity: 1,
    rate: '',
  });
  const [filterExh, setFilterExh] = useState('');
  const [error, setError] = useState('');

  async function loadAll(exh = filterExh) {
    try {
      const [e, s] = await Promise.all([
        apiRequest('/exhibitions'),
        apiRequest(`/sales${exh ? `?exhibition_code=${exh}` : ''}`),
      ]);
      setExhibitions(e);
      setSales(s);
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

  const previewTotal = Math.max(0, Number(form.quantity || 0) * Number(form.rate || 0));
  const grandTotal = sales.reduce((sum, s) => sum + Number(s.total || 0), 0);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!user) return onRequireLogin();
    setError('');
    try {
      const created = await apiRequest('/sales', {
        method: 'POST',
        body: JSON.stringify(form),
      });
      onToast(`Sales bill #${created.bill_no} created (${formatINR(created.total)})`);
      setForm((p) => ({ ...p, particular: '', quantity: 1, rate: '' }));
      await loadAll();
      onDataChange();
      openBill(created);
    } catch (err) {
      setError(err.message);
    }
  }

  function openBill(b) {
    onPrintSlip({
      modalTitle: `Sales Bill #${b.bill_no}`,
      subtitle: 'Customer Purchase Bill / Sales Slip',
      rows: [
        ['Bill Number', `#${b.bill_no}`],
        ['Date & Time', b.sale_date],
        ['Exhibition', b.exhibition_title],
        ['Stall Number', `Stall #${b.stall_no}`],
        ['Item Particular', b.particular],
        ['Quantity', String(b.quantity)],
        ['Unit Rate', formatINR(b.rate)],
      ],
      totalLabel: 'Net Bill Total',
      totalValue: formatINR(b.total),
    });
  }

  async function handleDelete(billNo) {
    if (!user) return onRequireLogin();
    if (!window.confirm(`Delete sales bill #${billNo}?`)) return;
    try {
      await apiRequest(`/sales/${billNo}`, { method: 'DELETE' });
      onToast('Sales bill deleted.');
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
          <div className="card-title"><IconReceipt size={17} /> Sale on Stall &amp; Customer Billing</div>
          {!user && <button className="btn btn-maroon btn-sm" onClick={onRequireLogin}>Login Required to Bill</button>}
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
                <label>Stall Number *</label>
                <input type="number" min="1" value={form.stall_no} onChange={(e) => setForm({ ...form, stall_no: e.target.value })} placeholder="e.g., 101" required />
              </div>
              <div className="form-field">
                <label>Item Particular *</label>
                <input value={form.particular} onChange={(e) => setForm({ ...form, particular: e.target.value })} placeholder="Item or product name" required />
              </div>
              <div className="form-field">
                <label>Quantity *</label>
                <input type="number" min="1" value={form.quantity} onChange={(e) => setForm({ ...form, quantity: e.target.value })} required />
              </div>
              <div className="form-field">
                <label>Unit Rate (INR) *</label>
                <input type="number" min="0.01" step="0.01" value={form.rate} onChange={(e) => setForm({ ...form, rate: e.target.value })} placeholder="Price per item" required />
              </div>
              <div className="form-field">
                <label>Auto-Computed Total</label>
                <div style={{ padding: '9px 12px', borderRadius: 8, background: 'var(--cream)', border: '1.5px solid var(--maroon)', fontWeight: 800, color: 'var(--navy)' }}>
                  {formatINR(previewTotal)}
                </div>
              </div>
            </div>
            <div className="form-actions">
              <button type="submit" className="btn btn-primary">Generate Sales Bill</button>
            </div>
          </form>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title">Sales Bills ({sales.length})</div>
          <div className="toolbar">
            <span className="summary-chip">Total Revenue: <strong>{formatINR(grandTotal)}</strong></span>
            <select className="select-sm" value={filterExh} onChange={(e) => { setFilterExh(e.target.value); loadAll(e.target.value); }}>
              <option value="">All Exhibitions</option>
              {exhibitions.map((ex) => (
                <option key={ex.exhibition_code} value={ex.exhibition_code}>{ex.exhibition_title}</option>
              ))}
            </select>
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table maroon-head">
            <thead>
              <tr>
                <th>Bill #</th>
                <th>Exhibition</th>
                <th>Stall</th>
                <th>Particular</th>
                <th>Qty</th>
                <th>Rate</th>
                <th>Total</th>
                <th>Date</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {sales.length === 0 ? (
                <tr><td colSpan={9} className="empty-cell">No sales bills recorded yet.</td></tr>
              ) : sales.map((s) => (
                <tr key={s.bill_no}>
                  <td><strong>#{s.bill_no}</strong></td>
                  <td>{s.exhibition_title}</td>
                  <td>Stall #{s.stall_no}</td>
                  <td>{s.particular}</td>
                  <td>{s.quantity}</td>
                  <td>{formatINR(s.rate)}</td>
                  <td><strong>{formatINR(s.total)}</strong></td>
                  <td style={{ whiteSpace: 'nowrap', fontSize: 12 }}>{s.sale_date}</td>
                  <td>
                    <div className="action-row">
                      <button className="btn btn-outline btn-sm" onClick={() => openBill(s)}><IconPrinter size={13} /> Bill</button>
                      <button className="btn btn-danger btn-sm" onClick={() => handleDelete(s.bill_no)}><IconTrash size={13} /></button>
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

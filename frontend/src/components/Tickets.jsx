import React, { useEffect, useState } from 'react';
import { apiRequest, formatINR } from '../api.js';
import { IconPrinter, IconTicket, IconTrash } from './Icons.jsx';

export default function Tickets({ user, onRequireLogin, onToast, onPrintSlip, onDataChange }) {
  const [exhibitions, setExhibitions] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [form, setForm] = useState({ exhibition_code: '', ticket_sold: 1 });
  const [error, setError] = useState('');

  async function loadAll() {
    try {
      const [e, t] = await Promise.all([apiRequest('/exhibitions'), apiRequest('/tickets')]);
      setExhibitions(e);
      setTickets(t);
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

  const selectedExh = exhibitions.find((x) => String(x.exhibition_code) === String(form.exhibition_code));
  const entryFee = Number(selectedExh?.entry_fee || 0);
  const estAmount = Math.max(0, Number(form.ticket_sold || 0) * entryFee);
  const totalTickets = tickets.reduce((s, r) => s + Number(r.ticket_sold || 0), 0);
  const totalAmt = tickets.reduce((s, r) => s + Number(r.amount_collected || 0), 0);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!user) return onRequireLogin();
    setError('');
    try {
      const created = await apiRequest('/tickets', { method: 'POST', body: JSON.stringify(form) });
      onToast(`Issued ${created.ticket_sold} ticket(s) — Serial #${created.ticket_serial}`);
      setForm((p) => ({ ...p, ticket_sold: 1 }));
      await loadAll();
      onDataChange();
      openReceipt(created);
    } catch (err) {
      setError(err.message);
    }
  }

  function openReceipt(t) {
    onPrintSlip({
      modalTitle: `Entry Ticket Receipt #${t.ticket_serial}`,
      subtitle: 'Official Visitor Entry Ticket Summary',
      rows: [
        ['Ticket Serial', `#${t.ticket_serial}`],
        ['Exhibition', t.exhibition_title],
        ['Issue Date & Time', t.ticket_date],
        ['Entry Fee (Per Ticket)', formatINR(t.entry_fee)],
        ['Number of Tickets Issued', String(t.ticket_sold)],
      ],
      totalLabel: 'Total Collected',
      totalValue: formatINR(t.amount_collected),
    });
  }

  async function handleDelete(serial) {
    if (!user) return onRequireLogin();
    if (!window.confirm(`Delete ticket entry #${serial}?`)) return;
    try {
      await apiRequest(`/tickets/${serial}`, { method: 'DELETE' });
      onToast('Ticket record removed.');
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
          <div className="card-title"><IconTicket size={17} /> Issue Visitor Entry Tickets</div>
          {!user && <button className="btn btn-maroon btn-sm" onClick={onRequireLogin}>Login Required to Issue</button>}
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
                    <option key={ex.exhibition_code} value={ex.exhibition_code}>
                      {ex.exhibition_title} (Entry ₹{ex.entry_fee ?? 0})
                    </option>
                  ))}
                </select>
              </div>
              <div className="form-field">
                <label>Number of Tickets *</label>
                <input type="number" min="1" value={form.ticket_sold} onChange={(e) => setForm({ ...form, ticket_sold: e.target.value })} required />
              </div>
              <div className="form-field">
                <label>Total Entry Amount</label>
                <div style={{ padding: '9px 12px', borderRadius: 8, background: 'var(--cream)', border: '1.5px solid var(--maroon)', fontWeight: 800, color: 'var(--navy)' }}>
                  {formatINR(estAmount)} ({form.ticket_sold || 0} × ₹{entryFee})
                </div>
              </div>
            </div>
            <div className="form-actions">
              <button type="submit" className="btn btn-primary">Issue Ticket &amp; Print Receipt</button>
            </div>
          </form>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title">Ticket Sales Log ({tickets.length})</div>
          <div className="summary-strip" style={{ marginBottom: 0 }}>
            <span className="summary-chip">Tickets Sold: <strong>{totalTickets}</strong></span>
            <span className="summary-chip">Collected: <strong>{formatINR(totalAmt)}</strong></span>
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Serial #</th>
                <th>Exhibition</th>
                <th>Issue Date</th>
                <th>Entry Fee</th>
                <th>Tickets</th>
                <th>Amount</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {tickets.length === 0 ? (
                <tr><td colSpan={7} className="empty-cell">No tickets issued yet.</td></tr>
              ) : tickets.map((t) => (
                <tr key={t.ticket_serial}>
                  <td><strong>#{t.ticket_serial}</strong></td>
                  <td>{t.exhibition_title}<div style={{ fontSize: 11.5, color: 'var(--muted)' }}>{t.exhibition_city}</div></td>
                  <td style={{ whiteSpace: 'nowrap' }}>{t.ticket_date}</td>
                  <td>{formatINR(t.entry_fee)}</td>
                  <td><span className="badge badge-navy">{t.ticket_sold} tickets</span></td>
                  <td><strong>{formatINR(t.amount_collected)}</strong></td>
                  <td>
                    <div className="action-row">
                      <button className="btn btn-outline btn-sm" onClick={() => openReceipt(t)}><IconPrinter size={13} /> Receipt</button>
                      <button className="btn btn-danger btn-sm" onClick={() => handleDelete(t.ticket_serial)}><IconTrash size={13} /></button>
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

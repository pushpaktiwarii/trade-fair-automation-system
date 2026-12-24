import React, { useEffect, useState } from 'react';
import { apiRequest } from '../api.js';
import { IconCalendar, IconEdit, IconPlus, IconSearch, IconTrash } from './Icons.jsx';

const emptyForm = {
  exhibition_title: '',
  exhibition_place: '',
  exhibition_address: '',
  exhibition_date_start: '',
  exhibition_date_end: '',
  exhibition_city: '',
  manager_name: '',
  manager_contact: '',
  manager_mail: '',
  comment: '',
};

export default function Exhibitions({ user, onRequireLogin, onToast, onDataChange }) {
  const [rows, setRows] = useState([]);
  const [query, setQuery] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [editingCode, setEditingCode] = useState(null);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  async function load(q = query) {
    try {
      const data = await apiRequest(`/exhibitions${q ? `?q=${encodeURIComponent(q)}` : ''}`);
      setRows(data);
    } catch (err) {
      onToast(err.message, 'error');
    }
  }

  useEffect(() => {
    load('');
  }, []);

  async function handleSubmit(e) {
    e.preventDefault();
    if (!user) return onRequireLogin();
    setError('');
    if (form.exhibition_date_end < form.exhibition_date_start) {
      setError('End date cannot be earlier than start date.');
      return;
    }
    setSaving(true);
    try {
      if (editingCode) {
        await apiRequest(`/exhibitions/${editingCode}`, {
          method: 'PUT',
          body: JSON.stringify(form),
        });
        onToast('Exhibition updated successfully.');
      } else {
        await apiRequest('/exhibitions', {
          method: 'POST',
          body: JSON.stringify(form),
        });
        onToast('New exhibition added with default processing fee.');
      }
      setForm(emptyForm);
      setEditingCode(null);
      await load();
      onDataChange();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  function startEdit(ex) {
    if (!user) return onRequireLogin();
    setEditingCode(ex.exhibition_code);
    setForm({
      exhibition_title: ex.exhibition_title || '',
      exhibition_place: ex.exhibition_place || '',
      exhibition_address: ex.exhibition_address || '',
      exhibition_date_start: ex.exhibition_date_start || '',
      exhibition_date_end: ex.exhibition_date_end || '',
      exhibition_city: ex.exhibition_city || '',
      manager_name: ex.manager_name || '',
      manager_contact: ex.manager_contact || '',
      manager_mail: ex.manager_mail || '',
      comment: ex.comment || '',
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  async function handleDelete(code) {
    if (!user) return onRequireLogin();
    if (!window.confirm('Delete this exhibition and its related records?')) return;
    try {
      await apiRequest(`/exhibitions/${code}`, { method: 'DELETE' });
      onToast('Exhibition removed.');
      await load();
      onDataChange();
    } catch (err) {
      onToast(err.message, 'error');
    }
  }

  const update = (key, val) => setForm((prev) => ({ ...prev, [key]: val }));

  return (
    <div>
      <div className="card">
        <div className="card-header">
          <div className="card-title">
            <IconPlus size={17} /> {editingCode ? `Edit Exhibition #${editingCode}` : 'Add New Exhibition'}
          </div>
          {!user && (
            <button className="btn btn-maroon btn-sm" onClick={onRequireLogin}>Login Required to Save</button>
          )}
        </div>
        <div className="card-body">
          {error && <div className="alert alert-error">{error}</div>}
          <form onSubmit={handleSubmit}>
            <div className="form-grid">
              <div className="form-field">
                <label>Exhibition Title *</label>
                <input value={form.exhibition_title} onChange={(e) => update('exhibition_title', e.target.value)} placeholder="e.g., Purvanchal Trade Fair 2027" required />
              </div>
              <div className="form-field">
                <label>Venue / Place *</label>
                <input value={form.exhibition_place} onChange={(e) => update('exhibition_place', e.target.value)} placeholder="Exhibition ground or hall" required />
              </div>
              <div className="form-field">
                <label>City *</label>
                <input value={form.exhibition_city} onChange={(e) => update('exhibition_city', e.target.value)} placeholder="e.g., Jaunpur" required />
              </div>
              <div className="form-field">
                <label>Start Date *</label>
                <input type="date" value={form.exhibition_date_start} onChange={(e) => update('exhibition_date_start', e.target.value)} required />
              </div>
              <div className="form-field">
                <label>End Date *</label>
                <input type="date" value={form.exhibition_date_end} onChange={(e) => update('exhibition_date_end', e.target.value)} required />
              </div>
              <div className="form-field">
                <label>Manager Name</label>
                <input value={form.manager_name} onChange={(e) => update('manager_name', e.target.value)} placeholder="Event manager full name" />
              </div>
              <div className="form-field">
                <label>Manager Contact</label>
                <input value={form.manager_contact} onChange={(e) => update('manager_contact', e.target.value)} placeholder="10-digit mobile number" />
              </div>
              <div className="form-field">
                <label>Manager Email</label>
                <input type="email" value={form.manager_mail} onChange={(e) => update('manager_mail', e.target.value)} placeholder="manager@example.in" />
              </div>
              <div className="form-field full">
                <label>Venue Full Address</label>
                <input value={form.exhibition_address} onChange={(e) => update('exhibition_address', e.target.value)} placeholder="Street address and landmark" />
              </div>
              <div className="form-field full">
                <label>Comment / Remarks</label>
                <textarea value={form.comment} onChange={(e) => update('comment', e.target.value)} placeholder="Key sectors, highlights, or schedule notes" />
              </div>
            </div>
            <div className="form-actions">
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Saving...' : editingCode ? 'Update Exhibition' : 'Save Exhibition'}
              </button>
              {editingCode && (
                <button type="button" className="btn btn-outline" onClick={() => { setEditingCode(null); setForm(emptyForm); }}>
                  Cancel Edit
                </button>
              )}
            </div>
          </form>
        </div>
      </div>

      <div className="card">
        <div className="card-header">
          <div className="card-title"><IconCalendar size={17} /> Organized Exhibitions ({rows.length})</div>
          <div className="toolbar">
            <div className="search-box">
              <IconSearch size={15} />
              <input
                value={query}
                onChange={(e) => { setQuery(e.target.value); load(e.target.value); }}
                placeholder="Search title, venue, city..."
              />
            </div>
          </div>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Code</th>
                <th>Exhibition Title</th>
                <th>Venue &amp; City</th>
                <th>Dates</th>
                <th>Manager</th>
                <th>Apps / Stalls</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr><td colSpan={7} className="empty-cell">No exhibitions found.</td></tr>
              ) : rows.map((ex) => (
                <tr key={ex.exhibition_code}>
                  <td><strong>#{ex.exhibition_code}</strong></td>
                  <td>
                    <strong>{ex.exhibition_title}</strong>
                    {ex.comment && <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>{ex.comment}</div>}
                  </td>
                  <td>{ex.exhibition_place}<div style={{ fontSize: 11.5, color: 'var(--muted)' }}>{ex.exhibition_city}</div></td>
                  <td style={{ whiteSpace: 'nowrap' }}>{ex.exhibition_date_start}<div style={{ fontSize: 11.5, color: 'var(--muted)' }}>to {ex.exhibition_date_end}</div></td>
                  <td>{ex.manager_name || '—'}<div style={{ fontSize: 11.5, color: 'var(--muted)' }}>{ex.manager_contact}</div></td>
                  <td>
                    <span className="badge badge-navy">{ex.app_count} apps</span>{' '}
                    <span className="badge badge-green">{ex.stall_count} stalls</span>
                  </td>
                  <td>
                    <div className="action-row">
                      <button className="btn btn-outline btn-sm" onClick={() => startEdit(ex)} title="Edit"><IconEdit size={14} /></button>
                      <button className="btn btn-danger btn-sm" onClick={() => handleDelete(ex.exhibition_code)} title="Delete"><IconTrash size={14} /></button>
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

import React, { useEffect, useState } from 'react';
import { apiRequest, formatINR } from '../api.js';
import { IconChart, IconDownload, IconPrinter } from './Icons.jsx';

const REPORT_TABS = [
  { key: 'exhibitions', label: 'Exhibitions Organized' },
  { key: 'applications', label: 'Accepted Applications' },
  { key: 'stalls', label: 'Stalls Allotted' },
  { key: 'sales', label: 'Sales on Stall' },
  { key: 'enquiries', label: 'Customer Enquiries' },
  { key: 'revenue', label: 'Ticket & Revenue Summary' },
];

export default function Reports({ onToast }) {
  const [active, setActive] = useState('exhibitions');
  const [exhibitions, setExhibitions] = useState([]);
  const [filterExh, setFilterExh] = useState('');
  const [filterStall, setFilterStall] = useState('');
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    apiRequest('/exhibitions').then(setExhibitions).catch(() => {});
  }, []);

  async function loadReport(type = active, exh = filterExh, stall = filterStall) {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (exh && type !== 'exhibitions') qs.set('exhibition_code', exh);
      if (stall && type === 'sales') qs.set('stall_no', stall);
      const data = await apiRequest(`/reports/${type}?${qs.toString()}`);
      setReport(data);
    } catch (err) {
      onToast(err.message, 'error');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadReport(active, filterExh, filterStall);
  }, [active, filterExh, filterStall]);

  function downloadCSV() {
    const qs = new URLSearchParams({ format: 'csv' });
    if (filterExh && active !== 'exhibitions') qs.set('exhibition_code', filterExh);
    if (filterStall && active === 'sales') qs.set('stall_no', filterStall);
    window.location.href = `/api/reports/${active}?${qs.toString()}`;
  }

  function formatCell(colKey, val) {
    if (val === null || val === undefined || val === '') return '—';
    if (['rate', 'total', 'entry_fee', 'ticket_revenue', 'stall_sales', 'combined_revenue'].includes(colKey)) {
      return formatINR(val);
    }
    return String(val);
  }

  return (
    <div>
      <div className="tabs no-print">
        {REPORT_TABS.map((t) => (
          <button
            key={t.key}
            className={`tab-btn ${active === t.key ? 'active' : ''}`}
            onClick={() => setActive(t.key)}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="card">
        <div className="card-header">
          <div>
            <div className="card-title"><IconChart size={17} /> {report?.title || 'Loading Report...'}</div>
            {report && (
              <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 2 }}>
                Generated: {report.generated_at} • Trade Fair Automation System (Vishal Dwivedi — PU24/184296)
              </div>
            )}
          </div>
          <div className="toolbar no-print">
            {active !== 'exhibitions' && (
              <select className="select-sm" value={filterExh} onChange={(e) => setFilterExh(e.target.value)}>
                <option value="">All Exhibitions</option>
                {exhibitions.map((ex) => (
                  <option key={ex.exhibition_code} value={ex.exhibition_code}>{ex.exhibition_title}</option>
                ))}
              </select>
            )}
            {active === 'sales' && (
              <input
                type="number"
                className="select-sm"
                style={{ width: 115 }}
                value={filterStall}
                onChange={(e) => setFilterStall(e.target.value)}
                placeholder="Stall #"
              />
            )}
            <button className="btn btn-outline btn-sm" onClick={downloadCSV}>
              <IconDownload size={14} /> Export CSV
            </button>
            <button className="btn btn-primary btn-sm" onClick={() => window.print()}>
              <IconPrinter size={14} /> Print / PDF
            </button>
          </div>
        </div>

        <div className="card-body">
          {report?.summary && (
            <div className="summary-strip">
              {Object.entries(report.summary).map(([k, v]) => (
                <div className="summary-chip" key={k}>
                  {k}: <strong>{k.includes('INR') ? formatINR(v) : v}</strong>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="table-wrap">
          <table className="data-table maroon-head">
            <thead>
              <tr>
                {(report?.columns || []).map((c) => <th key={c.key}>{c.label}</th>)}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={report?.columns?.length || 6} className="empty-cell">Loading report data...</td></tr>
              ) : (report?.rows || []).length === 0 ? (
                <tr><td colSpan={report?.columns?.length || 6} className="empty-cell">No records match the selected filters.</td></tr>
              ) : (
                report.rows.map((r, i) => (
                  <tr key={i}>
                    {report.columns.map((c) => (
                      <td key={c.key}>{formatCell(c.key, r[c.key])}</td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

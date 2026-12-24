import React from 'react';
import { IconClose, IconPrinter } from './Icons.jsx';

export default function PrintSlipModal({ slip, onClose }) {
  if (!slip) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card wide" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header no-print">
          <h3>{slip.modalTitle || 'Printable Receipt'}</h3>
          <button className="modal-close" onClick={onClose} aria-label="Close">
            <IconClose size={18} />
          </button>
        </div>
        <div className="modal-body">
          <div className="slip-box">
            <div className="slip-head">
              <h4>Trade Fair Automation System</h4>
              <p>{slip.subtitle}</p>
            </div>
            {slip.rows.map(([label, value], i) => (
              <div className="slip-row" key={i}>
                <span style={{ color: '#475569', fontWeight: 600 }}>{label}</span>
                <span style={{ color: '#111827', fontWeight: 600, textAlign: 'right' }}>{value}</span>
              </div>
            ))}
            {slip.totalLabel && (
              <div className="slip-total">
                <span>{slip.totalLabel}</span>
                <span>{slip.totalValue}</span>
              </div>
            )}
            <p style={{ marginTop: 14, fontSize: 11.5, color: '#64748b', textAlign: 'center' }}>
              Developer: Vishal Dwivedi (PU24/184296) • Supervisor: Dr. Abhishek Kumar • Maa Gujarati Mahavidyalaya, Jaunpur
            </p>
          </div>
          <div className="form-actions no-print" style={{ justifyContent: 'flex-end' }}>
            <button className="btn btn-primary" onClick={() => window.print()}>
              <IconPrinter size={16} /> Print / Save PDF
            </button>
            <button className="btn btn-outline" onClick={onClose}>Close</button>
          </div>
        </div>
      </div>
    </div>
  );
}

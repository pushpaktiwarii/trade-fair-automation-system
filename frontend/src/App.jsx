import React, { useEffect, useState } from 'react';
import { apiRequest, getToken, setToken } from './api.js';
import {
  IconCalendar,
  IconChart,
  IconDashboard,
  IconFee,
  IconFileText,
  IconInfo,
  IconLock,
  IconLogOut,
  IconMenu,
  IconMessage,
  IconReceipt,
  IconStore,
  IconTicket,
} from './components/Icons.jsx';
import Dashboard from './components/Dashboard.jsx';
import Exhibitions from './components/Exhibitions.jsx';
import Fees from './components/Fees.jsx';
import Applications from './components/Applications.jsx';
import Stalls from './components/Stalls.jsx';
import Sales from './components/Sales.jsx';
import Tickets from './components/Tickets.jsx';
import Enquiries from './components/Enquiries.jsx';
import Reports from './components/Reports.jsx';
import AboutDeveloper from './components/AboutDeveloper.jsx';
import LoginModal from './components/LoginModal.jsx';
import PrintSlipModal from './components/PrintSlipModal.jsx';

const NAV_GROUPS = [
  {
    label: 'Overview',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: IconDashboard },
    ],
  },
  {
    label: 'Operations',
    items: [
      { id: 'exhibitions', label: 'Exhibitions', icon: IconCalendar },
      { id: 'fees', label: 'Processing Fees', icon: IconFee },
      { id: 'applications', label: 'Applications', icon: IconFileText },
      { id: 'stalls', label: 'Stall Allotment', icon: IconStore },
    ],
  },
  {
    label: 'Billing & Visitors',
    items: [
      { id: 'sales', label: 'Sale & Billing', icon: IconReceipt },
      { id: 'tickets', label: 'Ticket Sales', icon: IconTicket },
      { id: 'enquiries', label: 'Enquiries & Lookup', icon: IconMessage },
    ],
  },
  {
    label: 'Insights & Info',
    items: [
      { id: 'reports', label: 'Reports (6)', icon: IconChart },
      { id: 'about', label: 'About Project', icon: IconInfo },
    ],
  },
];

const TITLES = {
  dashboard: 'Dashboard Overview',
  exhibitions: 'Exhibition Management',
  fees: 'Processing Fee Structure',
  applications: 'Company Stall Applications',
  stalls: 'Stall Allotment Module',
  sales: 'Sale on Stall & Billing',
  tickets: 'Visitor Entry Ticket Sales',
  enquiries: 'Customer Enquiries & Lookup',
  reports: 'Report Generation Center',
  about: 'About Project & Developer',
};

export default function App() {
  const [page, setPage] = useState('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [user, setUser] = useState(null);
  const [showLogin, setShowLogin] = useState(false);
  const [printSlip, setPrintSlip] = useState(null);
  const [toast, setToast] = useState(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    if (getToken()) {
      apiRequest('/me')
        .then((res) => setUser(res.user))
        .catch(() => setToken(''));
    }
  }, []);

  function showToast(message, type = 'success') {
    setToast({ message, type });
    setTimeout(() => setToast(null), 3200);
  }

  function handleNavigate(id) {
    setPage(id);
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleLogout() {
    setToken('');
    setUser(null);
    showToast('Signed out successfully.');
  }

  const triggerRefresh = () => setRefreshKey((k) => k + 1);

  return (
    <div className="app-shell">
      <div
        className={`sidebar-backdrop ${sidebarOpen ? 'open' : ''}`}
        onClick={() => setSidebarOpen(false)}
      />

      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="brand">
          <div className="brand-mark">TF</div>
          <div>
            <div className="brand-title">Trade Fair Automation</div>
            <div className="brand-sub">VBSPU • BCA Project - 1</div>
          </div>
        </div>

        <nav className="nav-scroll">
          {NAV_GROUPS.map((grp) => (
            <div key={grp.label}>
              <div className="nav-group-label">{grp.label}</div>
              {grp.items.map((item) => {
                const Icon = item.icon;
                return (
                  <button
                    key={item.id}
                    className={`nav-item ${page === item.id ? 'active' : ''}`}
                    onClick={() => handleNavigate(item.id)}
                  >
                    <Icon size={17} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div><strong>Vishal Dwivedi</strong></div>
          <div>PU24/184296</div>
          <div style={{ marginTop: 4, fontSize: 10.5, opacity: 0.85 }}>Guide: Dr. Abhishek Kumar</div>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button className="menu-btn" onClick={() => setSidebarOpen(true)} aria-label="Menu">
              <IconMenu size={20} />
            </button>
            <div className="page-title-bar">{TITLES[page]}</div>
          </div>

          <div className="topbar-right">
            {user ? (
              <>
                <div className="user-pill">
                  <span>{user.username}</span>
                  <span className="role-tag">{user.role}</span>
                </div>
                <button className="btn btn-outline btn-sm" onClick={handleLogout}>
                  <IconLogOut size={15} /> Logout
                </button>
              </>
            ) : (
              <button className="btn btn-maroon btn-sm" onClick={() => setShowLogin(true)}>
                <IconLock size={15} /> Admin Login
              </button>
            )}
          </div>
        </header>

        <main className="content">
          {page === 'dashboard' && <Dashboard onNavigate={handleNavigate} refreshKey={refreshKey} />}
          {page === 'exhibitions' && (
            <Exhibitions user={user} onRequireLogin={() => setShowLogin(true)} onToast={showToast} onDataChange={triggerRefresh} />
          )}
          {page === 'fees' && (
            <Fees user={user} onRequireLogin={() => setShowLogin(true)} onToast={showToast} onDataChange={triggerRefresh} />
          )}
          {page === 'applications' && (
            <Applications user={user} onRequireLogin={() => setShowLogin(true)} onToast={showToast} onDataChange={triggerRefresh} />
          )}
          {page === 'stalls' && (
            <Stalls user={user} onRequireLogin={() => setShowLogin(true)} onToast={showToast} onPrintSlip={setPrintSlip} onDataChange={triggerRefresh} />
          )}
          {page === 'sales' && (
            <Sales user={user} onRequireLogin={() => setShowLogin(true)} onToast={showToast} onPrintSlip={setPrintSlip} onDataChange={triggerRefresh} />
          )}
          {page === 'tickets' && (
            <Tickets user={user} onRequireLogin={() => setShowLogin(true)} onToast={showToast} onPrintSlip={setPrintSlip} onDataChange={triggerRefresh} />
          )}
          {page === 'enquiries' && (
            <Enquiries user={user} onRequireLogin={() => setShowLogin(true)} onToast={showToast} onDataChange={triggerRefresh} />
          )}
          {page === 'reports' && <Reports onToast={showToast} />}
          {page === 'about' && <AboutDeveloper />}
        </main>

        {/* Footer with required Project & Developer details (NO serial number) */}
        <footer className="app-footer">
          <div>
            <strong>Trade Fair Automation System</strong> • Developed by <strong>Vishal Dwivedi</strong> (Reg./Roll No.: PU24/184296) • Father&apos;s Name: <strong>Daya Shankar Dwivedi</strong>
          </div>
          <div>
            Supervisor: <strong>Dr. Abhishek Kumar</strong> • Stack: <strong>React JS, Python</strong>
          </div>
        </footer>
      </div>

      {showLogin && (
        <LoginModal
          onClose={() => setShowLogin(false)}
          onLogin={(u) => {
            setUser(u);
            showToast(`Welcome, ${u.username}!`);
          }}
        />
      )}

      {printSlip && <PrintSlipModal slip={printSlip} onClose={() => setPrintSlip(null)} />}

      {toast && <div className={`toast ${toast.type === 'error' ? 'error' : ''}`}>{toast.message}</div>}
    </div>
  );
}

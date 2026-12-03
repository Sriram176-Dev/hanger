import React, { useState, useEffect } from 'react';
import { Plane, ShieldCheck, User, Menu, PanelLeftClose, PanelLeftOpen, Database, LogOut, Download, Smartphone, Edit3 } from 'lucide-react';
import { getDbStatus } from '../services/bookingService';

const Header = ({ activeTabTitle, isSidebarOpen, onToggleSidebar, currentUser, onLogout, onOpenQuickEdit }) => {
  const [dbStatus, setDbStatus] = useState({ database: 'Connecting...', isMongoConnected: false });
  const [deferredPrompt, setDeferredPrompt] = useState(null);
  const [isAppInstalled, setIsAppInstalled] = useState(false);

  useEffect(() => {
    const handleBeforeInstall = (e) => {
      e.preventDefault();
      setDeferredPrompt(e);
    };

    const handleAppInstalled = () => {
      setIsAppInstalled(true);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);

    if (window.matchMedia('(display-mode: standalone)').matches) {
      setIsAppInstalled(true);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const handleInstallPwa = async () => {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setIsAppInstalled(true);
      }
      setDeferredPrompt(null);
    } else {
      alert("GMR Hangar Booking PWA: Click your browser's menu (⋮ or ⨁) and select 'Install GMR Hangar' or 'Add to Home Screen'.");
    }
  };

  useEffect(() => {
    const checkDb = async () => {
      const status = await getDbStatus();
      setDbStatus(status);
    };
    checkDb();
    const interval = setInterval(checkDb, 5000);
    return () => clearInterval(interval);
  }, []);

  return (
    <header className="top-header">
      <div className="header-left">
        <button
          className="btn btn-outline btn-sm"
          onClick={onToggleSidebar}
          title={isSidebarOpen ? 'Tap to Close Navbar Sidebar' : 'Tap to Open Navbar Sidebar'}
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: '0.4rem',
            fontWeight: 700,
            padding: '0.45rem 0.75rem',
            backgroundColor: isSidebarOpen ? 'rgba(224, 242, 254, 0.6)' : '#0284c7',
            color: isSidebarOpen ? '#0284c7' : '#ffffff',
            border: '1.5px solid #0284c7',
            transition: 'all 0.2s ease'
          }}
        >
          {isSidebarOpen ? <PanelLeftClose size={18} /> : <PanelLeftOpen size={18} />}
          <span>{isSidebarOpen ? 'Close Menu' : 'Open Menu'}</span>
        </button>

        <h1 className="page-title" style={{ fontSize: '1.3rem', fontWeight: 800 }}>{activeTabTitle}</h1>
      </div>

      <div className="header-right" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
        {/* Universal Quick Edit TAT Button */}
        {onOpenQuickEdit && (
          <button
            className="btn btn-primary btn-sm"
            onClick={onOpenQuickEdit}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.45rem',
              fontWeight: 800,
              backgroundColor: '#0284c7',
              color: '#ffffff',
              padding: '0.45rem 0.95rem',
              borderRadius: 'var(--radius-md)',
              boxShadow: '0 2px 8px rgba(2, 132, 199, 0.35)',
              fontSize: '0.825rem',
              cursor: 'pointer'
            }}
            title="Edit Turnaround Time & Test Schedule Collisions for Any Flight"
          >
            <Edit3 size={15} />
            <span>Edit TAT / Booking</span>
          </button>
        )}

        {/* Authenticated User Profile & Logout */}
        <div className="user-profile">
          <div className="user-avatar" title={currentUser?.name || 'Duty Controller'}>
            <User size={18} />
          </div>
          <div className="user-info">
            <span className="user-name" style={{ fontWeight: 800 }}>{currentUser?.name || 'Shanmukha Srinivasa Moganti'}</span>
            <span className="user-role">{currentUser?.role || 'Shift Lead Controller'}</span>
          </div>

          {/* Logout Button */}
          {onLogout && (
            <button
              onClick={onLogout}
              className="btn btn-danger btn-sm"
              style={{
                marginLeft: '0.5rem',
                padding: '0.35rem 0.65rem',
                fontSize: '0.75rem',
                fontWeight: 700,
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem'
              }}
              title="Sign Out of Station Account"
            >
              <LogOut size={14} />
              <span>Logout</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
};

export default Header;

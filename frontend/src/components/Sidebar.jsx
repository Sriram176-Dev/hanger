import React from 'react';
import {
  LayoutDashboard,
  PlusCircle,
  Calendar,
  History,
  Grid,
  Plane,
  X,
  Upload,
  Download,
  FileSpreadsheet,
  Zap,
  Sparkles,
  Layers,
  LayoutGrid
} from 'lucide-react';

const navItems = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'currently-allocated', label: 'Currently Allocated', icon: LayoutGrid },
  { id: 'smart-planner', label: 'Smart Planner (12 Bays)', icon: Sparkles },
  { id: 'aircraft-gantt', label: 'Aircraft Gantt', icon: Plane },
  { id: 'new-booking', label: 'New Booking', icon: PlusCircle },
  { id: 'calendar', label: 'Calendar View', icon: Calendar },
  { id: 'booking-history', label: 'Booking History', icon: History },
  { id: 'hangar-status', label: 'Hangar Status', icon: Grid }
];

const Sidebar = ({
  activeTab,
  setActiveTab,
  isOpen,
  onToggleSidebar,
  onOpenUploadModal,
  onExportExcel
}) => {
  return (
    <aside className={`sidebar ${!isOpen ? 'collapsed' : ''}`}>
      <div className="sidebar-header" style={{ justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div className="sidebar-logo-icon">
            <Plane size={22} />
          </div>
          <div className="sidebar-brand">
            <span className="sidebar-brand-title">GMR Aero</span>
            <span className="sidebar-brand-subtitle">Technic MRO</span>
          </div>
        </div>
        <button
          className="close-btn"
          onClick={onToggleSidebar}
          title="Close Sidebar Menu"
          style={{ color: '#38bdf8' }}
        >
          <X size={18} />
        </button>
      </div>

      <nav className="sidebar-nav">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              className={`nav-item ${isActive ? 'active' : ''}`}
              onClick={() => setActiveTab(item.id)}
            >
              <Icon size={18} />
              <span>{item.label}</span>
            </button>
          );
        })}

        {/* Excel Data Management Section */}
        <div
          style={{
            margin: '0.75rem 0 0.4rem 0',
            paddingTop: '0.75rem',
            borderTop: '1px solid rgba(255, 255, 255, 0.1)',
            fontSize: '0.675rem',
            fontWeight: 800,
            letterSpacing: '0.08em',
            color: '#60a5fa',
            textTransform: 'uppercase',
            paddingLeft: '0.5rem'
          }}
        >
          Excel Data Options
        </div>

        {/* Upload Excel Button */}
        <button
          className="nav-item action-upload-btn"
          onClick={onOpenUploadModal}
          title="Upload & Import Excel / CSV Schedule Data"
          style={{
            backgroundColor: 'rgba(5, 150, 105, 0.15)',
            borderColor: 'rgba(16, 185, 129, 0.3)',
            color: '#6ee7b7'
          }}
        >
          <Upload size={18} style={{ color: '#34d399' }} />
          <span>Upload Excel</span>
        </button>

        {/* Export Excel Button */}
        <button
          className="nav-item action-export-btn"
          onClick={onExportExcel}
          title="Export All Current Bookings to Excel (.xlsx)"
          style={{
            backgroundColor: 'rgba(37, 99, 235, 0.15)',
            borderColor: 'rgba(96, 165, 250, 0.3)',
            color: '#93c5fd'
          }}
        >
          <Download size={18} style={{ color: '#60a5fa' }} />
          <span>Export Excel</span>
        </button>
      </nav>

      <div className="sidebar-footer">
        <div>Bay Slots Operational</div>
        <div className="shift-status-badge">
          <span className="status-dot-pulse"></span>
          <span style={{ fontSize: '0.75rem', fontWeight: 600 }}>Shift Alpha Active</span>
        </div>
      </div>
    </aside>
  );
};

export default Sidebar;


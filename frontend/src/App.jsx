import React, { useState, useEffect } from 'react';
import Header from './components/Header';
import Sidebar from './components/Sidebar';
import WelcomePage from './components/WelcomePage';
import Dashboard from './components/Dashboard';
import NewBookingForm from './components/NewBookingForm';
import HangarStatus from './components/HangarStatus';
import CalendarView from './components/CalendarView';
import BookingHistory from './components/BookingHistory';
import AircraftGanttView from './components/AircraftGanttView';
import BookingDetailModal from './components/BookingDetailModal';
import EditBookingModal from './components/EditBookingModal';
import FlightTransitionOverlay from './components/FlightTransitionOverlay';
import LoginForm from './components/LoginForm';
import ExcelUploadModal from './components/ExcelUploadModal';
import SmartHangarPlanner from './components/SmartHangarPlanner';
import CurrentlyAllocatedBoard from './components/CurrentlyAllocatedBoard';
import QuickEditSelectorModal from './components/QuickEditSelectorModal';
import { deleteBooking, fetchBookings, getBookings } from './services/bookingService';
import { exportBookingsToExcel } from './services/excelService';
import { getStoredUser, logout } from './services/authService';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }
  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }
  componentDidCatch(error, errorInfo) {
    console.error('ErrorBoundary caught error:', error, errorInfo);
  }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: '3rem', maxWidth: '600px', margin: '3rem auto', textAlign: 'center', backgroundColor: '#ffffff', borderRadius: '12px', border: '1px solid #cbd5e1', boxShadow: '0 10px 30px rgba(0,0,0,0.1)' }}>
          <div style={{ width: '56px', height: '56px', borderRadius: '50%', backgroundColor: '#fee2e2', color: '#dc2626', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 1.25rem auto', fontSize: '1.5rem', fontWeight: 900 }}>!</div>
          <h2 style={{ fontSize: '1.4rem', fontWeight: 800, color: '#0f172a', marginBottom: '0.75rem' }}>Something went wrong</h2>
          <p style={{ color: '#64748b', fontSize: '0.9rem', marginBottom: '1.5rem' }}>
            {this.state.error?.message || 'An unexpected rendering issue occurred.'}
          </p>
          <button
            onClick={() => {
              this.setState({ hasError: false, error: null });
              window.location.reload();
            }}
            style={{ padding: '0.65rem 1.5rem', backgroundColor: '#0284c7', color: '#ffffff', borderRadius: '6px', border: 'none', fontWeight: 700, cursor: 'pointer' }}
          >
            Reload Application
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

function App() {
  const [currentUser, setCurrentUser] = useState(getStoredUser());
  const [activeTab, setActiveTab] = useState('welcome');
  const [preselectedHangar, setPreselectedHangar] = useState(null);
  const [selectedBookingDetail, setSelectedBookingDetail] = useState(null);
  const [editingBooking, setEditingBooking] = useState(null);
  const [toasts, setToasts] = useState([]);
  const [refreshKey, setRefreshKey] = useState(0);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [isQuickEditSelectorOpen, setIsQuickEditSelectorOpen] = useState(false);
  const [dashboardTargetDate, setDashboardTargetDate] = useState(null);

  // Flight Flying Transition state
  const [isTransitioning, setIsTransitioning] = useState(false);
  const [targetTab, setTargetTab] = useState(null);

  // Fetch initial data from MongoDB API on mount and on refresh if authenticated
  useEffect(() => {
    if (currentUser) {
      fetchBookings();
    }
  }, [refreshKey, currentUser]);

  const handleSelectTab = (tabId) => {
    if (tabId === activeTab && !isTransitioning) return;
    setTargetTab(tabId);
    setIsTransitioning(true);
  };

  const handleTransitionComplete = () => {
    if (targetTab) {
      setActiveTab(targetTab);
    }
    setIsTransitioning(false);
    setTargetTab(null);
  };

  // Toggle Sidebar / Navbar state
  const toggleSidebar = () => {
    setIsSidebarOpen(prev => !prev);
  };

  // Trigger state refresh for live reactivity across all views
  const triggerRefresh = () => {
    setRefreshKey(prev => prev + 1);
  };

  // Toast Notification helper
  const showToast = (message, type = 'info') => {
    const id = Date.now();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 4000);
  };

  // Handle Export all schedule data to Excel (.xlsx)
  const handleExportExcel = () => {
    try {
      const bookings = getBookings();
      if (!bookings || bookings.length === 0) {
        showToast('No booking records found to export.', 'warning');
        return;
      }
      const filename = exportBookingsToExcel(bookings);
      showToast(`Successfully exported ${bookings.length} aircraft bookings to ${filename}!`, 'success');
    } catch (err) {
      console.error('Export Excel Error:', err);
      showToast(err.message || 'Failed to export Excel file.', 'error');
    }
  };

  // Handle Excel Upload Success -> immediately refresh & switch to Dashboard to display
  const handleUploadSuccess = () => {
    triggerRefresh();
    setActiveTab('dashboard');
    showToast('Excel schedule imported & saved! Displayed on Dashboard.', 'success');
  };

  // Handle Logout
  const handleLogout = () => {
    logout();
    setCurrentUser(null);
    setActiveTab('welcome');
    showToast('Logged out of station account.', 'info');
  };

  // Navigate to New Booking screen with optional preselected hangar
  const handleNavigateToNewBooking = (hangarName = null) => {
    setPreselectedHangar(hangarName);
    handleSelectTab('new-booking');
  };

  // Handle Delete directly from Modal
  const handleDeleteFromModal = async (id) => {
    if (window.confirm(`Delete booking ${id}?`)) {
      await deleteBooking(id);
      showToast('Booking deleted.', 'success');
      setSelectedBookingDetail(null);
      triggerRefresh();
    }
  };

  // Tab Title mapping
  const getTabTitle = (tabId = activeTab) => {
    switch (tabId) {
      case 'welcome': return 'Welcome to GMR Aero Technic MRO';
      case 'dashboard': return 'MRO Control Dashboard';
      case 'currently-allocated': return 'Currently Allocated Hangar Board (12 Bays)';
      case 'smart-planner': return 'Smart Hangar Planning & Multi-Bay Combinatorial Allocation';
      case 'aircraft-gantt': return 'Aircraft Fleet Gantt Charts (One Per Aircraft)';
      case 'new-booking': return 'Schedule New Hangar Booking';
      case 'calendar': return 'Planning Calendar & Timelines';
      case 'booking-history': return 'Booking Logs & History';
      case 'hangar-status': return 'Hangar Bay Operational Status';
      default: return 'GMR Aero Technic MRO';
    }
  };

  // UNAUTHENTICATED GATE: If user is not logged in, render LoginForm first
  if (!currentUser) {
    return (
      <>
        <LoginForm 
          onLoginSuccess={(user) => {
            setCurrentUser(user);
            triggerRefresh();
          }}
          showToast={showToast}
        />
        
        {/* Toast Notification Container */}
        <div className="toast-container">
          {toasts.map(t => (
            <div key={t.id} className={`toast ${t.type}`}>
              <span>{t.message}</span>
            </div>
          ))}
        </div>
      </>
    );
  }

  // If user is on Welcome landing page, display standalone full-screen Welcome view
  if (activeTab === 'welcome') {
    return (
      <div className="app-container" key={refreshKey}>
        {/* Flight Takeoff Transition Overlay */}
        <FlightTransitionOverlay
          isTransitioning={isTransitioning}
          targetTabTitle={getTabTitle(targetTab)}
          onTransitionComplete={handleTransitionComplete}
        />

        <WelcomePage onGetStarted={(tabId) => handleSelectTab(tabId)} />
      </div>
    );
  }

  return (
    <div className="app-container" key={refreshKey}>
      {/* Flight Takeoff Transition Overlay */}
      <FlightTransitionOverlay
        isTransitioning={isTransitioning}
        targetTabTitle={getTabTitle(targetTab)}
        onTransitionComplete={handleTransitionComplete}
      />

      {/* Sidebar Navigation */}
      <Sidebar
        activeTab={activeTab}
        setActiveTab={handleSelectTab}
        isOpen={isSidebarOpen}
        onToggleSidebar={toggleSidebar}
        onOpenUploadModal={() => setIsUploadModalOpen(true)}
        onExportExcel={handleExportExcel}
      />

      {/* Main Content Area */}
      <div className="main-wrapper">
        <Header
          activeTabTitle={getTabTitle()}
          isSidebarOpen={isSidebarOpen}
          onToggleSidebar={toggleSidebar}
          currentUser={currentUser}
          onLogout={handleLogout}
        />

        <main className="page-content">
          <ErrorBoundary>
            {activeTab === 'dashboard' && (
              <Dashboard
                onNavigateToNewBooking={handleNavigateToNewBooking}
                onNavigateToSmartPlanner={() => handleSelectTab('smart-planner')}
                onNavigateToCurrentlyAllocated={() => handleSelectTab('currently-allocated')}
                onViewBookingDetail={(b) => setSelectedBookingDetail(b)}
                onEditBooking={(b) => setEditingBooking(b)}
                showToast={showToast}
                triggerRefresh={triggerRefresh}
              />
            )}

            {activeTab === 'currently-allocated' && (
              <CurrentlyAllocatedBoard
                showToast={showToast}
                onViewBookingDetail={(b) => setSelectedBookingDetail(b)}
                onEditBooking={(b) => setEditingBooking(b)}
                triggerRefresh={triggerRefresh}
              />
            )}

            {activeTab === 'smart-planner' && (
              <SmartHangarPlanner
                showToast={showToast}
                onViewBookingDetail={(b) => setSelectedBookingDetail(b)}
                onEditBooking={(b) => setEditingBooking(b)}
                onPlanConfirmed={(saved) => {
                  triggerRefresh();
                  setActiveTab('dashboard');
                }}
              />
            )}

            {activeTab === 'aircraft-gantt' && (
              <AircraftGanttView
                onViewBookingDetail={(b) => setSelectedBookingDetail(b)}
                onEditBooking={(b) => setEditingBooking(b)}
                showToast={showToast}
                refreshTrigger={triggerRefresh}
              />
            )}

            {activeTab === 'new-booking' && (
              <NewBookingForm
                preselectedHangar={preselectedHangar}
                showToast={showToast}
                onBookingCreated={() => {
                  triggerRefresh();
                  setActiveTab('dashboard');
                }}
                onEditBooking={(b) => setEditingBooking(b)}
              />
            )}

            {activeTab === 'hangar-status' && (
              <HangarStatus
                onNavigateToNewBooking={handleNavigateToNewBooking}
                onViewBookingDetail={(b) => setSelectedBookingDetail(b)}
                onEditBooking={(b) => setEditingBooking(b)}
                showToast={showToast}
                triggerRefresh={triggerRefresh}
              />
            )}

            {activeTab === 'calendar' && (
              <CalendarView
                onViewBookingDetail={(b) => setSelectedBookingDetail(b)}
                onEditBooking={(b) => setEditingBooking(b)}
                showToast={showToast}
                refreshTrigger={triggerRefresh}
              />
            )}

            {activeTab === 'booking-history' && (
              <BookingHistory
                onViewDetail={(b) => setSelectedBookingDetail(b)}
                onEditBooking={(b) => setEditingBooking(b)}
                showToast={showToast}
                refreshTrigger={refreshKey}
              />
            )}
          </ErrorBoundary>
        </main>
      </div>

      {/* Booking Detail Modal */}
      {selectedBookingDetail && (
        <BookingDetailModal
          booking={selectedBookingDetail}
          onClose={() => setSelectedBookingDetail(null)}
          onDelete={handleDeleteFromModal}
          onEdit={(b) => {
            setSelectedBookingDetail(null);
            setEditingBooking(b);
          }}
          onUpdateSuccess={(updated) => {
            setSelectedBookingDetail(updated);
            triggerRefresh();
          }}
          showToast={showToast}
        />
      )}

      {/* Edit Booking & TAT Modification Modal */}
      {editingBooking && (
        <EditBookingModal
          booking={editingBooking}
          onClose={() => setEditingBooking(null)}
          onSaveSuccess={(updated) => {
            setEditingBooking(null);
            triggerRefresh();
          }}
          showToast={showToast}
        />
      )}

      {/* Excel & CSV Schedule Upload Modal */}
      <ExcelUploadModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        onImportSuccess={handleUploadSuccess}
        showToast={showToast}
      />

      {/* Toast Notification Container */}
      <div className="toast-container">
        {toasts.map(t => (
          <div key={t.id} className={`toast ${t.type}`}>
            <span>{t.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export default App;

import React, { useState, useEffect } from 'react';
import {
  Building2,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Plane,
  ArrowRight,
  Plus,
  Calendar,
  ChevronLeft,
  ChevronRight,
  Trash2,
  AlertCircle,
  Check,
  Sparkles,
  LayoutGrid,
  ParkingSquare,
  Edit3
} from 'lucide-react';
import {
  getHangarStatuses,
  getApronStatuses,
  getBookings,
  deleteBooking,
  approvePendingBooking,
  getRealtimeMetrics,
  TOTAL_HANGARS,
  TOTAL_APRON_SLOTS,
  TOTAL_FACILITY_SLOTS,
  formatHangarId
} from '../services/bookingService';

const Dashboard = ({ onNavigateToNewBooking, onNavigateToSmartPlanner, onNavigateToCurrentlyAllocated, onViewBookingDetail, onEditBooking, showToast, triggerRefresh }) => {
  const allBookings = getBookings();

  // Operational reference date state (defaults to first active booking date or 2026-07-29)
  const getInitialOperationalDate = () => {
    if (allBookings && allBookings.length > 0) {
      const sorted = [...allBookings].sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime());
      const firstStart = sorted[0]?.startDate?.split('T')[0];
      if (firstStart) return firstStart;
    }
    return '2026-07-29';
  };

  const [operationalDate, setOperationalDate] = useState(getInitialOperationalDate);
  const [cancelTarget, setCancelTarget] = useState(null);
  const [mfrFilter, setMfrFilter] = useState('ALL');

  // Selected date ISO
  const refDateISO = `${operationalDate}T12:00:00.000Z`;

  // Real-time metric counters
  const metrics = getRealtimeMetrics(refDateISO);
  const hangars = getHangarStatuses(refDateISO);
  const apronStands = getApronStatuses(refDateISO);
  const selectedDateObj = new Date(refDateISO);

  // Pending approval bookings list
  const pendingBookings = allBookings.filter(b => b.status === 'Pending Approval');

  // Handle Cancel Reservation
  const confirmCancelReservation = async () => {
    if (!cancelTarget) return;
    try {
      await deleteBooking(cancelTarget.id);
      if (showToast) showToast(`Reservation for ${cancelTarget.aircraftReg} cancelled.`, 'success');
      if (triggerRefresh) triggerRefresh();
      setCancelTarget(null);
    } catch (err) {
      if (showToast) showToast('Failed to cancel reservation.', 'error');
    }
  };

  // Handle Approve Pending Booking
  const handleApprove = async (bookingId) => {
    try {
      const approved = await approvePendingBooking(bookingId);
      showToast(`Booking approved! Assigned Hangar ${formatHangarId(approved.hangarId)}.`, 'success');
      if (triggerRefresh) triggerRefresh();
    } catch (err) {
      showToast(err.message || 'Failed to approve booking.', 'error');
    }
  };

  // Filter hangars by manufacturer
  const filteredHangars = hangars.filter(h => {
    if (mfrFilter === 'ALL') return true;
    if (!h.isOccupied || !h.activeBooking) return mfrFilter === 'ALL';
    return h.activeBooking.manufacturer === mfrFilter;
  });

  // Navigation helpers for Operational Date
  const navigateDateDays = (days) => {
    const d = new Date(`${operationalDate}T12:00:00.000Z`);
    d.setDate(d.getDate() + days);
    setOperationalDate(d.toISOString().split('T')[0]);
  };

  const formatDateLabel = (d) => {
    if (!d || isNaN(new Date(d).getTime())) return 'N/A';
    return new Date(d).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  const formatDateString = (isoString) => {
    if (!isoString) return 'N/A';
    const date = new Date(isoString);
    if (isNaN(date.getTime())) return String(isoString);
    return date.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    }) + ' ' + date.toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Quick Presets
  const presets = [
    { label: '29 Jul (Today)', date: '2026-07-29' },
    { label: '24 Jul (Emirates A380)', date: '2026-07-24' },
    { label: '28 Jul (IndiGo C-Check)', date: '2026-07-28' },
    { label: '02 Aug (Singapore A350)', date: '2026-08-02' },
    { label: '10 Aug (United B787)', date: '2026-08-10' }
  ];

  return (
    <div className="dashboard-container">
      {/* Operational Date Selector Header Banner */}
      <div
        style={{
          backgroundColor: 'var(--bg-card)',
          border: '1px solid var(--color-slate-200)',
          borderRadius: 'var(--radius-lg)',
          padding: '1.25rem 1.5rem',
          marginBottom: '1.5rem',
          boxShadow: 'var(--shadow-sm)',
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div className="sidebar-logo-icon" style={{ width: 40, height: 40 }}>
              <Calendar size={22} />
            </div>
            <div>
              <div className="detail-label" style={{ fontSize: '0.75rem', color: 'var(--color-primary)' }}>
                OPERATIONAL STATION DATE SELECTOR
              </div>
              <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.25rem', color: 'var(--color-navy)' }}>
                Viewing Station Data For: {selectedDateObj.toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit', month: 'long', year: 'numeric' })}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <button className="btn btn-secondary btn-sm" onClick={() => navigateDateDays(-1)} title="Previous Day">
              <ChevronLeft size={16} />
            </button>

            <input
              type="date"
              className="form-input font-mono"
              style={{ width: '160px', fontWeight: 700, padding: '0.5rem 0.75rem', borderColor: 'var(--color-primary)' }}
              value={operationalDate}
              onChange={(e) => setOperationalDate(e.target.value)}
            />

            <button className="btn btn-secondary btn-sm" onClick={() => navigateDateDays(1)} title="Next Day">
              <ChevronRight size={16} />
            </button>
          </div>
        </div>

        {/* Presets */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', paddingTop: '0.5rem', borderTop: '1px solid var(--color-slate-100)' }}>
          <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--color-slate-500)', textTransform: 'uppercase', marginRight: '0.25rem' }}>
            Quick Select Date:
          </span>
          {presets.map(p => (
            <button
              key={p.date}
              className={`view-tab ${operationalDate === p.date ? 'active' : ''}`}
              style={{ padding: '0.3rem 0.75rem', fontSize: '0.8rem' }}
              onClick={() => setOperationalDate(p.date)}
            >
              {p.label}
            </button>
          ))}
        </div>
      </div>

      {/* Pending Approvals Warning Alert Banner */}
      {pendingBookings.length > 0 && (
        <div style={{
          backgroundColor: '#fffbeb',
          border: '1px solid #fde68a',
          borderRadius: 'var(--radius-lg)',
          padding: '1.25rem 1.5rem',
          marginBottom: '1.5rem',
          boxShadow: '0 4px 12px rgba(217, 119, 6, 0.15)',
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem'
        }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
              <AlertTriangle size={22} style={{ color: '#d97706' }} />
              <span style={{ fontWeight: 800, fontSize: '1.05rem', color: '#b45309' }}>
                {pendingBookings.length} Booking Request{pendingBookings.length !== 1 ? 's' : ''} Pending Administrator Approval
              </span>
            </div>
            <span className="status-badge" style={{ backgroundColor: '#fffbeb', color: '#d97706', borderColor: '#fde68a', fontWeight: 800 }}>
              Action Required
            </span>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
            {pendingBookings.map(b => (
              <div key={b.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#ffffff', padding: '0.75rem 1rem', borderRadius: 'var(--radius-md)', border: '1px solid #fed7aa', flexWrap: 'wrap', gap: '0.5rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                  <span className="reg-tag">{b.aircraftReg}</span>
                  <div>
                    <span style={{ fontWeight: 700, color: 'var(--color-navy)' }}>{b.operator}</span> ({b.manufacturer} {b.aircraftType})
                  </div>
                  <div className="font-mono text-sm" style={{ color: '#64748b' }}>
                    {formatDateString(b.startDate)} ➔ {formatDateString(b.endDate)}
                  </div>
                </div>
                <button
                  className="btn btn-sm"
                  onClick={() => handleApprove(b.id)}
                  style={{ backgroundColor: '#059669', color: '#ffffff', fontWeight: 700 }}
                >
                  <Check size={14} />
                  <span>Approve & Auto-Allocate</span>
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* REQUIREMENT 14 & 15: Real-time Counters with Color Coding */}
      <div className="metrics-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))' }}>
        {/* Available Hangars (Green) */}
        <div className="metric-card" style={{ borderLeft: '4px solid #059669' }}>
          <div className="metric-info">
            <span className="metric-label">Available Hangars</span>
            <span className="metric-value" style={{ color: '#059669' }}>{metrics.availableHangars}</span>
            <span style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 600 }}>
              of {TOTAL_HANGARS} total bays
            </span>
          </div>
          <div className="metric-icon-box green">
            <CheckCircle2 size={24} />
          </div>
        </div>

        {/* Occupied Hangars (Blue) */}
        <div className="metric-card" style={{ borderLeft: '4px solid #0284c7' }}>
          <div className="metric-info">
            <span className="metric-label">Occupied Hangars</span>
            <span className="metric-value" style={{ color: '#0284c7' }}>{metrics.occupiedHangars}</span>
            <span style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 600 }}>
              {Math.round((metrics.occupiedHangars / TOTAL_HANGARS) * 100)}% hangar utilization
            </span>
          </div>
          <div className="metric-icon-box blue">
            <Building2 size={24} />
          </div>
        </div>

        {/* Apron Parking Stands (Amber) */}
        <div className="metric-card" style={{ borderLeft: '4px solid #f59e0b' }}>
          <div className="metric-info">
            <span className="metric-label">Apron Parking Stands</span>
            <span className="metric-value" style={{ color: '#d97706' }}>{metrics.occupiedApron || 0}</span>
            <span style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 600 }}>
              of {TOTAL_APRON_SLOTS} tarmac stands ({metrics.availableApron || TOTAL_APRON_SLOTS} free)
            </span>
          </div>
          <div className="metric-icon-box" style={{ backgroundColor: '#fef3c7', color: '#d97706' }}>
            <ParkingSquare size={24} />
          </div>
        </div>

        {/* Airbus Currently Parked */}
        <div className="metric-card" style={{ borderLeft: '4px solid #0369a1' }}>
          <div className="metric-info">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginBottom: '0.15rem' }}>
              <span className="metric-label">Airbus Parked</span>
              <span className="type-chip airbus" style={{ fontSize: '0.6rem', padding: '0.05rem 0.3rem' }}>Airbus</span>
            </div>
            <span className="metric-value" style={{ color: '#0369a1' }}>{metrics.airbusParked}</span>
            <span style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 600 }}>
              Max Limit: 6 simultaneous
            </span>
          </div>
          <div className="metric-icon-box" style={{ backgroundColor: '#e0f2fe', color: '#0284c7' }}>
            <Plane size={24} />
          </div>
        </div>

        {/* Boeing Currently Parked */}
        <div className="metric-card" style={{ borderLeft: '4px solid #1e293b' }}>
          <div className="metric-info">
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', marginBottom: '0.15rem' }}>
              <span className="metric-label">Boeing Parked</span>
              <span className="type-chip boeing" style={{ fontSize: '0.6rem', padding: '0.05rem 0.3rem' }}>Boeing</span>
            </div>
            <span className="metric-value" style={{ color: '#1e293b' }}>{metrics.boeingParked}</span>
            <span style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 600 }}>
              Max Limit: 6 simultaneous
            </span>
          </div>
          <div className="metric-icon-box" style={{ backgroundColor: '#f1f5f9', color: '#1e293b' }}>
            <Plane size={24} />
          </div>
        </div>

        {/* Total Aircraft */}
        <div className="metric-card" style={{ borderLeft: '4px solid #0f172a' }}>
          <div className="metric-info">
            <span className="metric-label">Total Aircraft Parked</span>
            <span className="metric-value" style={{ color: '#0f172a' }}>{metrics.totalAircraft}</span>
            <span style={{ fontSize: '0.7rem', color: metrics.totalAircraft >= 10 ? '#dc2626' : '#059669', fontWeight: 700 }}>
              Max Limit: 10 simultaneous
            </span>
          </div>
          <div className="metric-icon-box warning">
            <Clock size={24} />
          </div>
        </div>
      </div>

      {/* Fleet Distribution Bar */}
      <div
        className="fleet-analytics-widget"
        style={{
          backgroundColor: 'var(--bg-card)',
          border: '1px solid var(--color-slate-200)',
          borderRadius: 'var(--radius-lg)',
          padding: '1.25rem 1.5rem',
          marginBottom: '1.5rem',
          boxShadow: 'var(--shadow-sm)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Plane size={20} style={{ color: 'var(--color-primary)' }} />
            <span style={{ fontWeight: 800, fontSize: '1rem', color: 'var(--color-navy)', fontFamily: 'var(--font-display)' }}>
              Fleet Distribution & Filter — {formatDateLabel(selectedDateObj)}
            </span>
          </div>

          <div style={{ display: 'flex', gap: '0.35rem', alignItems: 'center' }}>
            <span style={{ fontSize: '0.725rem', fontWeight: 700, color: '#64748b', marginRight: '0.25rem', textTransform: 'uppercase' }}>Filter Bays:</span>
            {[
              { key: 'ALL', label: `All (12)` },
              { key: 'Airbus', label: `Airbus (${metrics.airbusParked})` },
              { key: 'Boeing', label: `Boeing (${metrics.boeingParked})` }
            ].map(f => (
              <button
                key={f.key}
                className={`view-tab ${mfrFilter === f.key ? 'active' : ''}`}
                onClick={() => setMfrFilter(f.key)}
                style={{ padding: '0.25rem 0.7rem', fontSize: '0.775rem' }}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        <div style={{ width: '100%', height: '14px', backgroundColor: '#e2e8f0', borderRadius: '7px', overflow: 'hidden', display: 'flex' }}>
          <div
            style={{
              width: metrics.totalAircraft > 0 ? `${(metrics.airbusParked / metrics.totalAircraft) * 100}%` : '50%',
              background: 'linear-gradient(90deg, #0284c7, #38bdf8)',
              transition: 'width 0.5s ease',
              borderRadius: '7px 0 0 7px'
            }}
          />
          <div
            style={{
              width: metrics.totalAircraft > 0 ? `${(metrics.boeingParked / metrics.totalAircraft) * 100}%` : '50%',
              background: 'linear-gradient(90deg, #334155, #1e293b)',
              transition: 'width 0.5s ease',
              borderRadius: '0 7px 7px 0'
            }}
          />
        </div>
      </div>

      {/* Master Hangars Section */}
      <div className="section-header" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
        <div className="section-title">
          <Building2 size={20} className="text-muted" />
          <span>Hangar Status Matrix — {formatDateLabel(selectedDateObj)} (Hangars 1–4)</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          {onNavigateToCurrentlyAllocated && (
            <button
              className="btn btn-outline btn-sm"
              onClick={onNavigateToCurrentlyAllocated}
              style={{ fontWeight: 800, borderColor: '#0284c7', color: '#0369a1', backgroundColor: '#e0f2fe' }}
              title="Open Currently Allocated Interactive Manual & Schedule Board"
            >
              <LayoutGrid size={16} style={{ color: '#0284c7' }} />
              <span>Currently Allocated ({TOTAL_HANGARS} Bays)</span>
            </button>
          )}

          {onNavigateToSmartPlanner && (
            <button
              className="btn btn-outline btn-sm"
              onClick={onNavigateToSmartPlanner}
              style={{ fontWeight: 800, borderColor: '#38bdf8', color: '#0369a1', backgroundColor: '#f0f9ff' }}
            >
              <Sparkles size={16} style={{ color: '#0284c7' }} />
              <span>Smart Multi-Bay Planner</span>
            </button>
          )}

          <button
            className="btn btn-primary btn-sm"
            onClick={() => onNavigateToNewBooking()}
            style={{ fontWeight: 800 }}
          >
            <Plus size={16} />
            <span>New Booking</span>
          </button>
        </div>
      </div>

      {/* Status Cards Grid H01–H12 */}
      <div className="hangar-grid">
        {filteredHangars.map((hangar) => {
          const { isOccupied, activeBooking } = hangar;

          return (
            <div key={hangar.id} className="hangar-card" style={{
              borderLeft: isOccupied ? '4px solid #0284c7' : '4px solid #059669'
            }}>
              <div className="hangar-card-header">
                <span className="hangar-title">
                  <Building2 size={18} style={{ color: '#38bdf8' }} />
                  <span>Hangar {formatHangarId(hangar.name)}</span>
                </span>
                <span className={`status-badge ${isOccupied ? 'occupied' : 'available'}`} style={{
                  backgroundColor: isOccupied ? '#e0f2fe' : '#ecfdf5',
                  color: isOccupied ? '#0284c7' : '#059669',
                  borderColor: isOccupied ? '#bae6fd' : '#a7f3d0'
                }}>
                  {isOccupied ? 'Occupied' : 'Available'}
                </span>
              </div>

              <div className="hangar-card-body">
                {isOccupied && activeBooking ? (
                  <>
                    <div className="hangar-aircraft-dock" style={{ backgroundColor: '#0f172a', position: 'relative' }}>
                      {activeBooking.imageUrl && !activeBooking.imageUrl.startsWith('./assets/') ? (
                        <img
                          src={activeBooking.imageUrl}
                          alt={`${activeBooking.aircraftReg} ${activeBooking.aircraftType}`}
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          loading="lazy"
                        />
                      ) : (
                        <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)' }}>
                          <Plane size={32} style={{ color: '#38bdf8', opacity: 0.7 }} />
                        </div>
                      )}
                      <div style={{ position: 'absolute', bottom: 6, left: 6 }}>
                        <span className="reg-tag" style={{ fontSize: '0.8rem', padding: '0.15rem 0.45rem', backgroundColor: 'rgba(255,255,255,0.95)', fontWeight: 800 }}>
                          {activeBooking.aircraftReg}
                        </span>
                      </div>
                      <div style={{ position: 'absolute', bottom: 6, right: 6 }}>
                        <span className={`type-chip ${(activeBooking.manufacturer || '').toLowerCase()}`} style={{ fontSize: '0.65rem', fontWeight: 700 }}>
                          {activeBooking.manufacturer} {activeBooking.aircraftType}
                        </span>
                      </div>
                    </div>

                    <div className="card-detail-row">
                      <span className="detail-label">Operator</span>
                      <span className="detail-value" style={{ fontWeight: 700, color: 'var(--color-navy)' }}>
                        {activeBooking.operator}
                      </span>
                    </div>

                    <div className="card-detail-row">
                      <span className="detail-label">Maintenance Scope</span>
                      <span className="detail-value" style={{ fontWeight: 600 }}>{activeBooking.maintenanceType}</span>
                    </div>

                    <div className="card-detail-row">
                      <span className="detail-label">Auto Released At</span>
                      <span className="detail-value font-mono" style={{ fontWeight: 700, color: '#0369a1' }}>
                        {formatDateString(activeBooking.endDate)}
                      </span>
                    </div>

                    <div className="card-detail-row">
                      <span className="detail-label">Lead Engineer</span>
                      <span className="detail-value" style={{ fontWeight: 600 }}>{activeBooking.engineerName}</span>
                    </div>
                  </>
                ) : (
                  <div className="hangar-open-bay">
                    <Plane size={32} style={{ color: '#059669', opacity: 0.8, marginBottom: '0.35rem' }} />
                    <div style={{ fontWeight: 800, color: '#059669', fontSize: '0.95rem' }}>Bay Hangar {formatHangarId(hangar.name)} Available</div>
                    <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.2rem' }}>Ready for automatic assignment</div>
                  </div>
                )}
              </div>

              <div className="hangar-card-footer">
                {isOccupied && activeBooking ? (
                  <div style={{ display: 'flex', gap: '0.4rem', width: '100%' }}>
                    <button
                      className="btn btn-primary btn-sm"
                      style={{ padding: '0.35rem 0.65rem', fontSize: '0.75rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.3rem', backgroundColor: '#0284c7' }}
                      onClick={() => (onEditBooking ? onEditBooking(activeBooking) : onViewBookingDetail(activeBooking))}
                      title="Edit Booking & Modify TAT"
                    >
                      <Edit3 size={13} />
                      <span>Edit TAT</span>
                    </button>
                    <button
                      className="btn btn-secondary btn-sm"
                      style={{ flex: 1 }}
                      onClick={() => onViewBookingDetail(activeBooking)}
                    >
                      <span>Details</span>
                      <ArrowRight size={14} />
                    </button>
                    <button
                      className="btn btn-danger btn-sm"
                      style={{ padding: '0.4rem 0.65rem' }}
                      onClick={() => setCancelTarget(activeBooking)}
                      title="Cancel Hangar Reservation"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ) : (
                  <button
                    className="btn btn-outline btn-sm"
                    style={{ width: '100%' }}
                    onClick={() => onNavigateToNewBooking()}
                  >
                    <Plus size={14} />
                    <span>Auto Booking</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Apron Parking Stands Section (AP-01 to AP-10) */}
      <div className="section-header" style={{ marginTop: '2rem', flexWrap: 'wrap', gap: '0.75rem' }}>
        <div className="section-title">
          <ParkingSquare size={20} style={{ color: '#d97706' }} />
          <span>Apron Parking Ramp — {formatDateLabel(selectedDateObj)} (Stands AP-01–AP-10)</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <span style={{ fontSize: '0.8rem', fontWeight: 700, color: '#92400e', backgroundColor: '#fef3c7', padding: '0.25rem 0.65rem', borderRadius: 'var(--radius-full)', border: '1px solid #fde68a' }}>
            {metrics.occupiedApron || 0} / 10 Stands Parked ({metrics.availableApron || TOTAL_APRON_SLOTS} Free)
          </span>
          {onNavigateToCurrentlyAllocated && (
            <button
              className="btn btn-outline btn-sm"
              onClick={onNavigateToCurrentlyAllocated}
              style={{ fontWeight: 700, borderColor: '#fde68a', color: '#b45309', backgroundColor: '#fffbeb' }}
            >
              <LayoutGrid size={15} />
              <span>Manage Apron Allocations</span>
            </button>
          )}
        </div>
      </div>

      {/* Apron Stands Grid AP-01 to AP-10 */}
      <div className="hangar-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}>
        {apronStands.map((stand) => {
          const { isOccupied, activeBooking } = stand;

          return (
            <div
              key={stand.name}
              className="hangar-card"
              style={{
                borderLeft: isOccupied ? '4px solid #f59e0b' : '4px solid #10b981',
                backgroundColor: isOccupied ? '#ffffff' : '#f8fafc'
              }}
            >
              <div className="hangar-card-header" style={{ backgroundColor: isOccupied ? '#fffbeb' : '#f1f5f9' }}>
                <span className="hangar-title">
                  <ParkingSquare size={18} style={{ color: '#d97706' }} />
                  <span style={{ fontWeight: 800 }}>Stand {stand.name}</span>
                </span>
                <span
                  className={`status-badge ${isOccupied ? 'occupied' : 'available'}`}
                  style={{
                    backgroundColor: isOccupied ? '#fef3c7' : '#ecfdf5',
                    color: isOccupied ? '#b45309' : '#059669',
                    borderColor: isOccupied ? '#fde68a' : '#a7f3d0'
                  }}
                >
                  {isOccupied ? 'Parked' : 'Available'}
                </span>
              </div>

              <div className="hangar-card-body">
                {isOccupied && activeBooking ? (
                  <>
                    <div className="hangar-aircraft-dock" style={{ backgroundColor: '#0f172a', position: 'relative', height: '110px' }}>
                      {activeBooking.imageUrl && !activeBooking.imageUrl.startsWith('./assets/') ? (
                        <img
                          src={activeBooking.imageUrl}
                          alt={`${activeBooking.aircraftReg} ${activeBooking.aircraftType}`}
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          loading="lazy"
                        />
                      ) : (
                        <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)' }}>
                          <Plane size={28} style={{ color: '#fbbf24', opacity: 0.8 }} />
                        </div>
                      )}
                      <div style={{ position: 'absolute', bottom: 6, left: 6 }}>
                        <span className="reg-tag" style={{ fontSize: '0.75rem', padding: '0.1rem 0.4rem', backgroundColor: 'rgba(255,255,255,0.95)', fontWeight: 800 }}>
                          {activeBooking.aircraftReg}
                        </span>
                      </div>
                      <div style={{ position: 'absolute', bottom: 6, right: 6 }}>
                        <span className="type-chip" style={{ fontSize: '0.6rem', fontWeight: 700, backgroundColor: '#fef3c7', color: '#b45309' }}>
                          {activeBooking.manufacturer} {activeBooking.aircraftType}
                        </span>
                      </div>
                    </div>

                    <div className="card-detail-row">
                      <span className="detail-label">Operator</span>
                      <span className="detail-value" style={{ fontWeight: 700, color: 'var(--color-navy)' }}>
                        {activeBooking.operator}
                      </span>
                    </div>

                    <div className="card-detail-row">
                      <span className="detail-label">Purpose</span>
                      <span className="detail-value" style={{ fontWeight: 600, color: '#d97706' }}>
                        {activeBooking.maintenanceType || 'Apron Parking'}
                      </span>
                    </div>

                    <div className="card-detail-row">
                      <span className="detail-label">Until</span>
                      <span className="detail-value font-mono" style={{ fontWeight: 700, color: '#0369a1' }}>
                        {formatDateString(activeBooking.endDate)}
                      </span>
                    </div>
                  </>
                ) : (
                  <div className="hangar-open-bay" style={{ padding: '1rem 0' }}>
                    <ParkingSquare size={28} style={{ color: '#10b981', opacity: 0.8, marginBottom: '0.25rem' }} />
                    <div style={{ fontWeight: 800, color: '#059669', fontSize: '0.85rem' }}>Stand {stand.name} Open</div>
                    <div style={{ fontSize: '0.7rem', color: '#64748b' }}>Ready for tarmac parking</div>
                  </div>
                )}
              </div>

              <div className="hangar-card-footer">
                {isOccupied && activeBooking ? (
                  <div style={{ display: 'flex', gap: '0.4rem', width: '100%' }}>
                    <button
                      className="btn btn-primary btn-sm"
                      style={{ padding: '0.35rem 0.65rem', fontSize: '0.75rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.3rem', backgroundColor: '#0284c7' }}
                      onClick={() => (onEditBooking ? onEditBooking(activeBooking) : onViewBookingDetail(activeBooking))}
                      title="Edit Booking & Modify TAT"
                    >
                      <Edit3 size={13} />
                      <span>Edit TAT</span>
                    </button>
                    <button
                      className="btn btn-secondary btn-sm"
                      style={{ flex: 1 }}
                      onClick={() => onViewBookingDetail(activeBooking)}
                    >
                      <span>Details</span>
                      <ArrowRight size={14} />
                    </button>
                    <button
                      className="btn btn-danger btn-sm"
                      style={{ padding: '0.4rem 0.65rem' }}
                      onClick={() => setCancelTarget(activeBooking)}
                      title="Release Stand Reservation"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ) : (
                  <button
                    className="btn btn-outline btn-sm"
                    style={{ width: '100%', borderColor: '#cbd5e1' }}
                    onClick={() => onNavigateToNewBooking()}
                  >
                    <Plus size={14} />
                    <span>Park Aircraft</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Cancel Confirmation Modal */}
      {cancelTarget && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '450px' }}>
            <div className="modal-header">
              <h3 className="modal-title" style={{ color: 'var(--color-danger)', fontSize: '1.1rem' }}>
                Cancel Hangar Reservation?
              </h3>
              <button className="close-btn" onClick={() => setCancelTarget(null)}>✕</button>
            </div>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <p style={{ color: 'var(--color-slate-700)', fontSize: '0.925rem' }}>
                Are you sure you want to cancel reservation <strong>{cancelTarget.id}</strong> for <strong>{cancelTarget.aircraftReg}</strong>?
              </p>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary btn-sm" onClick={() => setCancelTarget(null)}>
                Keep Reservation
              </button>
              <button className="btn btn-danger btn-sm" onClick={confirmCancelReservation}>
                Confirm Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Dashboard;

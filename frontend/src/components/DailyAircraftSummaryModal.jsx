import React, { useState, useMemo, useEffect } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Plane,
  Clock,
  Building2,
  MapPin,
  CheckCircle2,
  Wrench,
  User,
  X,
  Search,
  Filter,
  Download,
  Edit3,
  Eye,
  ArrowRight,
  Shield,
  Layers,
  Sparkles,
  AlertCircle
} from 'lucide-react';
import { getAircraftImageUrl, formatHangarId } from '../services/bookingService';
import { getAircraftPhotoSync } from '../services/planespottersService';

/**
 * Intelligent manufacturer classifier:
 * Classifies an aircraft as 'Airbus', 'Boeing', 'ATR', or other
 */
export const getAircraftManufacturer = (booking) => {
  if (!booking) return 'Other';
  const rawAc = String(booking.ac || booking.manufacturer || '').trim();
  const rawType = String(booking.acType || booking.aircraftType || '').trim();
  const combined = `${rawAc} ${rawType}`.toUpperCase();

  if (
    combined.includes('AIRBUS') ||
    combined.includes('A3') ||
    combined.includes('A220') ||
    combined.includes('CEO') ||
    combined.includes('NEO')
  ) {
    return 'Airbus';
  }
  if (
    combined.includes('BOEING') ||
    combined.includes('B7') ||
    combined.includes('737') ||
    combined.includes('777') ||
    combined.includes('787') ||
    combined.includes('747') ||
    combined.includes('767') ||
    combined.includes('MAX') ||
    combined.includes('NG') ||
    combined.includes('BCF')
  ) {
    return 'Boeing';
  }
  if (combined.includes('ATR')) {
    return 'ATR';
  }
  if (combined.includes('BOMBARDIER') || combined.includes('CRJ') || combined.includes('Q400')) {
    return 'Bombardier';
  }
  if (combined.includes('EMBRAER') || combined.includes('ERJ') || combined.includes('E190') || combined.includes('E195')) {
    return 'Embraer';
  }
  return rawAc || 'Other';
};

/**
 * Get Daily Operational Status (Arriving, Departing, or In-Maintenance)
 */
const getDayStayStatus = (booking, targetDateStr) => {
  if (!booking || !booking.startDate || !booking.endDate) return { label: 'In Maintenance', color: '#0284c7', type: 'mid' };
  const bStart = booking.startDate.split('T')[0];
  const bEnd = booking.endDate.split('T')[0];
  const startTime = booking.startDate.includes('T') ? booking.startDate.split('T')[1].substring(0, 5) : '08:00';
  const endTime = booking.endDate.includes('T') ? booking.endDate.split('T')[1].substring(0, 5) : '18:00';

  if (bStart === targetDateStr && bEnd === targetDateStr) {
    return {
      label: `Single-Day Turnaround (${startTime} ➔ ${endTime})`,
      color: '#8b5cf6',
      badgeClass: 'badge-purple',
      type: 'single'
    };
  }
  if (bStart === targetDateStr) {
    return {
      label: `Arriving Today (${startTime})`,
      color: '#10b981',
      badgeClass: 'badge-green',
      type: 'arrival'
    };
  }
  if (bEnd === targetDateStr) {
    return {
      label: `Departing Today (${endTime})`,
      color: '#f59e0b',
      badgeClass: 'badge-orange',
      type: 'departure'
    };
  }
  return {
    label: 'In Maintenance (Full Day)',
    color: '#0284c7',
    badgeClass: 'badge-blue',
    type: 'mid'
  };
};

/**
 * Format ISO Date string into human readable header
 */
const formatDateHeader = (isoStr) => {
  if (!isoStr) return '';
  const parts = isoStr.split('-');
  if (parts.length < 3) return isoStr;
  const y = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10) - 1;
  const d = parseInt(parts[2], 10);
  const dObj = new Date(y, m, d);
  return dObj.toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  });
};

const formatDateShort = (isoStr) => {
  if (!isoStr) return '';
  const parts = isoStr.split('T')[0].split('-');
  if (parts.length < 3) return isoStr;
  const months = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  return `${parts[2]} ${months[parseInt(parts[1], 10) - 1]} ${parts[0]}`;
};

const DailyAircraftSummaryModal = ({
  isOpen,
  dateStr,
  bookings = [],
  onClose,
  onViewBookingDetail,
  onEditBooking,
  onChangeDate
}) => {
  const [filterMfr, setFilterMfr] = useState('ALL'); // 'ALL' | 'Airbus' | 'Boeing' | 'ATR' | 'Other'
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('bay'); // 'bay' | 'reg' | 'mfr' | 'check'

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // Prevent background scrolling when modal is open
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = 'unset';
    }
    return () => {
      document.body.style.overflow = 'unset';
    };
  }, [isOpen]);

  // Compute all aircraft scheduled on target date
  const dayAircrafts = useMemo(() => {
    if (!dateStr || !Array.isArray(bookings)) return [];
    return bookings.filter(b => {
      if (!b.startDate || !b.endDate) return false;
      const bStart = b.startDate.split('T')[0];
      const bEnd = b.endDate.split('T')[0];
      return dateStr >= bStart && dateStr <= bEnd;
    });
  }, [dateStr, bookings]);

  // Breakdown statistics
  const stats = useMemo(() => {
    const total = dayAircrafts.length;
    let airbus = 0;
    let boeing = 0;
    let atr = 0;
    let other = 0;

    dayAircrafts.forEach(b => {
      const mfr = getAircraftManufacturer(b);
      if (mfr === 'Airbus') airbus++;
      else if (mfr === 'Boeing') boeing++;
      else if (mfr === 'ATR') atr++;
      else other++;
    });

    const airbusPct = total > 0 ? Math.round((airbus / total) * 100) : 0;
    const boeingPct = total > 0 ? Math.round((boeing / total) * 100) : 0;
    const otherPct = total > 0 ? Math.round(((atr + other) / total) * 100) : 0;

    return {
      total,
      airbus,
      boeing,
      atr,
      other,
      airbusPct,
      boeingPct,
      otherPct
    };
  }, [dayAircrafts]);

  // Filter and sort aircrafts
  const filteredAircrafts = useMemo(() => {
    return dayAircrafts
      .filter(b => {
        const mfr = getAircraftManufacturer(b);
        if (filterMfr !== 'ALL') {
          if (filterMfr === 'Other') {
            if (mfr === 'Airbus' || mfr === 'Boeing') return false;
          } else if (mfr !== filterMfr) {
            return false;
          }
        }

        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase().trim();
          const reg = (b.aircraftReg || '').toLowerCase();
          const op = (b.operator || b.customer || '').toLowerCase();
          const flight = (b.flightNo || '').toLowerCase();
          const hangar = (b.hangarId || '').toLowerCase();
          const type = (b.aircraftType || b.acType || '').toLowerCase();
          const scope = (b.maintenanceType || b.check || '').toLowerCase();
          return (
            reg.includes(q) ||
            op.includes(q) ||
            flight.includes(q) ||
            hangar.includes(q) ||
            type.includes(q) ||
            scope.includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'bay') {
          const hA = String(a.hangarId || '');
          const hB = String(b.hangarId || '');
          return hA.localeCompare(hB, undefined, { numeric: true });
        }
        if (sortBy === 'reg') {
          return String(a.aircraftReg || '').localeCompare(String(b.aircraftReg || ''));
        }
        if (sortBy === 'mfr') {
          const mA = getAircraftManufacturer(a);
          const mB = getAircraftManufacturer(b);
          return mA.localeCompare(mB);
        }
        if (sortBy === 'check') {
          return String(a.maintenanceType || a.check || '').localeCompare(String(b.maintenanceType || b.check || ''));
        }
        return 0;
      });
  }, [dayAircrafts, filterMfr, searchQuery, sortBy]);

  // Date Navigation
  const handleNavDate = (offsetDays) => {
    if (!dateStr || !onChangeDate) return;
    const parts = dateStr.split('-');
    const curr = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
    curr.setDate(curr.getDate() + offsetDays);
    const newIso = `${curr.getFullYear()}-${String(curr.getMonth() + 1).padStart(2, '0')}-${String(curr.getDate()).padStart(2, '0')}`;
    onChangeDate(newIso);
  };

  // Export Day CSV
  const handleExportDayCSV = () => {
    if (dayAircrafts.length === 0) return;
    const headers = [
      'Registration',
      'Manufacturer',
      'Aircraft Type',
      'Operator / Airline',
      'Flight No',
      'Hangar Bay',
      'Maintenance Scope',
      'Daily Status',
      'Start Date & Time',
      'End Date & Time',
      'Lead Engineer',
      'Remarks'
    ];

    const rows = dayAircrafts.map(b => {
      const mfr = getAircraftManufacturer(b);
      const dayStatus = getDayStayStatus(b, dateStr);
      return [
        b.aircraftReg,
        mfr,
        `"${b.aircraftType || b.acType || ''}"`,
        `"${b.operator || b.customer || ''}"`,
        b.flightNo || 'N/A',
        formatHangarId(b.hangarId),
        `"${b.maintenanceType || b.check || ''}"`,
        `"${dayStatus.label}"`,
        b.startDate.replace('T', ' '),
        b.endDate.replace('T', ' '),
        `"${b.engineerName || ''}"`,
        `"${(b.remarks || '').replace(/"/g, '""')}"`
      ];
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `GMR_Aircraft_Fleet_${dateStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  if (!isOpen) return null;

  return (
    <div className="daily-modal-overlay" onClick={onClose}>
      <div className="daily-modal-container" onClick={(e) => e.stopPropagation()}>
        
        {/* MODAL HEADER */}
        <div className="daily-modal-header">
          <div className="daily-modal-header-left">
            <div className="daily-modal-badge-icon">
              <CalendarIcon size={22} color="#38bdf8" />
            </div>
            <div>
              <div className="daily-modal-subtitle">DAILY FLEET ROSTER & HANGAR ALLOCATION</div>
              <h2 className="daily-modal-title">{formatDateHeader(dateStr)}</h2>
            </div>
          </div>

          <div className="daily-modal-header-nav">
            <button
              className="daily-nav-btn"
              onClick={() => handleNavDate(-1)}
              title="Navigate to Previous Day"
            >
              <ChevronLeft size={16} />
              <span>Prev Day</span>
            </button>

            <input
              type="date"
              className="daily-date-picker"
              value={dateStr || ''}
              onChange={(e) => onChangeDate && onChangeDate(e.target.value)}
              title="Pick a specific date"
            />

            <button
              className="daily-nav-btn"
              onClick={() => handleNavDate(1)}
              title="Navigate to Next Day"
            >
              <span>Next Day</span>
              <ChevronRight size={16} />
            </button>

            <button
              className="daily-close-btn"
              onClick={onClose}
              title="Close Dialog (Esc)"
            >
              <X size={20} />
            </button>
          </div>
        </div>

        {/* SUMMARY STATS ROW (TOTAL, AIRBUS, BOEING COUNTS) */}
        <div className="daily-stats-row">
          {/* TOTAL AIRCRAFTS */}
          <div className="daily-stat-card total-card">
            <div className="daily-stat-header">
              <span className="daily-stat-label">TOTAL AIRCRAFTS</span>
              <div className="daily-stat-icon-wrap" style={{ backgroundColor: '#081b33', color: '#38bdf8' }}>
                <Plane size={18} />
              </div>
            </div>
            <div className="daily-stat-value font-mono">{stats.total}</div>
            <div className="daily-stat-footer">
              <span className="daily-stat-sub">Active in Hangar Bays & Aprons</span>
            </div>
          </div>

          {/* AIRBUS AIRCRAFTS */}
          <div className="daily-stat-card airbus-card">
            <div className="daily-stat-header">
              <span className="daily-stat-label" style={{ color: '#0284c7' }}>AIRBUS FLEET</span>
              <div className="daily-stat-icon-wrap" style={{ backgroundColor: '#e0f2fe', color: '#0284c7' }}>
                <span style={{ fontWeight: 900, fontSize: '0.85rem' }}>A</span>
              </div>
            </div>
            <div className="daily-stat-value font-mono" style={{ color: '#0369a1' }}>
              {stats.airbus}
            </div>
            <div className="daily-stat-footer">
              <span className="daily-stat-pill" style={{ backgroundColor: '#e0f2fe', color: '#0369a1' }}>
                {stats.airbusPct}% of Day Fleet
              </span>
              <span className="daily-stat-sub">A320 • A321 • A350</span>
            </div>
          </div>

          {/* BOEING AIRCRAFTS */}
          <div className="daily-stat-card boeing-card">
            <div className="daily-stat-header">
              <span className="daily-stat-label" style={{ color: '#4f46e5' }}>BOEING FLEET</span>
              <div className="daily-stat-icon-wrap" style={{ backgroundColor: '#e0e7ff', color: '#4f46e5' }}>
                <span style={{ fontWeight: 900, fontSize: '0.85rem' }}>B</span>
              </div>
            </div>
            <div className="daily-stat-value font-mono" style={{ color: '#3730a3' }}>
              {stats.boeing}
            </div>
            <div className="daily-stat-footer">
              <span className="daily-stat-pill" style={{ backgroundColor: '#e0e7ff', color: '#3730a3' }}>
                {stats.boeingPct}% of Day Fleet
              </span>
              <span className="daily-stat-sub">B737 • B777 • B787</span>
            </div>
          </div>

          {/* OTHER / REGIONAL (IF PRESENT) */}
          {(stats.atr > 0 || stats.other > 0) && (
            <div className="daily-stat-card other-card">
              <div className="daily-stat-header">
                <span className="daily-stat-label" style={{ color: '#059669' }}>REGIONAL / ATR</span>
                <div className="daily-stat-icon-wrap" style={{ backgroundColor: '#d1fae5', color: '#059669' }}>
                  <span style={{ fontWeight: 900, fontSize: '0.85rem' }}>R</span>
                </div>
              </div>
              <div className="daily-stat-value font-mono" style={{ color: '#047857' }}>
                {stats.atr + stats.other}
              </div>
              <div className="daily-stat-footer">
                <span className="daily-stat-pill" style={{ backgroundColor: '#d1fae5', color: '#047857' }}>
                  {stats.otherPct}%
                </span>
                <span className="daily-stat-sub">ATR 72 • Regional Turboprops</span>
              </div>
            </div>
          )}
        </div>

        {/* TOOLBAR: FILTER TABS, SEARCH, AND EXPORT */}
        <div className="daily-toolbar">
          <div className="daily-filter-tabs">
            <button
              className={`daily-filter-tab ${filterMfr === 'ALL' ? 'active' : ''}`}
              onClick={() => setFilterMfr('ALL')}
            >
              <span>All Aircrafts</span>
              <span className="daily-tab-count">{stats.total}</span>
            </button>

            <button
              className={`daily-filter-tab airbus-tab ${filterMfr === 'Airbus' ? 'active' : ''}`}
              onClick={() => setFilterMfr('Airbus')}
            >
              <span className="mfr-dot airbus-dot"></span>
              <span>Airbus</span>
              <span className="daily-tab-count">{stats.airbus}</span>
            </button>

            <button
              className={`daily-filter-tab boeing-tab ${filterMfr === 'Boeing' ? 'active' : ''}`}
              onClick={() => setFilterMfr('Boeing')}
            >
              <span className="mfr-dot boeing-dot"></span>
              <span>Boeing</span>
              <span className="daily-tab-count">{stats.boeing}</span>
            </button>

            {(stats.atr > 0 || stats.other > 0) && (
              <button
                className={`daily-filter-tab other-tab ${filterMfr === 'Other' ? 'active' : ''}`}
                onClick={() => setFilterMfr('Other')}
              >
                <span className="mfr-dot other-dot"></span>
                <span>Other</span>
                <span className="daily-tab-count">{stats.atr + stats.other}</span>
              </button>
            )}
          </div>

          <div className="daily-toolbar-right">
            <div className="daily-search-wrap">
              <Search size={15} className="daily-search-icon" />
              <input
                type="text"
                placeholder="Search Reg, Operator, Bay, Flight, Scope..."
                className="daily-search-input"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              {searchQuery && (
                <button
                  className="daily-search-clear"
                  onClick={() => setSearchQuery('')}
                  title="Clear search"
                >
                  <X size={13} />
                </button>
              )}
            </div>

            <select
              className="daily-sort-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              title="Sort Aircraft Order"
            >
              <option value="bay">Sort by Bay</option>
              <option value="reg">Sort by Reg</option>
              <option value="mfr">Sort by Make</option>
              <option value="check">Sort by Scope</option>
            </select>

            <button
              className="daily-export-btn"
              onClick={handleExportDayCSV}
              disabled={dayAircrafts.length === 0}
              title={`Export ${dayAircrafts.length} aircraft records for ${dateStr} as CSV`}
            >
              <Download size={14} />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* AIRCRAFT LIST CONTENT */}
        <div className="daily-modal-content">
          {filteredAircrafts.length === 0 ? (
            <div className="daily-empty-state">
              <div className="daily-empty-icon-circle">
                <Plane size={36} color="#94a3b8" />
              </div>
              <h3 className="daily-empty-title">
                {dayAircrafts.length === 0
                  ? `No aircrafts scheduled on ${formatDateHeader(dateStr)}`
                  : 'No aircrafts match the current filter or search criteria.'}
              </h3>
              <p className="daily-empty-desc">
                {dayAircrafts.length === 0
                  ? 'All 13 Hangar Bays and 10 Apron Slots are vacant or available for new maintenance allocations on this date.'
                  : 'Try clearing your search query or selecting "All Aircrafts" to view the full fleet.'}
              </p>
              {searchQuery && (
                <button
                  className="btn btn-secondary btn-sm"
                  style={{ marginTop: '0.75rem' }}
                  onClick={() => {
                    setSearchQuery('');
                    setFilterMfr('ALL');
                  }}
                >
                  Reset Filters
                </button>
              )}
            </div>
          ) : (
            <div className="daily-aircraft-grid">
              {filteredAircrafts.map((b) => {
                const mfr = getAircraftManufacturer(b);
                const isAirbus = mfr === 'Airbus';
                const isBoeing = mfr === 'Boeing';
                const isATR = mfr === 'ATR';

                const dayStatus = getDayStayStatus(b, dateStr);
                const resolvedImg = getAircraftImageUrl(b.manufacturer, b.aircraftType, b.imageUrl, b.aircraftReg);
                const cleanBay = formatHangarId(b.hangarId);

                const startTimeStr = b.startDate.includes('T') ? b.startDate.split('T')[1].substring(0, 5) : '08:00';
                const endTimeStr = b.endDate.includes('T') ? b.endDate.split('T')[1].substring(0, 5) : '18:00';

                return (
                  <div key={b.id} className={`daily-aircraft-card ${isAirbus ? 'airbus-border' : isBoeing ? 'boeing-border' : 'other-border'}`}>
                    
                    {/* CARD HEADER */}
                    <div className="daily-card-top">
                      <div className="daily-card-reg-wrap">
                        <span className="daily-card-reg font-mono">{b.aircraftReg}</span>
                        <span
                          className="daily-card-mfr-badge"
                          style={{
                            background: isAirbus
                              ? 'linear-gradient(135deg, #0284c7, #0369a1)'
                              : isBoeing
                              ? 'linear-gradient(135deg, #4f46e5, #3730a3)'
                              : 'linear-gradient(135deg, #059669, #047857)',
                            color: '#ffffff'
                          }}
                        >
                          {mfr.toUpperCase()}
                        </span>
                        <span className="daily-card-type font-mono">
                          {b.aircraftType || b.acType || 'Commercial'}
                        </span>
                      </div>

                      <div className="daily-card-badges-right">
                        <span className="daily-bay-pill">
                          <Building2 size={13} style={{ marginRight: '3px' }} />
                          <span>Hangar {cleanBay}</span>
                        </span>
                        <span
                          className={`daily-status-badge ${dayStatus.badgeClass}`}
                          style={{ backgroundColor: `${dayStatus.color}15`, color: dayStatus.color, borderColor: `${dayStatus.color}40` }}
                        >
                          <Clock size={12} style={{ marginRight: '3px' }} />
                          <span>{dayStatus.label}</span>
                        </span>
                      </div>
                    </div>

                    {/* CARD BODY */}
                    <div className="daily-card-body">
                      {/* Aircraft Image Thumbnail */}
                      <div className="daily-card-img-wrap">
                        {resolvedImg ? (
                          <img
                            src={resolvedImg}
                            alt={`${b.aircraftReg} - ${mfr}`}
                            className="daily-card-img"
                            loading="lazy"
                            onError={(e) => {
                              e.target.style.display = 'none';
                            }}
                          />
                        ) : (
                          <div
                            className="daily-card-img-fallback"
                            style={{
                              background: isAirbus
                                ? 'linear-gradient(135deg, #e0f2fe, #bae6fd)'
                                : isBoeing
                                ? 'linear-gradient(135deg, #e0e7ff, #c7d2fe)'
                                : 'linear-gradient(135deg, #d1fae5, #a7f3d0)'
                            }}
                          >
                            <Plane
                              size={28}
                              color={isAirbus ? '#0284c7' : isBoeing ? '#4f46e5' : '#059669'}
                            />
                            <span style={{ fontSize: '0.65rem', fontWeight: 800, marginTop: '2px', color: '#475569' }}>
                              {mfr}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Specs Details Grid */}
                      <div className="daily-card-specs-grid">
                        <div className="daily-spec-item">
                          <span className="daily-spec-label">Customer / Operator</span>
                          <span className="daily-spec-val highlight">{b.operator || b.customer || 'Commercial Carrier'}</span>
                        </div>

                        <div className="daily-spec-item">
                          <span className="daily-spec-label">Flight & Route</span>
                          <span className="daily-spec-val font-mono">
                            {b.flightNo || 'FL-100'} • {b.route || 'ORIGIN ➔ HYD MRO'}
                          </span>
                        </div>

                        <div className="daily-spec-item">
                          <span className="daily-spec-label">Maintenance Check</span>
                          <span className="daily-spec-val" style={{ fontWeight: 800, color: '#0f172a' }}>
                            <Wrench size={13} style={{ display: 'inline', marginRight: '4px', color: '#0284c7' }} />
                            {b.maintenanceType || b.check || 'C-CHECK'}
                          </span>
                        </div>

                        <div className="daily-spec-item">
                          <span className="daily-spec-label">Complete Stay Window</span>
                          <span className="daily-spec-val font-mono text-muted" style={{ fontSize: '0.775rem' }}>
                            {formatDateShort(b.startDate)} ({startTimeStr}) ➔ {formatDateShort(b.endDate)} ({endTimeStr})
                          </span>
                        </div>

                        {b.engineerName && (
                          <div className="daily-spec-item" style={{ gridColumn: 'span 2' }}>
                            <span className="daily-spec-label">Lead Engineer / Remarks</span>
                            <span className="daily-spec-val text-muted" style={{ fontSize: '0.775rem' }}>
                              <User size={12} style={{ display: 'inline', marginRight: '4px', color: '#64748b' }} />
                              {b.engineerName} {b.remarks ? `— ${b.remarks}` : ''}
                            </span>
                          </div>
                        )}
                      </div>

                      {/* Action Buttons */}
                      <div className="daily-card-actions">
                        <button
                          className="daily-action-btn primary"
                          onClick={() => onViewBookingDetail && onViewBookingDetail(b)}
                          title="Open full aircraft technical specifications and Planespotters HD gallery"
                        >
                          <Eye size={13} />
                          <span>Full Specs</span>
                        </button>

                        <button
                          className="daily-action-btn secondary"
                          onClick={() => onEditBooking ? onEditBooking(b) : (onViewBookingDetail && onViewBookingDetail(b))}
                          title="Edit TAT, Hangar Slot, or Schedule Dates"
                        >
                          <Edit3 size={13} />
                          <span>Edit TAT</span>
                        </button>
                      </div>
                    </div>

                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* MODAL FOOTER */}
        <div className="daily-modal-footer">
          <div className="daily-footer-summary">
            <span>Showing <strong>{filteredAircrafts.length}</strong> of <strong>{stats.total}</strong> aircrafts scheduled for <strong>{formatDateShort(dateStr)}</strong></span>
            <span style={{ opacity: 0.5, margin: '0 0.5rem' }}>•</span>
            <span style={{ color: '#0284c7', fontWeight: 700 }}>{stats.airbus} Airbus</span>
            <span style={{ opacity: 0.5, margin: '0 0.4rem' }}>|</span>
            <span style={{ color: '#4f46e5', fontWeight: 700 }}>{stats.boeing} Boeing</span>
            {(stats.atr > 0 || stats.other > 0) && (
              <>
                <span style={{ opacity: 0.5, margin: '0 0.4rem' }}>|</span>
                <span style={{ color: '#059669', fontWeight: 700 }}>{stats.atr + stats.other} Other</span>
              </>
            )}
          </div>

          <div style={{ display: 'flex', gap: '0.5rem' }}>
            <button className="btn btn-secondary btn-sm" onClick={onClose}>
              Close
            </button>
          </div>
        </div>

      </div>
    </div>
  );
};

export default DailyAircraftSummaryModal;

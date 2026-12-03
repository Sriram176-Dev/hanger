import React, { useState, useEffect, useMemo } from 'react';
import {
  Building2,
  CheckCircle2,
  Plane,
  User,
  Wrench,
  Plus,
  Filter,
  Eye,
  Calendar,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Trash2,
  Check,
  RefreshCw,
  Clock,
  BarChart3,
  Table,
  ArrowRight,
  ShieldCheck,
  CalendarDays,
  ParkingSquare,
  Edit3,
  Search,
  Sparkles,
  SlidersHorizontal,
  AlertCircle
} from 'lucide-react';
import {
  getHangarStatuses,
  getApronStatuses,
  getHangarStatusesForPeriod,
  getApronStatusesForPeriod,
  getBookings,
  deleteBooking,
  updateBookingStatus,
  formatHangarId,
  HANGAR_LIST,
  APRON_LIST
} from '../services/bookingService';

const HangarStatus = ({
  onNavigateToNewBooking,
  onViewBookingDetail,
  onEditBooking,
  showToast,
  triggerRefresh
}) => {
  const [viewMode, setViewMode] = useState('cards'); // 'cards' | 'aircraft' | 'table' | 'matrix'
  const [statusFilter, setStatusFilter] = useState('ALL'); // ALL, AVAILABLE, OCCUPIED
  const [complexFilter, setComplexFilter] = useState('ALL'); // ALL, Hangar 1, Hangar 2, etc.
  const [aircraftSearchTerm, setAircraftSearchTerm] = useState('');

  const allBookings = getBookings();

  // Find initial default date from active bookings or fallback to 2026-07-29
  const getInitialOperationalDate = () => {
    if (allBookings && allBookings.length > 0) {
      const sorted = [...allBookings].sort(
        (a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime()
      );
      const firstStart = sorted[0]?.startDate?.split('T')[0];
      if (firstStart) return firstStart;
    }
    return '2026-07-29';
  };

  // Date selection modes: 'range' (From ➔ To period) or 'single' (Single operational day)
  const [dateMode, setDateMode] = useState('range');
  const [operationalDate, setOperationalDate] = useState(getInitialOperationalDate);
  const [rangeFromDate, setRangeFromDate] = useState(getInitialOperationalDate);
  const [rangeToDate, setRangeToDate] = useState(() => {
    const d = new Date(`${getInitialOperationalDate()}T12:00:00.000Z`);
    if (!isNaN(d.getTime())) {
      d.setDate(d.getDate() + 30); // Default to 30 days period
      return d.toISOString().split('T')[0];
    }
    return '2026-08-29';
  });

  // Matrix Timeline State (Month, 14-Day, Year)
  const initialDateObj = new Date(`${getInitialOperationalDate()}T12:00:00.000Z`);
  const [matrixGranularity, setMatrixGranularity] = useState('month'); // 'month' | '14days' | 'year'
  const [matrixMonth, setMatrixMonth] = useState(!isNaN(initialDateObj.getTime()) ? initialDateObj.getMonth() : 6);
  const [matrixYear, setMatrixYear] = useState(!isNaN(initialDateObj.getTime()) ? initialDateObj.getFullYear() : 2026);

  const [cancelTarget, setCancelTarget] = useState(null);

  // Sync matrix month and year when date changes
  useEffect(() => {
    const activeDateStr = dateMode === 'range' ? rangeFromDate : operationalDate;
    if (activeDateStr) {
      const d = new Date(`${activeDateStr}T12:00:00.000Z`);
      if (!isNaN(d.getTime())) {
        setMatrixMonth(d.getMonth());
        setMatrixYear(d.getFullYear());
      }
    }
  }, [dateMode, rangeFromDate, operationalDate]);

  // Duration in days for date range
  const periodDurationDays = useMemo(() => {
    if (!rangeFromDate || !rangeToDate) return 0;
    const f = new Date(rangeFromDate).getTime();
    const t = new Date(rangeToDate).getTime();
    if (isNaN(f) || isNaN(t) || t < f) return 0;
    return Math.round((t - f) / (1000 * 60 * 60 * 24)) + 1;
  }, [rangeFromDate, rangeToDate]);

  // Dynamic status evaluation based on Date Mode
  const refDateISO = `${operationalDate}T12:00:00.000Z`;
  const selectedDateObj = new Date(refDateISO);

  const hangars = useMemo(() => {
    if (dateMode === 'range') {
      const sISO = `${rangeFromDate}T00:00:00.000Z`;
      const eISO = `${rangeToDate}T23:59:59.999Z`;
      return getHangarStatusesForPeriod(sISO, eISO);
    }
    return getHangarStatuses(refDateISO);
  }, [dateMode, rangeFromDate, rangeToDate, operationalDate, allBookings]);

  const apronStands = useMemo(() => {
    if (dateMode === 'range') {
      const sISO = `${rangeFromDate}T00:00:00.000Z`;
      const eISO = `${rangeToDate}T23:59:59.999Z`;
      return getApronStatusesForPeriod(sISO, eISO);
    }
    return getApronStatuses(refDateISO);
  }, [dateMode, rangeFromDate, rangeToDate, operationalDate, allBookings]);

  const allFacilitySlots = useMemo(() => [...hangars, ...apronStands], [hangars, apronStands]);

  const monthsList = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  const yearsList = [2025, 2026, 2027];

  // Active bookings overlapping with selected period or single date
  const activeBookingsList = useMemo(() => {
    if (dateMode === 'range') {
      const sTime = new Date(`${rangeFromDate}T00:00:00.000Z`).getTime();
      const eTime = new Date(`${rangeToDate}T23:59:59.999Z`).getTime();
      return allBookings
        .filter(b => {
          if (b.status === 'Cancelled') return false;
          const bStart = new Date(b.startDate).getTime();
          const bEnd = new Date(b.endDate).getTime();
          return bStart < eTime && bEnd > sTime;
        })
        .sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime());
    } else {
      return allBookings
        .filter(b => {
          if (b.status === 'Pending Approval' || b.status === 'Cancelled') return false;
          const start = new Date(b.startDate);
          const end = new Date(b.endDate);
          return selectedDateObj >= start && selectedDateObj < end;
        })
        .sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime());
    }
  }, [dateMode, rangeFromDate, rangeToDate, operationalDate, allBookings, selectedDateObj]);

  const airbusCount = activeBookingsList.filter(b => (b.manufacturer || b.ac || '').toLowerCase().includes('airbus')).length;
  const boeingCount = activeBookingsList.filter(b => (b.manufacturer || b.ac || '').toLowerCase().includes('boeing')).length;

  // Filtered facilities based on dropdown filters
  const filteredHangars = allFacilitySlots.filter(h => {
    if (statusFilter === 'AVAILABLE' && h.isOccupied) return false;
    if (statusFilter === 'OCCUPIED' && !h.isOccupied) return false;
    if (complexFilter === 'Hangar 1' && !h.name.startsWith('1')) return false;
    if (complexFilter === 'Hangar 2' && !h.name.startsWith('2')) return false;
    if (complexFilter === 'Hangar 3' && h.name !== '3') return false;
    if (complexFilter === 'Hangar 4' && h.name !== '4') return false;
    if (complexFilter === 'Apron' && !h.name.startsWith('AP')) return false;
    return true;
  });

  // Aircraft list for the dedicated Aircraft View Mode
  const filteredAircraftInPeriod = useMemo(() => {
    if (!aircraftSearchTerm.trim()) return activeBookingsList;
    const q = aircraftSearchTerm.toLowerCase().trim();
    return activeBookingsList.filter(b => {
      const reg = (b.aircraftReg || '').toLowerCase();
      const op = (b.operator || b.customer || '').toLowerCase();
      const type = (b.aircraftType || b.acType || '').toLowerCase();
      const scope = (b.maintenanceType || b.check || '').toLowerCase();
      const hangar = (formatHangarId(b.hangarId) || '').toLowerCase();
      return reg.includes(q) || op.includes(q) || type.includes(q) || scope.includes(q) || hangar.includes(q);
    });
  }, [activeBookingsList, aircraftSearchTerm]);

  const confirmCancelReservation = async () => {
    if (!cancelTarget) return;
    try {
      await deleteBooking(cancelTarget.id);
      if (showToast) showToast(`Reservation for ${cancelTarget.aircraftReg} cancelled!`, 'success');
      if (triggerRefresh) triggerRefresh();
      setCancelTarget(null);
    } catch (err) {
      if (showToast) showToast('Failed to cancel reservation.', 'error');
    }
  };

  const handleUpdateFlightStatus = async (bookingId, aircraftReg, newStatus) => {
    try {
      await updateBookingStatus(bookingId, newStatus);
      if (showToast) showToast(`Status for ${aircraftReg} updated to "${newStatus}"!`, 'success');
      if (triggerRefresh) triggerRefresh();
    } catch (err) {
      if (showToast) showToast(err.message || 'Failed to update status', 'error');
    }
  };

  const navigateDateDays = (days) => {
    const d = new Date(`${operationalDate}T12:00:00.000Z`);
    d.setDate(d.getDate() + days);
    setOperationalDate(d.toISOString().split('T')[0]);
  };

  const handlePrevMatrixMonth = () => {
    let newM = matrixMonth - 1;
    let newY = matrixYear;
    if (newM < 0) {
      newM = 11;
      newY = matrixYear - 1;
    }
    setMatrixMonth(newM);
    setMatrixYear(newY);
  };

  const handleNextMatrixMonth = () => {
    let newM = matrixMonth + 1;
    let newY = matrixYear;
    if (newM > 11) {
      newM = 0;
      newY = matrixYear + 1;
    }
    setMatrixMonth(newM);
    setMatrixYear(newY);
  };

  const formatDate = (isoStr) => {
    if (!isoStr) return 'N/A';
    const date = new Date(isoStr);
    if (isNaN(date.getTime())) return isoStr;
    return (
      date.toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric'
      }) +
      ' ' +
      date.toLocaleTimeString('en-GB', {
        hour: '2-digit',
        minute: '2-digit'
      })
    );
  };

  const formatNiceDate = (isoStr) => {
    if (!isoStr) return '';
    const d = new Date(isoStr);
    if (isNaN(d.getTime())) return isoStr;
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  // Generate Full Month Dates (1 to 28/30/31)
  const getFullMonthDates = (monthIdx, yearNum) => {
    const totalDays = new Date(yearNum, monthIdx + 1, 0).getDate();
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const dates = [];
    for (let i = 1; i <= totalDays; i++) {
      const iso = `${yearNum}-${String(monthIdx + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
      const dObj = new Date(yearNum, monthIdx, i);
      const dayName = dObj.toLocaleDateString('en-GB', { weekday: 'short' });
      dates.push({
        iso,
        dayNum: i,
        monthShort: months[monthIdx],
        weekday: dayName,
        label: `${i} ${months[monthIdx]}`
      });
    }
    return dates;
  };

  // Generate 14-day date range list
  const get14DaysDates = (refStr) => {
    const baseDate = new Date(`${refStr}T00:00:00`);
    const dates = [];
    for (let i = 0; i < 14; i++) {
      const d = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate() + i);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      dates.push({
        iso,
        dayNum: d.getDate(),
        monthShort: d.toLocaleDateString('en-GB', { month: 'short' }),
        weekday: d.toLocaleDateString('en-GB', { weekday: 'short' }),
        label: `${d.getDate()} ${d.toLocaleDateString('en-GB', { month: 'short' })}`
      });
    }
    return dates;
  };

  const monthDates = getFullMonthDates(matrixMonth, matrixYear);
  const rolling14Dates = get14DaysDates(operationalDate);
  const activeMatrixDates = matrixGranularity === 'month' ? monthDates : rolling14Dates;

  return (
    <div className="hangar-status-container">
      {/* ============================================================== */}
      {/* MASTER DATE & DATE-RANGE (FROM ➔ TO) SELECTOR HEADER BAR       */}
      {/* ============================================================== */}
      <div
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: '1rem',
          backgroundColor: 'var(--bg-card)',
          border: '1.5px solid var(--color-slate-200)',
          borderRadius: 'var(--radius-lg)',
          padding: '1.25rem 1.5rem',
          marginBottom: '1.25rem',
          boxShadow: 'var(--shadow-sm)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <div className="sidebar-logo-icon" style={{ width: 44, height: 44, backgroundColor: 'var(--color-navy)', borderRadius: '10px' }}>
              <Calendar size={22} style={{ color: '#38bdf8' }} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span className="detail-label" style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--color-primary)' }}>
                  HANGAR BAYS MASTER OPERATIONAL SCHEDULE (HANGARS 1–4)
                </span>
                <span
                  style={{
                    fontSize: '0.7rem',
                    fontWeight: 800,
                    padding: '0.15rem 0.55rem',
                    borderRadius: '999px',
                    backgroundColor: dateMode === 'range' ? '#e0f2fe' : '#f1f5f9',
                    color: dateMode === 'range' ? '#0369a1' : '#475569',
                    border: `1px solid ${dateMode === 'range' ? '#bae6fd' : '#cbd5e1'}`
                  }}
                >
                  {dateMode === 'range' ? `Period Filter (${periodDurationDays} Days)` : 'Single Day View'}
                </span>
              </div>
              <div style={{ fontFamily: 'var(--font-display)', fontWeight: 800, fontSize: '1.2rem', color: 'var(--color-navy)', marginTop: '0.15rem' }}>
                {dateMode === 'range' ? (
                  <span>
                    Selected Period: <strong style={{ color: '#0284c7' }}>{formatNiceDate(rangeFromDate)}</strong> <span style={{ color: '#94a3b8', margin: '0 0.35rem' }}>➔</span> <strong style={{ color: '#0284c7' }}>{formatNiceDate(rangeToDate)}</strong>
                  </span>
                ) : (
                  <span>
                    Selected Date: {selectedDateObj.toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' })}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Mode Switcher Buttons */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', backgroundColor: '#f1f5f9', padding: '0.25rem', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
            <button
              type="button"
              className={`btn btn-sm ${dateMode === 'range' ? 'btn-primary' : 'btn-ghost'}`}
              style={{
                fontSize: '0.8rem',
                fontWeight: 800,
                padding: '0.35rem 0.85rem',
                backgroundColor: dateMode === 'range' ? '#0284c7' : 'transparent',
                color: dateMode === 'range' ? '#ffffff' : '#475569'
              }}
              onClick={() => setDateMode('range')}
            >
              <CalendarDays size={14} style={{ marginRight: '0.35rem' }} />
              <span>Date Range (From ➔ To)</span>
            </button>

            <button
              type="button"
              className={`btn btn-sm ${dateMode === 'single' ? 'btn-primary' : 'btn-ghost'}`}
              style={{
                fontSize: '0.8rem',
                fontWeight: 800,
                padding: '0.35rem 0.85rem',
                backgroundColor: dateMode === 'single' ? '#0284c7' : 'transparent',
                color: dateMode === 'single' ? '#ffffff' : '#475569'
              }}
              onClick={() => setDateMode('single')}
            >
              <Calendar size={14} style={{ marginRight: '0.35rem' }} />
              <span>Single Day</span>
            </button>
          </div>
        </div>

        {/* Date Inputs & Controls Row */}
        {dateMode === 'range' ? (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.85rem', paddingTop: '0.75rem', borderTop: '1px solid var(--color-slate-100)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
              {/* FROM DATE INPUT */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#0369a1', letterSpacing: '0.04em' }}>FROM:</span>
                <input
                  type="date"
                  className="form-input font-mono"
                  style={{ width: '155px', fontWeight: 800, padding: '0.4rem 0.65rem', fontSize: '0.85rem', border: '1.5px solid #0284c7', backgroundColor: '#ffffff' }}
                  value={rangeFromDate}
                  onChange={(e) => {
                    const val = e.target.value;
                    setRangeFromDate(val);
                    if (val && rangeToDate && new Date(val) > new Date(rangeToDate)) {
                      setRangeToDate(val);
                    }
                  }}
                />
              </div>

              <div style={{ display: 'flex', alignItems: 'center', color: '#0284c7', fontWeight: 800 }}>
                <ArrowRight size={18} />
              </div>

              {/* TO DATE INPUT */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#0369a1', letterSpacing: '0.04em' }}>TO:</span>
                <input
                  type="date"
                  className="form-input font-mono"
                  style={{ width: '155px', fontWeight: 800, padding: '0.4rem 0.65rem', fontSize: '0.85rem', border: '1.5px solid #0284c7', backgroundColor: '#ffffff' }}
                  value={rangeToDate}
                  min={rangeFromDate}
                  onChange={(e) => setRangeToDate(e.target.value)}
                />
              </div>

              {/* DURATION BADGE */}
              <div style={{ backgroundColor: '#f0f9ff', border: '1px solid #bae6fd', padding: '0.35rem 0.65rem', borderRadius: '6px', fontSize: '0.8rem', fontWeight: 800, color: '#0369a1' }}>
                ⏳ {periodDurationDays} Days Total
              </div>
            </div>

            {/* QUICK PRESETS */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', flexWrap: 'wrap' }}>
              <span style={{ fontSize: '0.725rem', fontWeight: 700, color: '#64748b', marginRight: '0.2rem' }}>Quick Periods:</span>
              {[
                { label: '7 Days', days: 7 },
                { label: '14 Days', days: 14 },
                { label: '30 Days', days: 30 },
                { label: '60 Days', days: 60 },
                { label: '90 Days', days: 90 },
                { label: '6 Months', days: 180 },
                { label: '1 Year', days: 365 }
              ].map(p => (
                <button
                  type="button"
                  key={p.label}
                  className="btn btn-outline btn-sm"
                  style={{ fontSize: '0.725rem', padding: '0.25rem 0.55rem', fontWeight: 700, borderRadius: '5px' }}
                  onClick={() => {
                    const startObj = new Date(`${rangeFromDate || '2025-10-25'}T12:00:00.000Z`);
                    startObj.setDate(startObj.getDate() + p.days);
                    setRangeToDate(startObj.toISOString().split('T')[0]);
                  }}
                >
                  +{p.label}
                </button>
              ))}

              <button
                type="button"
                className="btn btn-secondary btn-sm"
                style={{ fontSize: '0.725rem', padding: '0.25rem 0.65rem', fontWeight: 700 }}
                onClick={() => {
                  setRangeFromDate('2025-10-25');
                  setRangeToDate('2026-12-31');
                }}
              >
                All 2025–2026
              </button>
            </div>
          </div>
        ) : (
          /* Single Date Controls */
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '0.5rem', paddingTop: '0.75rem', borderTop: '1px solid var(--color-slate-100)' }}>
            <button className="btn btn-secondary btn-sm" onClick={() => navigateDateDays(-1)} title="Previous Day">
              <ChevronLeft size={16} />
            </button>

            <input
              type="date"
              className="form-input font-mono"
              style={{ width: '160px', fontWeight: 800, padding: '0.4rem 0.65rem', fontSize: '0.85rem' }}
              value={operationalDate}
              onChange={(e) => setOperationalDate(e.target.value)}
            />

            <button className="btn btn-secondary btn-sm" onClick={() => navigateDateDays(1)} title="Next Day">
              <ChevronRight size={16} />
            </button>

            <button
              className="btn btn-outline btn-sm"
              onClick={() => setOperationalDate('2026-07-29')}
              style={{ marginLeft: '0.25rem', fontWeight: 700 }}
            >
              Today (29 Jul)
            </button>
          </div>
        )}
      </div>

      {/* ============================================================== */}
      {/* SUMMARY METRICS BANNER                                         */}
      {/* ============================================================== */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem', marginBottom: '1.25rem' }}>
        <div style={{ backgroundColor: '#ecfdf5', padding: '0.85rem 1.15rem', borderRadius: 'var(--radius-md)', border: '1px solid #a7f3d0' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#047857' }}>
            {dateMode === 'range' ? 'Bays 100% Free in Period' : 'Available Bays'}
          </div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#065f46' }}>
            {hangars.filter(h => !h.isOccupied).length} / {hangars.length} Free
          </div>
          {dateMode === 'range' && (
            <div style={{ fontSize: '0.7rem', color: '#059669', fontWeight: 600, marginTop: '0.2rem' }}>
              Zero aircraft scheduled in these bays
            </div>
          )}
        </div>

        <div style={{ backgroundColor: '#fef2f2', padding: '0.85rem 1.15rem', borderRadius: 'var(--radius-md)', border: '1px solid #fca5a5' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#b91c1c' }}>
            {dateMode === 'range' ? 'Bays Occupied in Period' : 'Occupied Bays'}
          </div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#991b1b' }}>
            {hangars.filter(h => h.isOccupied).length} / {hangars.length} Occupied
          </div>
          {dateMode === 'range' && (
            <div style={{ fontSize: '0.7rem', color: '#b91c1c', fontWeight: 600, marginTop: '0.2rem' }}>
              Hosting aircraft during requested period
            </div>
          )}
        </div>

        <div style={{ backgroundColor: '#e0f2fe', padding: '0.85rem 1.15rem', borderRadius: 'var(--radius-md)', border: '1px solid #bae6fd' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#0369a1' }}>
            {dateMode === 'range' ? 'Total Aircraft in Period' : 'Hangar 1 (1A–1F)'}
          </div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#075985' }}>
            {dateMode === 'range'
              ? `${activeBookingsList.length} Aircraft`
              : `${hangars.filter(h => h.name.startsWith('1') && !h.isOccupied).length} / ${hangars.filter(h => h.name.startsWith('1')).length} Free`}
          </div>
          {dateMode === 'range' && (
            <div style={{ fontSize: '0.7rem', color: '#0284c7', fontWeight: 600, marginTop: '0.2rem' }}>
              {airbusCount} Airbus &bull; {boeingCount} Boeing
            </div>
          )}
        </div>

        <div style={{ backgroundColor: '#e0e7ff', padding: '0.85rem 1.15rem', borderRadius: 'var(--radius-md)', border: '1px solid #c7d2fe' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#4338ca' }}>Hangar 1 (1A–1F)</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#3730a3' }}>
            {hangars.filter(h => h.name.startsWith('1') && !h.isOccupied).length} / {hangars.filter(h => h.name.startsWith('1')).length} Free
          </div>
          {dateMode === 'range' && (
            <div style={{ fontSize: '0.7rem', color: '#4f46e5', fontWeight: 600, marginTop: '0.2rem' }}>
              {hangars.filter(h => h.name.startsWith('1') && h.isOccupied).length} Bays Active
            </div>
          )}
        </div>

        <div style={{ backgroundColor: '#f0fdfa', padding: '0.85rem 1.15rem', borderRadius: 'var(--radius-md)', border: '1px solid #99f6e4' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#0f766e' }}>Hangar 2 (2A–2F)</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#115e59' }}>
            {hangars.filter(h => h.name.startsWith('2') && !h.isOccupied).length} / {hangars.filter(h => h.name.startsWith('2')).length} Free
          </div>
          {dateMode === 'range' && (
            <div style={{ fontSize: '0.7rem', color: '#0f766e', fontWeight: 600, marginTop: '0.2rem' }}>
              {hangars.filter(h => h.name.startsWith('2') && h.isOccupied).length} Bays Active
            </div>
          )}
        </div>

        <div style={{ backgroundColor: '#faf5ff', padding: '0.85rem 1.15rem', borderRadius: 'var(--radius-md)', border: '1px solid #e9d5ff' }}>
          <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#7e22ce' }}>Hangars 3 & 4</div>
          <div style={{ fontSize: '1.5rem', fontWeight: 800, color: '#6b21a8' }}>
            {hangars.filter(h => (h.name === '3' || h.name === '4') && !h.isOccupied).length} / 2 Free
          </div>
          {dateMode === 'range' && (
            <div style={{ fontSize: '0.7rem', color: '#7e22ce', fontWeight: 600, marginTop: '0.2rem' }}>
              Widebody Bays
            </div>
          )}
        </div>
      </div>

      {/* ============================================================== */}
      {/* HEADER & VIEW MODE SWITCHER                                    */}
      {/* ============================================================== */}
      <div className="section-header" style={{ marginBottom: '1.25rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2 className="section-title">
            <Building2 size={22} className="text-muted" />
            <span>MRO Hangar Bays (Hangars 1–4) Master Control</span>
          </h2>
          <p style={{ fontSize: '0.85rem', color: 'var(--color-slate-600)', margin: '0.2rem 0 0 0' }}>
            {dateMode === 'range'
              ? `Operational Schedule for ${formatNiceDate(rangeFromDate)} ➔ ${formatNiceDate(rangeToDate)} (${periodDurationDays} Days). Dedicated bays, fleet queues, and matrix availability.`
              : 'Dedicated hangar blocks, month-wise Gantt bar graphs, and year-round availability schedules across Hangars 1, 2, 3, and 4.'}
          </p>
        </div>

        {/* View Mode Tabs */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
          <div className="view-mode-tabs">
            <button
              className={`view-tab ${viewMode === 'cards' ? 'active' : ''}`}
              onClick={() => setViewMode('cards')}
            >
              🏬 Hangar Bay Blocks (1A–4F)
            </button>
            <button
              className={`view-tab ${viewMode === 'aircraft' ? 'active' : ''}`}
              onClick={() => setViewMode('aircraft')}
              style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}
            >
              <Plane size={14} />
              <span>Aircraft in Period ({activeBookingsList.length})</span>
            </button>
            <button
              className={`view-tab ${viewMode === 'matrix' ? 'active' : ''}`}
              onClick={() => setViewMode('matrix')}
            >
              📊 Hangar Gantt Matrix
            </button>
            <button
              className={`view-tab ${viewMode === 'table' ? 'active' : ''}`}
              onClick={() => setViewMode('table')}
            >
              📋 Facility Slot Table
            </button>
          </div>

          <div className="filters-group" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Filter size={15} className="text-muted" />
            <select
              className="form-select"
              style={{ fontSize: '0.8rem', padding: '0.3rem 0.5rem' }}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="ALL">All Slots ({allFacilitySlots.length})</option>
              <option value="AVAILABLE">
                {dateMode === 'range' ? `Available in Period (${allFacilitySlots.filter(h => !h.isOccupied).length})` : `Available (${allFacilitySlots.filter(h => !h.isOccupied).length})`}
              </option>
              <option value="OCCUPIED">
                {dateMode === 'range' ? `Occupied in Period (${allFacilitySlots.filter(h => h.isOccupied).length})` : `Occupied (${allFacilitySlots.filter(h => h.isOccupied).length})`}
              </option>
            </select>

            <select
              className="form-select"
              style={{ fontSize: '0.8rem', padding: '0.3rem 0.5rem' }}
              value={complexFilter}
              onChange={(e) => setComplexFilter(e.target.value)}
            >
              <option value="ALL">All Facilities (Hangars & Apron)</option>
              <option value="Hangar 1">Hangar 1 (1A–1F)</option>
              <option value="Hangar 2">Hangar 2 (2A, 2B, 2C, 2E, 2F)</option>
              <option value="Hangar 3">Hangar 3</option>
              <option value="Hangar 4">Hangar 4</option>
              <option value="Apron">Apron Parking (AP-01–AP-10)</option>
            </select>
          </div>
        </div>
      </div>

      {/* ============================================================== */}
      {/* 1. DEDICATED HANGAR BAY BLOCKS VIEW                             */}
      {/* ============================================================== */}
      {viewMode === 'cards' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          {filteredHangars.map((hangar) => {
            const { isOccupied, activeBooking, periodBookings = [], upcomingBookings = [] } = hangar;
            const hTag = formatHangarId(hangar.name);
            const complexTitle = hTag.startsWith('1')
              ? 'Hangar 1 Complex'
              : hTag.startsWith('2')
              ? 'Hangar 2 Complex'
              : hTag === '3' || hTag.startsWith('3')
              ? 'Hangar 3'
              : hTag === '4' || hTag.startsWith('4')
              ? 'Hangar 4'
              : 'Apron Parking Stands';

            const activeListInBay = dateMode === 'range' ? periodBookings : (activeBooking ? [activeBooking] : []);

            return (
              <div
                key={hangar.id}
                className="table-container"
                style={{
                  padding: '1.25rem',
                  borderRadius: 'var(--radius-lg)',
                  border: isOccupied ? '1px solid #bae6fd' : '1px solid #a7f3d0',
                  boxShadow: 'var(--shadow-sm)',
                  backgroundColor: '#ffffff',
                  borderLeft: isOccupied ? '6px solid #0284c7' : '6px solid #059669',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '1rem'
                }}
              >
                {/* Hangar Block Header */}
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', borderBottom: '1px solid var(--color-slate-100)', paddingBottom: '0.85rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                    <div
                      style={{
                        width: '48px',
                        height: '48px',
                        borderRadius: 'var(--radius-md)',
                        backgroundColor: '#081b33',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: '#38bdf8',
                        fontWeight: 800,
                        fontSize: '1.15rem'
                      }}
                    >
                      {hTag}
                    </div>

                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                        <span style={{ fontFamily: 'var(--font-display)', fontSize: '1.25rem', fontWeight: 800, color: 'var(--color-navy)' }}>
                          Hangar Bay {hTag}
                        </span>
                        <span
                          style={{
                            padding: '0.15rem 0.5rem',
                            borderRadius: 'var(--radius-full)',
                            fontSize: '0.725rem',
                            fontWeight: 800,
                            backgroundColor: '#f1f5f9',
                            color: '#475569',
                            border: '1px solid #cbd5e1'
                          }}
                        >
                          {complexTitle}
                        </span>
                      </div>

                      <div style={{ fontSize: '0.775rem', color: 'var(--color-slate-500)', marginTop: '0.15rem' }}>
                        {dateMode === 'range' ? (
                          <span>
                            Scheduled in Requested Period: <strong>{activeListInBay.length} Aircraft</strong> &bull; Future Queue after Period: <strong>{upcomingBookings.length} Aircraft</strong>
                          </span>
                        ) : (
                          <span>
                            Total Scheduled Future Maintenance Queue: <strong>{upcomingBookings.length} Aircraft</strong>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Status Badges & Quick Action */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem', flexWrap: 'wrap' }}>
                    {/* Timestamp Badge */}
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.4rem',
                        backgroundColor: isOccupied ? '#fef2f2' : '#f0fdf4',
                        padding: '0.35rem 0.75rem',
                        borderRadius: 'var(--radius-md)',
                        border: `1px solid ${isOccupied ? '#fca5a5' : '#86efac'}`
                      }}
                    >
                      {isOccupied ? (
                        <Clock size={15} style={{ color: '#dc2626' }} />
                      ) : (
                        <CheckCircle2 size={15} style={{ color: '#16a34a' }} />
                      )}
                      <span style={{ fontSize: '0.8rem', fontWeight: 800, color: isOccupied ? '#991b1b' : '#166534' }}>
                        {dateMode === 'range' ? (
                          isOccupied ? (
                            activeListInBay.length === 1 ? (
                              `Occupied: ${activeListInBay[0].aircraftReg} (${formatDate(activeListInBay[0].startDate).split(' ')[0]} ➔ ${formatDate(activeListInBay[0].endDate).split(' ')[0]})`
                            ) : (
                              `Scheduled: ${activeListInBay.length} Aircraft in Selected Period`
                            )
                          ) : (
                            `🟢 100% Free Throughout Period (${formatNiceDate(rangeFromDate)} ➔ ${formatNiceDate(rangeToDate)})`
                          )
                        ) : (
                          isOccupied ? `Free From: ${formatDate(activeBooking?.endDate)}` : '🟢 Available Now for Docking'
                        )}
                      </span>
                    </div>

                    <span
                      className={`status-badge ${isOccupied ? 'occupied' : 'available'}`}
                      style={{ fontSize: '0.8rem', padding: '0.3rem 0.75rem' }}
                    >
                      {isOccupied ? (dateMode === 'range' ? `OCCUPIED (${activeListInBay.length} AC)` : 'OCCUPIED') : 'AVAILABLE'}
                    </span>

                    <button
                      className="btn btn-primary btn-sm"
                      onClick={() => onNavigateToNewBooking(hTag)}
                      style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.35rem' }}
                      title={`Book Bay ${hTag}`}
                    >
                      <Plus size={14} />
                      <span>{dateMode === 'range' && !isOccupied ? `Book Bay ${hTag} for this Period` : `Book Bay ${hTag}`}</span>
                    </button>
                  </div>
                </div>

                {/* OCCUPANCY DETAILS BLOCK */}
                {isOccupied && activeListInBay.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                    {/* Primary / Active Aircraft Section */}
                    {activeListInBay.map((flight, fIdx) => (
                      <div
                        key={flight.id || fIdx}
                        style={{
                          display: 'grid',
                          gridTemplateColumns: '1fr 2fr',
                          gap: '1.25rem',
                          alignItems: 'start',
                          padding: activeListInBay.length > 1 ? '1rem' : '0',
                          backgroundColor: activeListInBay.length > 1 ? '#f8fafc' : 'transparent',
                          borderRadius: activeListInBay.length > 1 ? 'var(--radius-md)' : '0',
                          border: activeListInBay.length > 1 ? '1px solid var(--color-slate-200)' : 'none'
                        }}
                      >
                        {/* Left: Aircraft Dock Card */}
                        <div
                          style={{
                            border: '1px solid var(--color-slate-200)',
                            borderRadius: 'var(--radius-md)',
                            padding: '0.85rem',
                            backgroundColor: '#ffffff',
                            display: 'flex',
                            flexDirection: 'column',
                            gap: '0.75rem'
                          }}
                        >
                          <div style={{ position: 'relative', height: '110px', borderRadius: 'var(--radius-sm)', overflow: 'hidden', backgroundColor: '#0f172a' }}>
                            {flight.imageUrl && !flight.imageUrl.startsWith('./assets/') ? (
                              <img
                                src={flight.imageUrl}
                                alt={`${flight.aircraftReg} ${flight.aircraftType}`}
                                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                loading="lazy"
                              />
                            ) : (
                              <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)' }}>
                                <Plane size={28} style={{ color: '#38bdf8', opacity: 0.7 }} />
                              </div>
                            )}
                            <div style={{ position: 'absolute', bottom: 6, left: 6 }}>
                              <span className="reg-tag" style={{ fontSize: '0.85rem', padding: '0.15rem 0.45rem', backgroundColor: 'rgba(255,255,255,0.95)', fontWeight: 800 }}>
                                {flight.aircraftReg}
                              </span>
                            </div>
                          </div>

                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.8rem' }}>
                            <span style={{ fontWeight: 800, color: 'var(--color-navy)' }}>{flight.operator || flight.customer}</span>
                            <span style={{ fontSize: '0.725rem', color: 'var(--color-slate-600)', fontWeight: 700 }}>{flight.flightNo || `FL-${flight.aircraftReg}`}</span>
                          </div>

                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem', backgroundColor: '#f8fafc', padding: '0.4rem 0.6rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-slate-200)' }}>
                            <span style={{ fontSize: '0.725rem', fontWeight: 700, color: 'var(--color-slate-600)' }}>Status:</span>
                            <select
                              className="form-select"
                              style={{
                                fontSize: '0.725rem',
                                fontWeight: 800,
                                padding: '0.15rem 0.4rem',
                                backgroundColor: (flight.status || '').includes('Progress') ? '#fef2f2' : flight.status === 'Completed' ? '#f0fdf4' : flight.status === 'Tentative' ? '#faf5ff' : '#f0f9ff',
                                color: (flight.status || '').includes('Progress') ? '#dc2626' : flight.status === 'Completed' ? '#16a34a' : flight.status === 'Tentative' ? '#9333ea' : '#0284c7'
                              }}
                              value={flight.status || 'Scheduled'}
                              onChange={(e) => handleUpdateFlightStatus(flight.id, flight.aircraftReg, e.target.value)}
                            >
                              <option value="Scheduled">📅 Scheduled</option>
                              <option value="Maintenance In Progress">⚙️ In Progress</option>
                              <option value="Completed">✅ Completed</option>
                              <option value="Tentative">⏳ Tentative</option>
                            </select>
                          </div>

                          <div style={{ display: 'flex', gap: '0.4rem', width: '100%' }}>
                            <button
                              className="btn btn-primary btn-sm"
                              style={{ flex: 1, fontSize: '0.75rem', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem', backgroundColor: '#0284c7' }}
                              onClick={() => (onEditBooking ? onEditBooking(flight) : onViewBookingDetail(flight))}
                              title="Edit Booking & Modify TAT"
                            >
                              <Edit3 size={13} />
                              <span>Edit TAT</span>
                            </button>
                            <button
                              className="btn btn-secondary btn-sm"
                              style={{ fontSize: '0.75rem' }}
                              onClick={() => onViewBookingDetail(flight)}
                              title="View Full Specification"
                            >
                              <Eye size={13} />
                              <span>Specs</span>
                            </button>
                          </div>
                        </div>

                        {/* Right: Stay Specs & Details */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                            <div style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--color-navy)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                              {dateMode === 'range' && activeListInBay.length > 1
                                ? `Scheduled Flight #${fIdx + 1} in Selected Period`
                                : 'Current Docking Work Order'}
                            </div>

                            <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#0369a1', backgroundColor: '#e0f2fe', padding: '0.2rem 0.55rem', borderRadius: '4px' }}>
                              TAT: {flight.tatDays || flight.tat ? `${flight.tatDays || flight.tat} Days` : '6 Days'}
                            </div>
                          </div>

                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem', backgroundColor: '#ffffff', padding: '0.85rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-slate-200)' }}>
                            <div>
                              <span className="detail-label" style={{ fontSize: '0.7rem' }}>Maintenance Scope</span>
                              <div style={{ fontWeight: 700, color: 'var(--color-navy)', fontSize: '0.875rem' }}>{flight.maintenanceType || flight.check}</div>
                            </div>

                            <div>
                              <span className="detail-label" style={{ fontSize: '0.7rem' }}>Aircraft Fleet</span>
                              <div style={{ fontWeight: 700, color: 'var(--color-navy)', fontSize: '0.875rem' }}>
                                {flight.manufacturer} {flight.aircraftType}
                              </div>
                            </div>

                            <div>
                              <span className="detail-label" style={{ fontSize: '0.7rem' }}>Lead Engineer</span>
                              <div style={{ fontWeight: 700, color: 'var(--color-navy)', fontSize: '0.875rem' }}>{flight.engineerName || 'Eng. Technical Lead'}</div>
                            </div>

                            <div>
                              <span className="detail-label" style={{ fontSize: '0.7rem' }}>Work Order ID</span>
                              <div className="font-mono" style={{ fontWeight: 700, color: '#0284c7', fontSize: '0.875rem' }}>#{flight.id}</div>
                            </div>

                            <div style={{ gridColumn: 'span 2' }}>
                              <span className="detail-label" style={{ fontSize: '0.7rem' }}>Docking Stay Duration</span>
                              <div className="font-mono" style={{ fontSize: '0.825rem', fontWeight: 700, color: 'var(--color-primary-dark)', backgroundColor: '#f8fafc', padding: '0.45rem 0.75rem', borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-slate-200)' }}>
                                {formatDate(flight.startDate)} <span style={{ color: '#0284c7', margin: '0 0.35rem' }}>➔</span> {formatDate(flight.endDate)}
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}

                    {/* Remaining Queue After Period */}
                    <div>
                      <div style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--color-navy)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.4rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <CalendarDays size={14} className="text-primary" />
                        <span>Future Maintenance Queue for Bay {hTag} after this schedule ({upcomingBookings.length})</span>
                      </div>

                      {upcomingBookings.length === 0 ? (
                        <div style={{ fontSize: '0.775rem', color: 'var(--color-slate-500)', backgroundColor: '#f8fafc', padding: '0.65rem', borderRadius: 'var(--radius-sm)', border: '1px dashed var(--color-slate-300)' }}>
                          No further maintenance bookings queued for Bay {hTag}. Slot is free afterwards.
                        </div>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', maxHeight: '130px', overflowY: 'auto' }}>
                          {upcomingBookings.slice(0, 5).map(ub => (
                            <div key={ub.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.45rem 0.75rem', backgroundColor: '#ffffff', borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-slate-200)', fontSize: '0.775rem' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                                <span className="font-mono" style={{ fontWeight: 800, color: 'var(--color-navy)' }}>{ub.aircraftReg}</span>
                                <span style={{ color: 'var(--color-slate-600)', fontWeight: 600 }}>{ub.operator} ({ub.aircraftType})</span>
                                <span style={{ fontSize: '0.7rem', color: 'var(--color-slate-500)' }}>&bull; {ub.maintenanceType}</span>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                                <span className="font-mono" style={{ fontSize: '0.725rem', color: 'var(--color-primary)' }}>
                                  {formatDate(ub.startDate).split(' ')[0]} ➔ {formatDate(ub.endDate).split(' ')[0]}
                                </span>
                                <button className="btn btn-secondary btn-sm" style={{ padding: '0.15rem 0.4rem', fontSize: '0.675rem' }} onClick={() => (onEditBooking ? onEditBooking(ub) : onViewBookingDetail(ub))} title="Edit TAT">
                                  <Edit3 size={11} />
                                </button>
                                <button className="btn btn-secondary btn-sm" style={{ padding: '0.15rem 0.4rem', fontSize: '0.675rem' }} onClick={() => onViewBookingDetail(ub)}>
                                  Specs
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  /* HANGAR BAY AVAILABLE BLOCK */
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '1.25rem', alignItems: 'center' }}>
                    <div className="hangar-open-bay" style={{ padding: '1.25rem' }}>
                      <CheckCircle2 size={36} style={{ color: '#059669', marginBottom: '0.35rem' }} />
                      <div style={{ fontWeight: 800, color: '#059669', fontSize: '1.05rem' }}>
                        Hangar Bay {hTag} 100% Free & Available
                      </div>
                      <p style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '0.25rem' }}>
                        {dateMode === 'range'
                          ? `No aircraft scheduled between ${formatNiceDate(rangeFromDate)} and ${formatNiceDate(rangeToDate)} (${periodDurationDays} Days).`
                          : `Ready for immediate aircraft docking on ${selectedDateObj.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })}.`}
                      </p>
                    </div>

                    {/* FUTURE QUEUE FOR AVAILABLE HANGAR BAY */}
                    <div>
                      <div style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--color-navy)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: '0.4rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <CalendarDays size={14} className="text-primary" />
                        <span>Upcoming Scheduled Maintenance Queue for Bay {hTag} ({upcomingBookings.length})</span>
                      </div>

                      {upcomingBookings.length === 0 ? (
                        <div style={{ fontSize: '0.8rem', color: 'var(--color-slate-500)', backgroundColor: '#f8fafc', padding: '0.85rem', borderRadius: 'var(--radius-sm)', border: '1px dashed var(--color-slate-300)' }}>
                          No upcoming bookings queued for Hangar Bay {hTag}. Ready for new reservation.
                        </div>
                      ) : (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', maxHeight: '140px', overflowY: 'auto' }}>
                          {upcomingBookings.slice(0, 5).map(ub => (
                            <div key={ub.id} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0.45rem 0.75rem', backgroundColor: '#ffffff', borderRadius: 'var(--radius-sm)', border: '1px solid var(--color-slate-200)', fontSize: '0.775rem' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                                <span className="font-mono" style={{ fontWeight: 800, color: 'var(--color-navy)' }}>{ub.aircraftReg}</span>
                                <span style={{ color: 'var(--color-slate-600)', fontWeight: 600 }}>{ub.operator} ({ub.aircraftType})</span>
                                <span style={{ fontSize: '0.7rem', color: 'var(--color-slate-500)' }}>&bull; {ub.maintenanceType}</span>
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                                <span className="font-mono" style={{ fontSize: '0.725rem', color: 'var(--color-primary)' }}>
                                  {formatDate(ub.startDate).split(' ')[0]} ➔ {formatDate(ub.endDate).split(' ')[0]}
                                </span>
                                <button className="btn btn-secondary btn-sm" style={{ padding: '0.15rem 0.4rem', fontSize: '0.675rem' }} onClick={() => (onEditBooking ? onEditBooking(ub) : onViewBookingDetail(ub))} title="Edit TAT">
                                  <Edit3 size={11} />
                                </button>
                                <button className="btn btn-secondary btn-sm" style={{ padding: '0.15rem 0.4rem', fontSize: '0.675rem' }} onClick={() => onViewBookingDetail(ub)}>
                                  Specs
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* ============================================================== */}
      {/* 2. DEDICATED AIRCRAFT IN SELECTED PERIOD VIEW                  */}
      {/* ============================================================== */}
      {viewMode === 'aircraft' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {/* Search & Filter Header Bar */}
          <div
            style={{
              backgroundColor: '#ffffff',
              border: '1px solid var(--color-slate-200)',
              borderRadius: 'var(--radius-md)',
              padding: '1rem 1.25rem',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '1rem',
              boxShadow: 'var(--shadow-sm)'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flex: 1, minWidth: '260px' }}>
              <div style={{ position: 'relative', width: '100%' }}>
                <Search size={16} style={{ position: 'absolute', left: 12, top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
                <input
                  type="text"
                  placeholder="Search aircraft by Registration (VT-...), Airline, Aircraft Model, Bay..."
                  className="form-input"
                  style={{ paddingLeft: '2.2rem', width: '100%', fontSize: '0.85rem' }}
                  value={aircraftSearchTerm}
                  onChange={(e) => setAircraftSearchTerm(e.target.value)}
                />
              </div>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
              <span style={{ fontSize: '0.8rem', fontWeight: 800, color: 'var(--color-navy)' }}>
                Showing {filteredAircraftInPeriod.length} of {activeBookingsList.length} Aircraft
              </span>
              <span style={{ fontSize: '0.75rem', color: '#64748b', backgroundColor: '#f1f5f9', padding: '0.2rem 0.5rem', borderRadius: '4px' }}>
                Period: {formatNiceDate(rangeFromDate)} ➔ {formatNiceDate(rangeToDate)}
              </span>
            </div>
          </div>

          {/* Aircraft Cards Grid */}
          {filteredAircraftInPeriod.length === 0 ? (
            <div style={{ backgroundColor: '#ffffff', borderRadius: 'var(--radius-md)', border: '1px dashed var(--color-slate-300)', padding: '3rem', textAlign: 'center' }}>
              <Plane size={42} style={{ color: '#94a3b8', margin: '0 auto 0.75rem auto' }} />
              <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: 'var(--color-navy)' }}>No Aircraft Found in This Period</h3>
              <p style={{ fontSize: '0.85rem', color: '#64748b', maxWidth: '450px', margin: '0.35rem auto 1rem auto' }}>
                No scheduled maintenance stays overlap with the dates <strong>{formatNiceDate(rangeFromDate)}</strong> to <strong>{formatNiceDate(rangeToDate)}</strong> matching your search criteria.
              </p>
              <button
                className="btn btn-outline btn-sm"
                onClick={() => {
                  setRangeFromDate('2025-10-25');
                  setRangeToDate('2026-12-31');
                  setAircraftSearchTerm('');
                }}
              >
                Expand Date Range to All 2025–2026
              </button>
            </div>
          ) : (
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '1rem' }}>
              {filteredAircraftInPeriod.map(ac => {
                const hCode = formatHangarId(ac.hangarId);

                return (
                  <div
                    key={ac.id}
                    style={{
                      backgroundColor: '#ffffff',
                      border: '1px solid var(--color-slate-200)',
                      borderRadius: 'var(--radius-md)',
                      overflow: 'hidden',
                      boxShadow: 'var(--shadow-sm)',
                      display: 'flex',
                      flexDirection: 'column',
                      transition: 'transform 0.2s, box-shadow 0.2s'
                    }}
                  >
                    {/* Aircraft Hero Image Header */}
                    <div style={{ position: 'relative', height: '140px', backgroundColor: '#0f172a' }}>
                      {ac.imageUrl && !ac.imageUrl.startsWith('./assets/') ? (
                        <img
                          src={ac.imageUrl}
                          alt={`${ac.aircraftReg} ${ac.aircraftType}`}
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          loading="lazy"
                        />
                      ) : (
                        <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)', color: '#94a3b8' }}>
                          <Plane size={32} style={{ color: '#38bdf8', opacity: 0.8 }} />
                          <span style={{ fontSize: '0.75rem', marginTop: '0.35rem' }}>{ac.manufacturer} {ac.aircraftType}</span>
                        </div>
                      )}

                      <div style={{ position: 'absolute', top: 10, left: 10, display: 'flex', gap: '0.35rem', zIndex: 2 }}>
                        <span className="reg-tag" style={{ fontSize: '0.85rem', backgroundColor: 'rgba(255,255,255,0.95)', fontWeight: 800 }}>
                          {ac.aircraftReg}
                        </span>
                      </div>

                      <div style={{ position: 'absolute', top: 10, right: 10, zIndex: 2 }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 800, backgroundColor: '#0284c7', color: '#ffffff', padding: '0.2rem 0.55rem', borderRadius: '6px' }}>
                          Bay {hCode}
                        </span>
                      </div>

                      <div style={{ position: 'absolute', bottom: 8, left: 10, zIndex: 2 }}>
                        <span className={`type-chip ${(ac.manufacturer || '').toLowerCase()}`} style={{ fontSize: '0.75rem', padding: '0.2rem 0.5rem' }}>
                          {ac.manufacturer} {ac.aircraftType}
                        </span>
                      </div>
                    </div>

                    {/* Card Content */}
                    <div style={{ padding: '1rem', display: 'flex', flexDirection: 'column', gap: '0.75rem', flex: 1, justifyContent: 'space-between' }}>
                      <div>
                        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.4rem' }}>
                          <div>
                            <div style={{ fontWeight: 800, color: 'var(--color-navy)', fontSize: '0.95rem' }}>
                              {ac.operator || ac.customer}
                            </div>
                            <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                              Scope: <strong style={{ color: 'var(--color-navy)' }}>{ac.maintenanceType || ac.check}</strong>
                            </div>
                          </div>

                          <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#0369a1', backgroundColor: '#e0f2fe', padding: '0.2rem 0.5rem', borderRadius: '4px' }}>
                            TAT: {ac.tatDays || ac.tat ? `${ac.tatDays || ac.tat}d` : '6d'}
                          </div>
                        </div>

                        {/* Stay Interval */}
                        <div style={{ backgroundColor: '#f8fafc', padding: '0.5rem 0.65rem', borderRadius: '6px', border: '1px solid #e2e8f0', fontSize: '0.75rem' }}>
                          <div className="detail-label" style={{ fontSize: '0.675rem', marginBottom: '0.2rem' }}>Stay Timeline</div>
                          <div className="font-mono" style={{ fontWeight: 700, color: 'var(--color-navy)' }}>
                            {formatDate(ac.startDate).split(' ')[0]} ➔ {formatDate(ac.endDate).split(' ')[0]}
                          </div>
                        </div>
                      </div>

                      {/* Action buttons */}
                      <div style={{ display: 'flex', gap: '0.5rem', paddingTop: '0.5rem', borderTop: '1px solid var(--color-slate-100)' }}>
                        <button
                          className="btn btn-primary btn-sm"
                          style={{ flex: 1, fontSize: '0.75rem', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.35rem', backgroundColor: '#0284c7' }}
                          onClick={() => (onEditBooking ? onEditBooking(ac) : onViewBookingDetail(ac))}
                        >
                          <Edit3 size={13} />
                          <span>Edit TAT</span>
                        </button>
                        <button
                          className="btn btn-secondary btn-sm"
                          style={{ fontSize: '0.75rem', fontWeight: 700 }}
                          onClick={() => onViewBookingDetail(ac)}
                        >
                          <Eye size={13} style={{ marginRight: '0.25rem' }} />
                          <span>Specs</span>
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* 3. CONTINUOUS SINGLE LINE BAR GRAPH MATRIX                     */}
      {/* ============================================================== */}
      {viewMode === 'matrix' && (
        <div className="table-container" style={{ padding: '1.25rem', overflowX: 'auto' }}>
          {/* Matrix Controls & Month Selector Bar */}
          <div className="section-header" style={{ marginBottom: '1rem', flexWrap: 'wrap', gap: '1rem' }}>
            <h3 className="section-title">
              <BarChart3 size={20} className="text-primary" />
              <span>
                {matrixGranularity === 'month'
                  ? `Full Month (${monthsList[matrixMonth]} ${matrixYear}) Single Line Gantt Bar Graph (Hangars 1–4)`
                  : matrixGranularity === '14days'
                    ? `14-Day Rolling Window Single Line Gantt Bar Graph (Hangars 1–4)`
                    : `Full Year (${matrixYear}) Month-Wise Occupancy Matrix`}
              </span>
            </h3>

            <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
              {/* Granularity Switcher */}
              <div className="view-mode-tabs">
                <button
                  className={`view-tab ${matrixGranularity === 'month' ? 'active' : ''}`}
                  onClick={() => setMatrixGranularity('month')}
                  title="Full Month Timeline (Dates 1 to 31)"
                >
                  📅 Full Month (1–31)
                </button>
                <button
                  className={`view-tab ${matrixGranularity === '14days' ? 'active' : ''}`}
                  onClick={() => setMatrixGranularity('14days')}
                  title="14-Day Rolling Window Timeline"
                >
                  🗓️ 14-Day Window
                </button>
                <button
                  className={`view-tab ${matrixGranularity === 'year' ? 'active' : ''}`}
                  onClick={() => setMatrixGranularity('year')}
                  title="Full Year 12-Month Overview"
                >
                  📆 Full Year (12 Months)
                </button>
              </div>

              {/* Month & Year Selectors */}
              {matrixGranularity === 'month' && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                  <button className="btn btn-secondary btn-sm" onClick={handlePrevMatrixMonth} title="Previous Month">
                    <ChevronLeft size={16} />
                  </button>
                  <select className="form-select" style={{ width: '130px', fontWeight: 800 }} value={matrixMonth} onChange={(e) => setMatrixMonth(Number(e.target.value))}>
                    {monthsList.map((m, idx) => <option key={m} value={idx}>{m}</option>)}
                  </select>
                  <select className="form-select" style={{ width: '90px', fontWeight: 800 }} value={matrixYear} onChange={(e) => setMatrixYear(Number(e.target.value))}>
                    {yearsList.map(y => <option key={y} value={y}>{y}</option>)}
                  </select>
                  <button className="btn btn-secondary btn-sm" onClick={handleNextMatrixMonth} title="Next Month">
                    <ChevronRight size={16} />
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* A. MONTH & 14-DAY SINGLE LINE GANTT TRACK MATRIX */}
          {(matrixGranularity === 'month' || matrixGranularity === '14days') && (
            <div className="gantt-container" style={{ borderRadius: 'var(--radius-md)' }}>
              <div className="gantt-header">
                <div className="gantt-label-col" style={{ color: '#ffffff', backgroundColor: '#081b33', fontWeight: 800, fontSize: '0.85rem', width: '130px', minWidth: '130px' }}>
                  Hangar Bay
                </div>
                <div className="gantt-timeline-header" style={{ minWidth: matrixGranularity === 'month' ? '1350px' : '1050px' }}>
                  {activeMatrixDates.map(d => (
                    <div key={d.iso} className="gantt-timeline-day" style={{ minWidth: matrixGranularity === 'month' ? '40px' : '70px', padding: '0.35rem 0.15rem' }}>
                      <span className="day-name" style={{ fontSize: '0.675rem' }}>{d.weekday}</span>
                      <span className="day-number" style={{ fontSize: '0.8rem', fontWeight: 800 }}>{d.dayNum}</span>
                      <span style={{ fontSize: '0.625rem', opacity: 0.8 }}>{d.monthShort}</span>
                    </div>
                  ))}
                </div>
              </div>

              {HANGAR_LIST.map(hCode => {
                const hName = formatHangarId(hCode);
                const bayBookings = allBookings.filter(b => {
                  if (formatHangarId(b.hangarId) !== hName) return false;
                  if (b.status === 'Cancelled') return false;
                  const bStart = new Date(b.startDate).getTime();
                  const bEnd = new Date(b.endDate).getTime();
                  const windowStart = new Date(`${activeMatrixDates[0].iso}T00:00:00`).getTime();
                  const windowEnd = new Date(`${activeMatrixDates[activeMatrixDates.length - 1].iso}T23:59:59`).getTime();
                  return bStart <= windowEnd && bEnd >= windowStart;
                });

                return (
                  <div key={hCode} className="gantt-row" style={{ minHeight: '62px' }}>
                    <div className="gantt-label-col" style={{ fontWeight: 800, color: 'var(--color-navy)', width: '130px', minWidth: '130px', backgroundColor: '#f8fafc' }}>
                      <span style={{ fontSize: '0.9rem' }}>Bay {hName}</span>
                    </div>

                    <div className="gantt-timeline-track" style={{ minWidth: matrixGranularity === 'month' ? '1350px' : '1050px', position: 'relative', height: '62px' }}>
                      {/* Grid Day Cell Background Lines */}
                      {activeMatrixDates.map(d => (
                        <div key={d.iso} style={{ flex: 1, minWidth: matrixGranularity === 'month' ? '40px' : '70px', borderRight: '1px solid var(--color-slate-100)', height: '100%' }} />
                      ))}

                      {/* Aircraft Stay Bars on this Bay Track */}
                      {bayBookings.map((b, bIdx) => {
                        const bStart = new Date(b.startDate);
                        const bEnd = new Date(b.endDate);
                        const windowStartDate = new Date(`${activeMatrixDates[0].iso}T00:00:00`);
                        const windowEndDate = new Date(`${activeMatrixDates[activeMatrixDates.length - 1].iso}T23:59:59`);

                        const effectiveStart = bStart < windowStartDate ? windowStartDate : bStart;
                        const effectiveEnd = bEnd > windowEndDate ? windowEndDate : bEnd;

                        const totalWindowMs = windowEndDate.getTime() - windowStartDate.getTime();
                        const startOffsetMs = effectiveStart.getTime() - windowStartDate.getTime();
                        const durationMs = effectiveEnd.getTime() - effectiveStart.getTime();

                        const leftPct = Math.max(0, (startOffsetMs / totalWindowMs) * 100);
                        const widthPct = Math.min(100 - leftPct, Math.max(3, (durationMs / totalWindowMs) * 100));

                        const isAirbus = (b.manufacturer || b.ac || '').toLowerCase().includes('airbus');
                        const barColor = isAirbus ? '#0284c7' : '#1e40af';

                        return (
                          <div
                            key={b.id || bIdx}
                            className="gantt-bar"
                            style={{
                              position: 'absolute',
                              left: `${leftPct}%`,
                              width: `${widthPct}%`,
                              top: '8px',
                              height: '46px',
                              backgroundColor: barColor,
                              borderRadius: '6px',
                              padding: '0.35rem 0.55rem',
                              color: '#ffffff',
                              boxShadow: '0 2px 6px rgba(0,0,0,0.15)',
                              cursor: 'pointer',
                              overflow: 'hidden',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              zIndex: 3
                            }}
                            onClick={() => (onEditBooking ? onEditBooking(b) : onViewBookingDetail(b))}
                            title={`${b.aircraftReg} (${b.operator}) | ${b.maintenanceType} | Stay: ${formatDate(b.startDate)} to ${formatDate(b.endDate)} | TAT: ${b.tatDays || b.tat}d`}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', minWidth: 0 }}>
                              <Plane size={13} style={{ flexShrink: 0 }} />
                              <div style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                <div style={{ fontWeight: 800, fontSize: '0.75rem', lineHeight: 1.2 }}>{b.aircraftReg}</div>
                                <div style={{ fontSize: '0.65rem', opacity: 0.9 }}>{b.operator} &bull; {b.maintenanceType}</div>
                              </div>
                            </div>
                            <span style={{ fontSize: '0.675rem', fontWeight: 800, backgroundColor: 'rgba(255,255,255,0.2)', padding: '0.1rem 0.35rem', borderRadius: '4px', flexShrink: 0 }}>
                              {b.tatDays || b.tat}d
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* B. FULL YEAR 12-MONTH OVERVIEW MATRIX */}
          {matrixGranularity === 'year' && (
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: '1000px' }}>
              <thead>
                <tr style={{ backgroundColor: '#081b33', color: '#ffffff' }}>
                  <th style={{ padding: '0.75rem 1rem', textAlign: 'left', width: '130px' }}>Hangar Bay</th>
                  {monthsList.map((m, idx) => (
                    <th key={m} style={{ padding: '0.5rem 0.2rem', textAlign: 'center', fontSize: '0.75rem' }}>
                      <div style={{ fontWeight: 800 }}>{m.substring(0, 3)}</div>
                      <div style={{ opacity: 0.8, fontSize: '0.65rem' }}>{matrixYear}</div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {HANGAR_LIST.map(hCode => {
                  const hName = formatHangarId(hCode);

                  return (
                    <tr key={hCode} style={{ borderBottom: '1px solid var(--color-slate-200)' }}>
                      <td style={{ padding: '0.65rem 0.85rem', fontWeight: 800, color: 'var(--color-navy)', backgroundColor: '#f8fafc' }}>
                        Bay {hName}
                      </td>

                      {monthsList.map((mName, mIdx) => {
                        const mBookings = allBookings.filter(b => {
                          if (formatHangarId(b.hangarId) !== hName) return false;
                          if (b.status === 'Cancelled') return false;
                          const bStart = new Date(b.startDate);
                          const bEnd = new Date(b.endDate);
                          return (
                            (bStart.getFullYear() === matrixYear && bStart.getMonth() === mIdx) ||
                            (bEnd.getFullYear() === matrixYear && bEnd.getMonth() === mIdx)
                          );
                        });

                        const isOccupiedInMonth = mBookings.length > 0;

                        return (
                          <td
                            key={mName}
                            style={{ padding: '0.4rem 0.25rem', textAlign: 'center', cursor: 'pointer' }}
                            onClick={() => {
                              setMatrixMonth(mIdx);
                              setMatrixGranularity('month');
                            }}
                          >
                            {isOccupiedInMonth ? (
                              <div
                                style={{
                                  padding: '0.35rem 0.2rem',
                                  borderRadius: 'var(--radius-sm)',
                                  backgroundColor: '#e0f2fe',
                                  color: '#0369a1',
                                  border: '1px solid #7dd3fc',
                                  fontSize: '0.675rem',
                                  fontWeight: 800
                                }}
                                title={`Hangar Bay ${hName} has ${mBookings.length} booking(s) in ${mName} ${matrixYear}. Click to open full month Gantt.`}
                              >
                                {mBookings.length} {mBookings.length === 1 ? 'Stay' : 'Stays'}
                              </div>
                            ) : (
                              <div
                                style={{
                                  padding: '0.35rem 0.2rem',
                                  borderRadius: 'var(--radius-sm)',
                                  backgroundColor: '#ecfdf5',
                                  color: '#059669',
                                  border: '1px dashed #a7f3d0',
                                  fontSize: '0.675rem',
                                  fontWeight: 700
                                }}
                                title={`Hangar Bay ${hName} is Available in ${mName} ${matrixYear}. Click to view month.`}
                              >
                                FREE
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* ============================================================== */}
      {/* 4. COMPLETE HANGAR DATA TABLE VIEW                             */}
      {/* ============================================================== */}
      {viewMode === 'table' && (
        <div className="table-container" style={{ overflowX: 'auto', padding: '1rem' }}>
          <table className="data-table" style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ backgroundColor: '#081b33', color: '#ffffff' }}>
                <th style={{ padding: '0.75rem 1rem', textAlign: 'left' }}>Hangar Bay</th>
                <th style={{ padding: '0.75rem 1rem', textAlign: 'left' }}>Complex</th>
                <th style={{ padding: '0.75rem 1rem', textAlign: 'left' }}>Availability Status</th>
                <th style={{ padding: '0.75rem 1rem', textAlign: 'left' }}>Free / Available Timestamp</th>
                <th style={{ padding: '0.75rem 1rem', textAlign: 'left' }}>
                  {dateMode === 'range' ? 'Aircraft in Selected Period' : 'Docked Aircraft Reg'}
                </th>
                <th style={{ padding: '0.75rem 1rem', textAlign: 'left' }}>Queued Future Maintenance</th>
                <th style={{ padding: '0.75rem 1rem', textAlign: 'center' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredHangars.map(hangar => {
                const { isOccupied, activeBooking, periodBookings = [], upcomingBookings = [] } = hangar;
                const hTag = formatHangarId(hangar.name);
                const complexTitle = hTag.startsWith('1')
                  ? 'Hangar 1 Complex'
                  : hTag.startsWith('2')
                  ? 'Hangar 2 Complex'
                  : hTag === '3' || hTag.startsWith('3')
                  ? 'Hangar 3'
                  : hTag === '4' || hTag.startsWith('4')
                  ? 'Hangar 4'
                  : 'Apron Parking Stands';

                const displayAircraftList = dateMode === 'range' ? periodBookings : (activeBooking ? [activeBooking] : []);

                return (
                  <tr key={hangar.id} style={{ borderBottom: '1px solid var(--color-slate-200)' }}>
                    <td style={{ padding: '0.75rem 1rem', fontWeight: 800, color: 'var(--color-navy)' }}>
                      Bay {hTag}
                    </td>

                    <td style={{ padding: '0.75rem 1rem', fontSize: '0.8rem', color: 'var(--color-slate-600)' }}>
                      {complexTitle}
                    </td>

                    <td style={{ padding: '0.75rem 1rem' }}>
                      <span className={`status-badge ${isOccupied ? 'occupied' : 'available'}`}>
                        {isOccupied ? (dateMode === 'range' ? `OCCUPIED (${displayAircraftList.length} AC)` : 'OCCUPIED') : (dateMode === 'range' ? '100% FREE' : 'AVAILABLE')}
                      </span>
                    </td>

                    <td style={{ padding: '0.75rem 1rem', fontSize: '0.775rem' }} className="font-mono">
                      {isOccupied && displayAircraftList.length > 0 ? (
                        <span style={{ color: '#b91c1c', fontWeight: 700 }}>
                          Occupied until: {formatDate(displayAircraftList[displayAircraftList.length - 1].endDate).split(' ')[0]}
                        </span>
                      ) : (
                        <span style={{ color: '#059669', fontWeight: 700 }}>
                          {dateMode === 'range' ? 'Free Throughout Period' : 'Available Now'}
                        </span>
                      )}
                    </td>

                    <td style={{ padding: '0.75rem 1rem' }}>
                      {displayAircraftList.length > 0 ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem' }}>
                          {displayAircraftList.map((ac, idx) => (
                            <div
                              key={ac.id || idx}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'space-between',
                                padding: '0.45rem 0.65rem',
                                backgroundColor: '#f8fafc',
                                borderRadius: '6px',
                                border: '1px solid #e2e8f0',
                                gap: '0.65rem'
                              }}
                            >
                              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', minWidth: 0, flex: 1 }}>
                                <span className="reg-tag" style={{ fontSize: '0.75rem', padding: '0.15rem 0.45rem', backgroundColor: '#ffffff', fontWeight: 800 }}>
                                  {ac.aircraftReg}
                                </span>
                                <div style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                  <span style={{ fontWeight: 700, color: 'var(--color-navy)', fontSize: '0.8rem' }}>
                                    {ac.operator || ac.customer}
                                  </span>
                                  <span style={{ fontSize: '0.725rem', color: 'var(--color-slate-500)', marginLeft: '0.35rem' }}>
                                    &bull; {ac.maintenanceType || ac.check}
                                  </span>
                                  <span style={{ fontSize: '0.7rem', color: '#0284c7', marginLeft: '0.35rem', fontWeight: 600 }}>
                                    ({formatDate(ac.startDate).split(' ')[0]} ➔ {formatDate(ac.endDate).split(' ')[0]} | {ac.tatDays || ac.tat || 6}d TAT)
                                  </span>
                                  {ac.transitionPlan && (
                                    <span style={{ fontSize: '0.675rem', fontWeight: 800, color: '#2563eb', backgroundColor: '#eff6ff', border: '1px solid #bfdbfe', padding: '0.1rem 0.4rem', borderRadius: '4px', marginLeft: '0.35rem' }}>
                                      🔄 Split Stay: Hangar {ac.transitionPlan.phase1Bay} ➔ {ac.transitionPlan.phase2Bay}
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div style={{ display: 'flex', gap: '0.3rem', flexShrink: 0 }}>
                                <button
                                  type="button"
                                  className="btn btn-primary btn-sm"
                                  style={{
                                    fontSize: '0.725rem',
                                    padding: '0.2rem 0.55rem',
                                    fontWeight: 800,
                                    display: 'flex',
                                    alignItems: 'center',
                                    gap: '0.25rem',
                                    backgroundColor: '#0284c7'
                                  }}
                                  onClick={() => onViewBookingDetail(ac)}
                                  title={`Edit TAT & Modify Schedule for ${ac.aircraftReg}`}
                                >
                                  <Edit3 size={12} />
                                  <span>Edit TAT</span>
                                </button>

                                <button
                                  type="button"
                                  className="btn btn-secondary btn-sm"
                                  style={{ fontSize: '0.725rem', padding: '0.2rem 0.45rem' }}
                                  onClick={() => onViewBookingDetail(ac)}
                                  title={`View Work Order Specifications for ${ac.aircraftReg}`}
                                >
                                  Specs
                                </button>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <span style={{ color: '#059669', fontWeight: 700, fontSize: '0.85rem' }}>Open Slot</span>
                      )}
                    </td>

                    <td style={{ padding: '0.75rem 1rem', fontSize: '0.8rem' }}>
                      <strong>{upcomingBookings.length}</strong> upcoming queued
                    </td>

                    <td style={{ padding: '0.75rem 1rem', textAlign: 'center' }}>
                      <div style={{ display: 'flex', gap: '0.35rem', justifyContent: 'center' }}>
                        {displayAircraftList.length > 0 ? (
                          <button
                            className="btn btn-outline btn-sm"
                            style={{ padding: '0.25rem 0.6rem', fontSize: '0.725rem', fontWeight: 700, color: '#0284c7', borderColor: '#bae6fd' }}
                            onClick={() => onNavigateToNewBooking(hTag)}
                          >
                            <Plus size={12} style={{ marginRight: '0.2rem' }} />
                            <span>Book Bay {hTag}</span>
                          </button>
                        ) : (
                          <button
                            className="btn btn-outline btn-sm"
                            style={{ padding: '0.25rem 0.6rem', fontSize: '0.725rem', fontWeight: 700, color: '#059669', borderColor: '#a7f3d0' }}
                            onClick={() => onNavigateToNewBooking(hTag)}
                          >
                            <Plus size={12} style={{ marginRight: '0.2rem' }} />
                            <span>Book Bay</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default HangarStatus;

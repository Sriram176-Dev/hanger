import React, { useState, useMemo } from 'react';
import {
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  Plane,
  Clock,
  Building2,
  MapPin,
  Wrench,
  User,
  Search,
  Maximize2,
  Eye,
  Edit3,
  Download,
  Filter,
  Sparkles
} from 'lucide-react';
import { getAircraftManufacturer } from './DailyAircraftSummaryModal';
import { getAircraftImageUrl, formatHangarId } from '../services/bookingService';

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

const SelectedDateFleetPanel = ({
  dateStr,
  bookings = [],
  onViewBookingDetail,
  onEditBooking,
  onOpenModal,
  onChangeDate
}) => {
  const [filterMfr, setFilterMfr] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  // Active bookings on this date
  const dayAircrafts = useMemo(() => {
    if (!dateStr || !Array.isArray(bookings)) return [];
    return bookings.filter(b => {
      if (!b.startDate || !b.endDate) return false;
      const bStart = b.startDate.split('T')[0];
      const bEnd = b.endDate.split('T')[0];
      return dateStr >= bStart && dateStr <= bEnd;
    });
  }, [dateStr, bookings]);

  // Statistics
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

    return { total, airbus, boeing, atr, other, airbusPct, boeingPct };
  }, [dayAircrafts]);

  // Filtered aircrafts
  const filteredAircrafts = useMemo(() => {
    return dayAircrafts.filter(b => {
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
        return reg.includes(q) || op.includes(q) || flight.includes(q) || hangar.includes(q) || type.includes(q) || scope.includes(q);
      }
      return true;
    });
  }, [dayAircrafts, filterMfr, searchQuery]);

  const handleNavDate = (offsetDays) => {
    if (!dateStr || !onChangeDate) return;
    const parts = dateStr.split('-');
    const curr = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
    curr.setDate(curr.getDate() + offsetDays);
    const newIso = `${curr.getFullYear()}-${String(curr.getMonth() + 1).padStart(2, '0')}-${String(curr.getDate()).padStart(2, '0')}`;
    onChangeDate(newIso);
  };

  return (
    <div className="inline-fleet-panel" id="daily-fleet-panel">
      {/* HEADER BAR */}
      <div style={{
        background: 'linear-gradient(135deg, #081b33 0%, #0d284f 100%)',
        color: '#ffffff',
        padding: '1rem 1.25rem',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '0.75rem',
        borderBottom: '2px solid #0284c7'
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <div style={{
            width: '40px',
            height: '40px',
            borderRadius: '8px',
            background: 'rgba(56, 189, 248, 0.15)',
            border: '1.5px solid rgba(56, 189, 248, 0.4)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}>
            <CalendarIcon size={20} color="#38bdf8" />
          </div>
          <div>
            <div style={{ fontSize: '0.68rem', fontWeight: 800, color: '#38bdf8', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
              SELECTED DATE FLEET ALLOCATION & ROSTER
            </div>
            <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 900, color: '#ffffff' }}>
              {formatDateHeader(dateStr)}
            </h3>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button className="daily-nav-btn" onClick={() => handleNavDate(-1)} title="Previous Day">
            <ChevronLeft size={15} />
            <span>Prev Day</span>
          </button>
          <button className="daily-nav-btn" onClick={() => handleNavDate(1)} title="Next Day">
            <span>Next Day</span>
            <ChevronRight size={15} />
          </button>
          <button
            className="btn btn-sm btn-primary"
            style={{ fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.35rem', backgroundColor: '#0284c7' }}
            onClick={onOpenModal}
            title="Open in Large Fullscreen Modal"
          >
            <Maximize2 size={13} />
            <span>Fullscreen View</span>
          </button>
        </div>
      </div>

      {/* KPI STAT CARDS */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
        gap: '0.75rem',
        padding: '1rem 1.25rem',
        background: '#f8fafc',
        borderBottom: '1px solid #e2e8f0'
      }}>
        {/* Total Aircraft */}
        <div style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderLeft: '4.5px solid #081b33', borderRadius: '10px', padding: '0.75rem 1rem' }}>
          <div style={{ fontSize: '0.68rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase' }}>TOTAL AIRCRAFTS</div>
          <div className="font-mono" style={{ fontSize: '1.75rem', fontWeight: 900, color: '#081b33', lineHeight: 1.1, margin: '2px 0' }}>
            {stats.total}
          </div>
          <div style={{ fontSize: '0.7rem', color: '#64748b' }}>Active in Hangar Bays & Aprons</div>
        </div>

        {/* Airbus */}
        <div style={{ background: 'linear-gradient(135deg, #ffffff 60%, #f0f9ff 100%)', border: '1px solid #bae6fd', borderLeft: '4.5px solid #0284c7', borderRadius: '10px', padding: '0.75rem 1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#0284c7', textTransform: 'uppercase' }}>AIRBUS FLEET</span>
            <span style={{ background: '#e0f2fe', color: '#0284c7', padding: '1px 5px', borderRadius: '4px', fontSize: '0.65rem', fontWeight: 800 }}>A320/A321</span>
          </div>
          <div className="font-mono" style={{ fontSize: '1.75rem', fontWeight: 900, color: '#0369a1', lineHeight: 1.1, margin: '2px 0' }}>
            {stats.airbus}
          </div>
          <div style={{ fontSize: '0.7rem', color: '#0284c7', fontWeight: 700 }}>
            {stats.airbusPct}% of day schedule
          </div>
        </div>

        {/* Boeing */}
        <div style={{ background: 'linear-gradient(135deg, #ffffff 60%, #eef2ff 100%)', border: '1px solid #c7d2fe', borderLeft: '4.5px solid #4f46e5', borderRadius: '10px', padding: '0.75rem 1rem' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#4f46e5', textTransform: 'uppercase' }}>BOEING FLEET</span>
            <span style={{ background: '#e0e7ff', color: '#4f46e5', padding: '1px 5px', borderRadius: '4px', fontSize: '0.65rem', fontWeight: 800 }}>B737/B777</span>
          </div>
          <div className="font-mono" style={{ fontSize: '1.75rem', fontWeight: 900, color: '#3730a3', lineHeight: 1.1, margin: '2px 0' }}>
            {stats.boeing}
          </div>
          <div style={{ fontSize: '0.7rem', color: '#4f46e5', fontWeight: 700 }}>
            {stats.boeingPct}% of day schedule
          </div>
        </div>

        {/* Other (if > 0) */}
        {(stats.atr > 0 || stats.other > 0) && (
          <div style={{ background: 'linear-gradient(135deg, #ffffff 60%, #f0fdf4 100%)', border: '1px solid #a7f3d0', borderLeft: '4.5px solid #059669', borderRadius: '10px', padding: '0.75rem 1rem' }}>
            <span style={{ fontSize: '0.68rem', fontWeight: 800, color: '#059669', textTransform: 'uppercase' }}>REGIONAL / ATR</span>
            <div className="font-mono" style={{ fontSize: '1.75rem', fontWeight: 900, color: '#047857', lineHeight: 1.1, margin: '2px 0' }}>
              {stats.atr + stats.other}
            </div>
            <div style={{ fontSize: '0.7rem', color: '#059669' }}>Turboprop Fleet</div>
          </div>
        )}
      </div>

      {/* FILTER & SEARCH TOOLBAR */}
      <div style={{
        padding: '0.6rem 1.25rem',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        flexWrap: 'wrap',
        gap: '0.6rem',
        borderBottom: '1px solid #e2e8f0',
        background: '#ffffff'
      }}>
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

        <div style={{ position: 'relative', width: '260px' }}>
          <Search size={14} style={{ position: 'absolute', left: '0.65rem', top: '50%', transform: 'translateY(-50%)', color: '#94a3b8' }} />
          <input
            type="text"
            className="daily-search-input"
            style={{ paddingLeft: '2rem', fontSize: '0.78rem' }}
            placeholder="Search Reg, Operator, Bay, Scope..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {/* AIRCRAFT ROSTER LIST */}
      <div style={{ padding: '1rem 1.25rem', background: '#f8fafc', maxHeight: '450px', overflowY: 'auto' }}>
        {filteredAircrafts.length === 0 ? (
          <div style={{ padding: '2rem 1rem', textAlign: 'center', background: '#ffffff', borderRadius: '10px', border: '1px dashed #cbd5e1' }}>
            <Plane size={32} color="#94a3b8" style={{ margin: '0 auto 0.5rem' }} />
            <div style={{ fontWeight: 800, color: '#334155', fontSize: '0.95rem' }}>No aircraft active on this date with current filter</div>
            <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '0.25rem' }}>Select another date from the header or reset your search query.</div>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '0.75rem' }}>
            {filteredAircrafts.map(b => {
              const mfr = getAircraftManufacturer(b);
              const isAirbus = mfr === 'Airbus';
              const isBoeing = mfr === 'Boeing';
              const cleanBay = formatHangarId(b.hangarId);

              const startTimeStr = b.startDate.includes('T') ? b.startDate.split('T')[1].substring(0, 5) : '08:00';
              const endTimeStr = b.endDate.includes('T') ? b.endDate.split('T')[1].substring(0, 5) : '18:00';

              return (
                <div
                  key={b.id}
                  style={{
                    background: '#ffffff',
                    borderRadius: '10px',
                    border: '1px solid #e2e8f0',
                    borderLeft: isAirbus ? '4px solid #0284c7' : isBoeing ? '4px solid #4f46e5' : '4px solid #059669',
                    padding: '0.85rem',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.5rem'
                  }}
                >
                  {/* Top line: Reg + Mfr + Bay */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <span className="font-mono" style={{ fontWeight: 900, fontSize: '1rem', color: '#081b33' }}>
                        {b.aircraftReg}
                      </span>
                      <span
                        style={{
                          fontSize: '0.62rem',
                          fontWeight: 800,
                          padding: '0.1rem 0.4rem',
                          borderRadius: '4px',
                          backgroundColor: isAirbus ? '#e0f2fe' : isBoeing ? '#e0e7ff' : '#d1fae5',
                          color: isAirbus ? '#0369a1' : isBoeing ? '#3730a3' : '#047857'
                        }}
                      >
                        {mfr.toUpperCase()}
                      </span>
                    </div>
                    <span style={{ backgroundColor: '#081b33', color: '#ffffff', padding: '0.15rem 0.5rem', borderRadius: '4px', fontSize: '0.72rem', fontWeight: 800 }}>
                      Hangar {cleanBay}
                    </span>
                  </div>

                  {/* Operator & Aircraft Type */}
                  <div style={{ fontSize: '0.8rem', color: '#334155' }}>
                    <strong style={{ color: '#081b33' }}>{b.operator || b.customer || 'Commercial Airline'}</strong>
                    <span style={{ color: '#64748b', marginLeft: '0.4rem' }}>({b.aircraftType || b.acType || 'Aircraft'})</span>
                  </div>

                  {/* Scope & Schedule */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', fontSize: '0.74rem', color: '#64748b' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <Wrench size={12} color="#0284c7" />
                      <strong style={{ color: '#0f172a' }}>{b.maintenanceType || b.check || 'C-CHECK'}</strong>
                      <span>• Route: {b.route || 'ORIGIN ➔ HYD'} ({b.flightNo || 'FL-100'})</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                      <Clock size={12} color="#64748b" />
                      <span>Stay: {formatDateShort(b.startDate)} ({startTimeStr}) ➔ {formatDateShort(b.endDate)} ({endTimeStr})</span>
                    </div>
                  </div>

                  {/* Action buttons */}
                  <div style={{ display: 'flex', gap: '0.4rem', marginTop: '0.25rem' }}>
                    <button
                      className="btn btn-primary btn-sm"
                      style={{ flex: 1, fontSize: '0.72rem', padding: '0.3rem', fontWeight: 800, backgroundColor: '#0284c7', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.25rem' }}
                      onClick={() => onViewBookingDetail && onViewBookingDetail(b)}
                    >
                      <Eye size={12} />
                      <span>Full Specs</span>
                    </button>
                    <button
                      className="btn btn-secondary btn-sm"
                      style={{ flex: 1, fontSize: '0.72rem', padding: '0.3rem', fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '0.25rem' }}
                      onClick={() => onEditBooking ? onEditBooking(b) : (onViewBookingDetail && onViewBookingDetail(b))}
                    >
                      <Edit3 size={12} />
                      <span>Edit TAT</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default SelectedDateFleetPanel;

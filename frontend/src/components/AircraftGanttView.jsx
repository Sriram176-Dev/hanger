import React, { useState } from 'react';
import {
  Plane,
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  Clock,
  Eye,
  Building2,
  Wrench,
  User,
  Search,
  Filter,
  BarChart3,
  Download,
  Upload,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  RefreshCw
} from 'lucide-react';
import { getBookings, formatHangarId, getAircraftImageUrl, updateBookingStatus } from '../services/bookingService';

// Gantt Bar for single aircraft timeline
const AircraftGanttTrack = ({ aircraftReg, daysList, bookings, onViewDetail, isMonthView, trackMinWidth, onDateClick }) => {
  const totalCols = daysList.length;
  const rangeStartISO = daysList[0].iso;
  const rangeEndISO = daysList[totalCols - 1].iso;

  // Filter bookings for this aircraft active in date range
  const aircraftBookings = bookings.filter(b => {
    if (b.aircraftReg !== aircraftReg) return false;
    const bStart = b.startDate.split('T')[0];
    const bEnd = b.endDate.split('T')[0];
    return bStart <= rangeEndISO && bEnd >= rangeStartISO;
  });

  const getTimeOnly = (isoStr) => {
    if (!isoStr || !isoStr.includes('T')) return '08:00';
    return isoStr.split('T')[1].substring(0, 5);
  };

  const formatDateShort = (isoStr) => {
    if (!isoStr) return '';
    const parts = isoStr.split('T')[0].split('-');
    if (parts.length < 3) return isoStr;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${parts[2]} ${months[parseInt(parts[1], 10) - 1]}`;
  };

  const getFractionalDayOffset = (isoStr, defaultIdx) => {
    if (!isoStr) return defaultIdx;
    const dateOnly = isoStr.split('T')[0];
    let idx = daysList.findIndex(d => d.iso === dateOnly);
    if (idx < 0) return defaultIdx;

    let hour = 12;
    let minute = 0;
    if (isoStr.includes('T')) {
      const timeParts = isoStr.split('T')[1].split(':');
      if (timeParts.length >= 2) {
        hour = parseInt(timeParts[0], 10) || 0;
        minute = parseInt(timeParts[1], 10) || 0;
      }
    }
    return idx + (hour + minute / 60.0) / 24.0;
  };

  // Color background based on booking status
  const getBarGradient = (b) => {
    if (b.status === 'Completed') return 'linear-gradient(135deg, #16a34a, #15803d)';
    if (b.status === 'Tentative' || b.status === 'Pending Approval') return 'linear-gradient(135deg, #9333ea, #7e22ce)';
    if (b.status === 'Maintenance In Progress' || b.status === 'Occupied') return 'linear-gradient(135deg, #ea580c, #c2410c)';
    return b.manufacturer === 'Airbus' ? 'linear-gradient(135deg, #0284c7, #0369a1)' : 'linear-gradient(135deg, #4f46e5, #3730a3)';
  };

  return (
    <div className="gantt-container" style={{ borderRadius: 'var(--radius-md)', margin: '0' }}>
      <div className="gantt-header">
        <div className="gantt-label-col" style={{ color: '#ffffff', backgroundColor: '#081b33', fontWeight: 800, fontSize: '0.8rem', width: '140px', minWidth: '140px' }}>
          Schedule Slot
        </div>
        <div className="gantt-timeline-header" style={{ minWidth: trackMinWidth }}>
          {daysList.map(d => (
            <div 
              key={d.iso} 
              className="gantt-header-cell clickable"
              onClick={() => onDateClick && onDateClick(d.iso)}
              title={`Click to view all aircrafts and count on ${d.dayLabel || d.label}`}
            >
              <div style={{ fontWeight: 700, pointerEvents: 'none' }}>{d.dayLabel || d.label}</div>
              <div className="font-mono text-sm" style={{ opacity: 0.8, fontSize: '0.65rem', pointerEvents: 'none' }}>{d.dateSub || ''}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="gantt-row" style={{ height: '64px' }}>
        <div className="gantt-row-label" style={{ color: '#ffffff', backgroundColor: '#081b33', fontWeight: 800, fontSize: '0.8rem', width: '140px', minWidth: '140px' }}>
          {aircraftBookings.length > 0 ? `${aircraftBookings.length} Maintenance Slot(s)` : 'No Stay Active'}
        </div>
        <div className="gantt-track" style={{ minWidth: trackMinWidth }}>
          <div className="gantt-bg-grid">
            {daysList.map(d => (
              <div key={d.iso} className="gantt-bg-cell"></div>
            ))}
          </div>

          {aircraftBookings.map(b => {
            const bStartDay = b.startDate.split('T')[0];
            const bEndDay = b.endDate.split('T')[0];

            let rawStartIdx = daysList.findIndex(d => d.iso === bStartDay);
            let rawEndIdx = daysList.findIndex(d => d.iso === bEndDay);

            let startOffset = getFractionalDayOffset(b.startDate, rawStartIdx < 0 ? 0 : rawStartIdx);
            let endOffset = getFractionalDayOffset(b.endDate, rawEndIdx < 0 ? totalCols : rawEndIdx + 1);

            if (rawStartIdx < 0) startOffset = 0;
            if (rawEndIdx < 0) endOffset = totalCols;

            const durationInDays = Math.max(0.1, endOffset - startOffset);
            const leftPct = Math.max(0, (startOffset / totalCols) * 100);
            const widthPct = Math.min(100 - leftPct, (durationInDays / totalCols) * 100);

            const startTimeStr = getTimeOnly(b.startDate);
            const endTimeStr = getTimeOnly(b.endDate);
            const hangarTag = formatHangarId(b.hangarId);

            return (
              <div
                key={b.id}
                className="gantt-bar"
                style={{
                  left: `calc(${leftPct}% + 2px)`,
                  width: `calc(${Math.max(4, widthPct)}% - 4px)`,
                  background: getBarGradient(b)
                }}
                onClick={() => onViewDetail(b)}
                title={`${b.aircraftReg} (${b.operator})\nStatus: ${b.status || 'Scheduled'}\nHangar Bay: ${hangarTag}\nScope: ${b.maintenanceType}\nStay: ${b.startDate.replace('T', ' ')} ➔ ${b.endDate.replace('T', ' ')}\nClick for specs`}
              >
                <div className="gantt-text">
                  <div className="gantt-reg" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                    <span>Bay {hangarTag} • {b.maintenanceType}</span>
                    <span style={{ fontSize: '0.675rem', opacity: 0.95, fontWeight: 800, backgroundColor: 'rgba(255,255,255,0.25)', padding: '0.05rem 0.35rem', borderRadius: '4px' }}>
                      {b.status || 'Scheduled'}
                    </span>
                  </div>
                  <div className="gantt-sub">
                    {b.flightNo || 'FL-100'} | {formatDateShort(b.startDate)} ({startTimeStr}) ➔ {formatDateShort(b.endDate)} ({endTimeStr})
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// Hourly Gantt track for single aircraft
const AircraftHourlyGanttTrack = ({ aircraftReg, dateStr, bookings, onViewDetail }) => {
  const hoursList = Array.from({ length: 24 }, (_, i) => {
    const h = String(i).padStart(2, '0');
    return `${h}:00`;
  });

  const selectedDateObj = new Date(`${dateStr}T00:00:00`);
  const selectedDateEndObj = new Date(`${dateStr}T23:59:59`);

  const getTimeOnly = (isoStr) => {
    if (!isoStr || !isoStr.includes('T')) return '08:00';
    return isoStr.split('T')[1].substring(0, 5);
  };

  const aircraftBookings = bookings.filter(b => {
    if (b.aircraftReg !== aircraftReg) return false;
    const bStart = new Date(b.startDate);
    const bEnd = new Date(b.endDate);
    return bStart <= selectedDateEndObj && bEnd >= selectedDateObj;
  });

  const getBarGradient = (b) => {
    if (b.status === 'Completed') return 'linear-gradient(135deg, #16a34a, #15803d)';
    if (b.status === 'Tentative' || b.status === 'Pending Approval') return 'linear-gradient(135deg, #9333ea, #7e22ce)';
    if (b.status === 'Maintenance In Progress' || b.status === 'Occupied') return 'linear-gradient(135deg, #ea580c, #c2410c)';
    return b.manufacturer === 'Airbus' ? 'linear-gradient(135deg, #0284c7, #0369a1)' : 'linear-gradient(135deg, #4f46e5, #3730a3)';
  };

  return (
    <div className="gantt-container" style={{ borderRadius: 'var(--radius-md)', margin: '0' }}>
      <div className="gantt-header">
        <div className="gantt-label-col" style={{ color: '#ffffff', backgroundColor: '#081b33', fontWeight: 800, fontSize: '0.8rem', width: '140px', minWidth: '140px' }}>
          24-Hour Time Slot
        </div>
        <div className="gantt-timeline-header" style={{ minWidth: '1000px' }}>
          {hoursList.map(h => (
            <div key={h} className="gantt-header-cell" style={{ flex: 1, minWidth: '38px', boxSizing: 'border-box' }}>
              <div style={{ fontWeight: 700, fontSize: '0.7rem' }}>{h}</div>
            </div>
          ))}
        </div>
      </div>

      <div className="gantt-row" style={{ height: '64px' }}>
        <div className="gantt-row-label" style={{ color: '#ffffff', backgroundColor: '#081b33', fontWeight: 800, fontSize: '0.8rem', width: '140px', minWidth: '140px' }}>
          {aircraftBookings.length > 0 ? `Bay ${formatHangarId(aircraftBookings[0].hangarId)}` : 'No Maintenance'}
        </div>
        <div className="gantt-track" style={{ minWidth: '1000px' }}>
          <div className="gantt-bg-grid">
            {hoursList.map(h => (
              <div key={h} className="gantt-bg-cell"></div>
            ))}
          </div>

          {aircraftBookings.map(b => {
            const bStart = new Date(b.startDate);
            const bEnd = new Date(b.endDate);

            let startHour = 0;
            if (bStart > selectedDateObj) {
              startHour = bStart.getHours() + bStart.getMinutes() / 60.0;
            }

            let endHour = 24;
            if (bEnd < selectedDateEndObj) {
              endHour = bEnd.getHours() + bEnd.getMinutes() / 60.0;
            }

            const durationHours = Math.max(0.25, endHour - startHour);
            const leftPct = (startHour / 24.0) * 100;
            const widthPct = (durationHours / 24.0) * 100;

            const startTimeStr = getTimeOnly(b.startDate);
            const endTimeStr = getTimeOnly(b.endDate);
            const hangarTag = formatHangarId(b.hangarId);

            return (
              <div
                key={b.id}
                className="gantt-bar"
                style={{
                  left: `calc(${leftPct}% + 2px)`,
                  width: `calc(${Math.max(4, widthPct)}% - 4px)`,
                  background: getBarGradient(b)
                }}
                onClick={() => onViewDetail(b)}
                title={`${b.aircraftReg} (${b.operator})\nStatus: ${b.status || 'Scheduled'}\nHangar Bay: ${hangarTag}\nScope: ${b.maintenanceType}\nSlot: ${startTimeStr} ➔ ${endTimeStr}\nClick for specs`}
              >
                <div className="gantt-text">
                  <div className="gantt-reg" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '0.5rem' }}>
                    <span>Bay {hangarTag} • {b.maintenanceType}</span>
                    <span style={{ fontSize: '0.7rem', opacity: 0.9, fontWeight: 700 }}>{startTimeStr} ➔ {endTimeStr}</span>
                  </div>
                  <div className="gantt-sub">
                    {b.flightNo || 'FL-100'} | Status: {b.status || 'Scheduled'}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

const AircraftGanttView = ({ onViewBookingDetail, showToast, refreshTrigger, onDateClick }) => {
  const [layoutMode, setLayoutMode] = useState('cards'); // 'cards' (Individual Gantt Chart per Aircraft) | 'matrix' (All Aircraft Matrix)
  const [timeGranularity, setTimeGranularity] = useState('month'); // 'month' | 'week' | 'day'
  const [selectedMonth, setSelectedMonth] = useState(6); // July (0-indexed 6)
  const [selectedYear, setSelectedYear] = useState(2026);
  const [selectedDayDate, setSelectedDayDate] = useState('2026-07-24');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedOperator, setSelectedOperator] = useState('ALL');
  const [selectedManufacturer, setSelectedManufacturer] = useState('ALL');
  const [onlyActiveInPeriod, setOnlyActiveInPeriod] = useState(true);

  const bookings = getBookings();

  const monthsList = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  const yearsList = [2025, 2026, 2027];

  // Helper date generators
  const getMonthDaysList = (monthIdx, yearNum) => {
    const totalDays = new Date(yearNum, monthIdx + 1, 0).getDate();
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const dates = [];
    for (let i = 1; i <= totalDays; i++) {
      const iso = `${yearNum}-${String(monthIdx + 1).padStart(2, '0')}-${String(i).padStart(2, '0')}`;
      const dObj = new Date(yearNum, monthIdx, i);
      const dayName = dObj.toLocaleDateString('en-GB', { weekday: 'short' });
      dates.push({
        iso,
        label: `${i}`,
        dayLabel: `${i} ${months[monthIdx]}`,
        dateSub: dayName
      });
    }
    return dates;
  };

  const getWeekDaysList = (refDateStr) => {
    const parts = refDateStr.split('-');
    const y = parseInt(parts[0], 10);
    const m = parseInt(parts[1], 10) - 1;
    const d = parseInt(parts[2], 10);

    const refDate = new Date(y, m, d);
    const dayOfWeek = refDate.getDay();
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const startDate = new Date(y, m, d + mondayOffset);

    const dates = [];
    for (let i = 0; i < 7; i++) {
      const curr = new Date(startDate.getFullYear(), startDate.getMonth(), startDate.getDate() + i);
      const iso = `${curr.getFullYear()}-${String(curr.getMonth() + 1).padStart(2, '0')}-${String(curr.getDate()).padStart(2, '0')}`;
      dates.push({
        iso,
        label: curr.toLocaleDateString('en-GB', { weekday: 'short', day: '2-digit' }),
        dayLabel: curr.toLocaleDateString('en-GB', { weekday: 'short' }),
        dateSub: curr.toLocaleDateString('en-GB', { day: '2-digit', month: 'short' })
      });
    }
    return dates;
  };

  const monthDaysList = getMonthDaysList(selectedMonth, selectedYear);
  const weekDaysList = getWeekDaysList(selectedDayDate);

  const daysList = timeGranularity === 'month' ? monthDaysList : weekDaysList;
  const trackMinWidth = timeGranularity === 'month' ? '1280px' : '850px';
  const rangeStartISO = daysList[0]?.iso || '';
  const rangeEndISO = daysList[daysList.length - 1]?.iso || '';

  // Extract unique aircraft registrations & compile metadata for each
  const aircraftMap = {};
  bookings.forEach(b => {
    if (!b.aircraftReg) return;
    if (!aircraftMap[b.aircraftReg]) {
      aircraftMap[b.aircraftReg] = {
        aircraftReg: b.aircraftReg,
        operator: b.operator || 'Commercial Airline',
        manufacturer: b.manufacturer || 'Airbus',
        aircraftType: b.aircraftType || 'A320',
        imageUrl: (b.imageUrl && !b.imageUrl.startsWith('./assets/')) ? b.imageUrl : getAircraftImageUrl(b.manufacturer, b.aircraftType, null, b.aircraftReg),
        bookings: []
      };
    }
    aircraftMap[b.aircraftReg].bookings.push(b);
  });

  const allAircraftList = Object.values(aircraftMap);

  // Extract Operators & Manufacturers for dropdown filters
  const operators = ['ALL', ...Array.from(new Set(allAircraftList.map(a => a.operator)))];
  const manufacturers = ['ALL', ...Array.from(new Set(allAircraftList.map(a => a.manufacturer)))];

  // Filter aircraft by search query, dropdown filters, AND active in selected timeframe
  const filteredAircraft = allAircraftList.filter(a => {
    const matchesSearch = searchQuery.trim() === '' ||
      a.aircraftReg.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.operator.toLowerCase().includes(searchQuery.toLowerCase()) ||
      a.aircraftType.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesOperator = selectedOperator === 'ALL' || a.operator === selectedOperator;
    const matchesManufacturer = selectedManufacturer === 'ALL' || a.manufacturer === selectedManufacturer;

    const hasActiveBookingInPeriod = a.bookings.some(b => {
      const bStart = b.startDate.split('T')[0];
      const bEnd = b.endDate.split('T')[0];
      return bStart <= rangeEndISO && bEnd >= rangeStartISO;
    });

    const matchesPeriod = !onlyActiveInPeriod || hasActiveBookingInPeriod;

    return matchesSearch && matchesOperator && matchesManufacturer && matchesPeriod;
  });

  // Calculate stats for single aircraft
  const getAircraftStats = (aircraftReg) => {
    const aBookings = aircraftMap[aircraftReg]?.bookings || [];
    const inPeriodBooking = aBookings.find(b => {
      const bStart = b.startDate.split('T')[0];
      const bEnd = b.endDate.split('T')[0];
      return bStart <= rangeEndISO && bEnd >= rangeStartISO;
    });
    let activeBooking = inPeriodBooking || aBookings.find(b => b.status === 'Maintenance In Progress' || b.status === 'Occupied') || aBookings[0];

    return {
      totalBookings: aBookings.length,
      currentHangar: activeBooking ? formatHangarId(activeBooking.hangarId) : 'Unassigned',
      status: activeBooking ? activeBooking.status : 'Scheduled',
      activeBooking
    };
  };

  // Status Update Handler per Aircraft
  const handleUpdateStatus = async (aircraftReg, targetBookingId, newStatus) => {
    try {
      let bookingToUpdateId = targetBookingId;
      if (!bookingToUpdateId) {
        const aBookings = aircraftMap[aircraftReg]?.bookings || [];
        if (aBookings.length > 0) {
          bookingToUpdateId = aBookings[0].id;
        }
      }
      if (!bookingToUpdateId) {
        if (showToast) showToast(`No active booking record found for ${aircraftReg}`, 'warning');
        return;
      }

      await updateBookingStatus(bookingToUpdateId, newStatus);
      if (showToast) showToast(`Status for ${aircraftReg} updated to "${newStatus}"!`, 'success');
      if (refreshTrigger) refreshTrigger();
    } catch (err) {
      if (showToast) showToast(err.message || 'Failed to update status', 'danger');
    }
  };

  const handlePrevMonth = () => {
    let newM = selectedMonth - 1;
    let newY = selectedYear;
    if (newM < 0) {
      newM = 11;
      newY = selectedYear - 1;
    }
    setSelectedMonth(newM);
    setSelectedYear(newY);
  };

  const handleNextMonth = () => {
    let newM = selectedMonth + 1;
    let newY = selectedYear;
    if (newM > 11) {
      newM = 0;
      newY = selectedYear + 1;
    }
    setSelectedMonth(newM);
    setSelectedYear(newY);
  };

  const handlePrevWeek = () => {
    const d = new Date(`${selectedDayDate}T12:00:00.000Z`);
    d.setDate(d.getDate() - 7);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    setSelectedDayDate(iso);
  };

  const handleNextWeek = () => {
    const d = new Date(`${selectedDayDate}T12:00:00.000Z`);
    d.setDate(d.getDate() + 7);
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    setSelectedDayDate(iso);
  };

  // CSV Export for Per-Aircraft Gantt
  const handleExportAircraftCSV = () => {
    const headers = [
      'Aircraft Reg',
      'Operator',
      'Manufacturer',
      'Aircraft Model',
      'Booking ID',
      'Hangar Bay',
      'Maintenance Scope',
      'Lead Engineer',
      'Flight No',
      'Start Date & Time',
      'End Date & Time',
      'Status'
    ];

    const rows = [];
    filteredAircraft.forEach(a => {
      a.bookings.forEach(b => {
        rows.push([
          a.aircraftReg,
          `"${a.operator}"`,
          a.manufacturer,
          a.aircraftType,
          b.id,
          b.hangarId,
          `"${b.maintenanceType}"`,
          `"${b.engineerName}"`,
          b.flightNo || 'N/A',
          b.startDate.replace('T', ' '),
          b.endDate.replace('T', ' '),
          `"${b.status || 'Scheduled'}"`
        ]);
      });
    });

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(e => e.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `GMR_Aircraft_Gantt_Schedules_${selectedYear}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="calendar-container">
      {/* Top Banner / Title */}
      <div className="section-header" style={{ marginBottom: '1rem', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <h2 style={{ fontFamily: 'var(--font-display)', color: 'var(--color-navy)', fontSize: '1.4rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
            <Plane className="text-primary" size={26} />
            <span>Aircraft Fleet Gantt Charts (One Per Aircraft)</span>
          </h2>
          <p style={{ fontSize: '0.875rem', color: 'var(--color-slate-600)', margin: '0.2rem 0 0 0' }}>
            Dedicated timeline Gantt chart graphs for every registered aircraft in the fleet, with real-time status update controls (Scheduled, In Progress, Completed, Tentative).
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          <button className="btn btn-primary btn-sm" onClick={handleExportAircraftCSV} style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', fontWeight: 700 }}>
            <Download size={15} />
            <span>Export Aircraft Schedule CSV</span>
          </button>
        </div>
      </div>

      {/* Filter and Control Bar */}
      <div className="calendar-view-header" style={{ marginBottom: '1.25rem' }}>
        {/* Navigation & Date selector */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
            <button className="btn btn-secondary btn-sm" onClick={handlePrevMonth}>
              <ChevronLeft size={16} />
            </button>
            <select className="form-select" style={{ width: '130px', fontWeight: 700 }} value={selectedMonth} onChange={(e) => setSelectedMonth(Number(e.target.value))}>
              {monthsList.map((m, idx) => <option key={m} value={idx}>{m}</option>)}
            </select>
            <select className="form-select" style={{ width: '90px', fontWeight: 700 }} value={selectedYear} onChange={(e) => setSelectedYear(Number(e.target.value))}>
              {yearsList.map(y => <option key={y} value={y}>{y}</option>)}
            </select>
            <button className="btn btn-secondary btn-sm" onClick={handleNextMonth}>
              <ChevronRight size={16} />
            </button>
          </div>

          {timeGranularity === 'week' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <button className="btn btn-secondary btn-sm" onClick={handlePrevWeek}>
                <ChevronLeft size={14} />
              </button>
              <input
                type="date"
                className="form-input font-mono"
                style={{ width: '140px', padding: '0.3rem 0.5rem', fontSize: '0.8rem', fontWeight: 700 }}
                value={selectedDayDate}
                onChange={(e) => setSelectedDayDate(e.target.value)}
              />
              <button className="btn btn-secondary btn-sm" onClick={handleNextWeek}>
                <ChevronRight size={14} />
              </button>
            </div>
          )}

          {timeGranularity === 'day' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--color-slate-600)' }}>Date:</span>
              <input
                type="date"
                className="form-input font-mono"
                style={{ width: '140px', padding: '0.3rem 0.5rem', fontSize: '0.8rem', fontWeight: 700 }}
                value={selectedDayDate}
                onChange={(e) => setSelectedDayDate(e.target.value)}
              />
            </div>
          )}
        </div>

        {/* View Layout & Granularity Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
          <div className="view-mode-tabs">
            <button
              className={`view-tab ${layoutMode === 'cards' ? 'active' : ''}`}
              onClick={() => setLayoutMode('cards')}
              title="View individual Gantt Chart card per aircraft"
            >
              🛩️ Gantt Cards per Aircraft ({filteredAircraft.length})
            </button>
            <button
              className={`view-tab ${layoutMode === 'matrix' ? 'active' : ''}`}
              onClick={() => setLayoutMode('matrix')}
              title="Combined Gantt chart matrix with aircraft rows"
            >
              📊 All Aircraft Master Matrix
            </button>
          </div>

          <div className="view-mode-tabs">
            <button className={`view-tab ${timeGranularity === 'month' ? 'active' : ''}`} onClick={() => setTimeGranularity('month')}>
              Month Timeline
            </button>
            <button className={`view-tab ${timeGranularity === 'week' ? 'active' : ''}`} onClick={() => setTimeGranularity('week')}>
              Week Timeline
            </button>
            <button className={`view-tab ${timeGranularity === 'day' ? 'active' : ''}`} onClick={() => setTimeGranularity('day')}>
              Day 24h
            </button>
          </div>
        </div>
      </div>

      {/* Search & Operator Filtering Bar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap', marginBottom: '1.5rem', backgroundColor: '#f8fafc', padding: '0.85rem 1.25rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-slate-200)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1, minWidth: '260px' }}>
          <div style={{ position: 'relative', width: '100%', maxWidth: '360px' }}>
            <Search size={16} style={{ position: 'absolute', left: '0.75rem', top: '50%', transform: 'translateY(-50%)', color: 'var(--color-slate-400)' }} />
            <input
              type="text"
              className="form-input"
              style={{ paddingLeft: '2.3rem', fontSize: '0.85rem' }}
              placeholder="Search Aircraft Reg (e.g. VT-ISB, VT-EXJ)..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Filter size={15} className="text-muted" />
            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--color-navy)' }}>Operator:</span>
            <select className="form-select" style={{ fontSize: '0.8rem', padding: '0.3rem 0.6rem' }} value={selectedOperator} onChange={(e) => setSelectedOperator(e.target.value)}>
              {operators.map(op => <option key={op} value={op}>{op}</option>)}
            </select>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--color-navy)' }}>Maker:</span>
            <select className="form-select" style={{ fontSize: '0.8rem', padding: '0.3rem 0.6rem' }} value={selectedManufacturer} onChange={(e) => setSelectedManufacturer(e.target.value)}>
              {manufacturers.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>

          <button
            className={`btn btn-sm ${onlyActiveInPeriod ? 'btn-primary' : 'btn-outline'}`}
            style={{ fontSize: '0.75rem', padding: '0.3rem 0.65rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.35rem' }}
            onClick={() => setOnlyActiveInPeriod(prev => !prev)}
            title="Filter aircraft active on that particular time/range only"
          >
            <Clock size={13} />
            <span>{onlyActiveInPeriod ? 'Active on This Time Only' : 'Show All Aircraft'}</span>
          </button>
        </div>

        <div style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--color-slate-600)' }}>
          Showing <span style={{ color: 'var(--color-primary)', fontWeight: 800 }}>{filteredAircraft.length}</span> Active Aircraft on this Time ({monthsList[selectedMonth]} {selectedYear})
        </div>
      </div>

      {/* 1. PER-AIRCRAFT GANTT CHART CARDS VIEW */}
      {layoutMode === 'cards' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.75rem' }}>
          {filteredAircraft.length === 0 ? (
            <div className="table-container" style={{ padding: '3rem', textAlign: 'center', color: 'var(--color-slate-500)' }}>
              <Plane size={40} style={{ opacity: 0.3, marginBottom: '0.75rem' }} />
              <div style={{ fontWeight: 700, fontSize: '1.05rem', color: 'var(--color-navy)' }}>No aircraft found matching filter criteria</div>
              <div style={{ fontSize: '0.85rem', marginTop: '0.25rem' }}>Try broadening your search term or operator filter.</div>
            </div>
          ) : (
            filteredAircraft.map((aircraft) => {
              const stats = getAircraftStats(aircraft.aircraftReg);
              const isAirbus = aircraft.manufacturer === 'Airbus';

              return (
                <div
                  key={aircraft.aircraftReg}
                  className="table-container"
                  style={{
                    padding: '1.25rem',
                    borderRadius: 'var(--radius-lg)',
                    border: '1px solid var(--color-slate-200)',
                    boxShadow: 'var(--shadow-sm)',
                    backgroundColor: '#ffffff',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '1rem'
                  }}
                >
                  {/* Aircraft Card Header with Status Selector */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', borderBottom: '1px solid var(--color-slate-100)', paddingBottom: '0.85rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem' }}>
                      <div
                        style={{
                          width: '72px',
                          height: '46px',
                          borderRadius: 'var(--radius-md)',
                          backgroundColor: '#0f172a',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          overflow: 'hidden',
                          border: '1px solid var(--color-slate-300)'
                        }}
                      >
                        {aircraft.imageUrl && !aircraft.imageUrl.startsWith('./assets/') ? (
                          <img
                            src={aircraft.imageUrl}
                            alt={`${aircraft.aircraftReg} ${aircraft.aircraftType}`}
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                            loading="lazy"
                          />
                        ) : (
                          <Plane size={22} style={{ color: isAirbus ? '#38bdf8' : '#818cf8', opacity: 0.9 }} />
                        )}
                      </div>

                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                          <span className="font-mono" style={{ fontSize: '1.2rem', fontWeight: 800, color: 'var(--color-navy)', letterSpacing: '0.02em' }}>
                            {aircraft.aircraftReg}
                          </span>
                          <span
                            style={{
                              padding: '0.15rem 0.5rem',
                              borderRadius: 'var(--radius-full)',
                              fontSize: '0.725rem',
                              fontWeight: 800,
                              backgroundColor: isAirbus ? '#e0f2fe' : '#e0e7ff',
                              color: isAirbus ? '#0369a1' : '#3730a3',
                              border: `1px solid ${isAirbus ? '#bae6fd' : '#c7d2fe'}`
                            }}
                          >
                            {aircraft.manufacturer} {aircraft.aircraftType}
                          </span>
                          <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--color-slate-600)' }}>
                            • {aircraft.operator}
                          </span>
                        </div>

                        <div style={{ fontSize: '0.775rem', color: 'var(--color-slate-500)', marginTop: '0.2rem', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                          <span>Total Scheduled Bookings: <strong>{stats.totalBookings}</strong></span>
                          <span>Assigned Hangar: <strong style={{ color: 'var(--color-primary)' }}>Bay {stats.currentHangar}</strong></span>
                        </div>
                      </div>
                    </div>

                    {/* STATUS SELECTOR & QUICK BUTTONS BESIDE AIRCRAFT */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', backgroundColor: '#f8fafc', padding: '0.35rem 0.65rem', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-slate-200)' }}>
                        <RefreshCw size={13} className="text-primary" />
                        <span style={{ fontSize: '0.75rem', fontWeight: 700, color: 'var(--color-navy)' }}>Update Status:</span>
                        <select
                          className="form-select"
                          style={{
                            fontSize: '0.775rem',
                            fontWeight: 800,
                            padding: '0.25rem 0.6rem',
                            borderRadius: 'var(--radius-sm)',
                            cursor: 'pointer',
                            backgroundColor: stats.status.includes('Progress') || stats.status.includes('Occupied') ? '#fef2f2' : stats.status === 'Completed' ? '#f0fdf4' : stats.status === 'Tentative' || stats.status === 'Pending Approval' ? '#faf5ff' : '#f0f9ff',
                            color: stats.status.includes('Progress') || stats.status.includes('Occupied') ? '#dc2626' : stats.status === 'Completed' ? '#16a34a' : stats.status === 'Tentative' || stats.status === 'Pending Approval' ? '#9333ea' : '#0284c7',
                            borderColor: stats.status.includes('Progress') || stats.status.includes('Occupied') ? '#fca5a5' : stats.status === 'Completed' ? '#86efac' : stats.status === 'Tentative' || stats.status === 'Pending Approval' ? '#d8b4fe' : '#7dd3fc'
                          }}
                          value={stats.status}
                          onChange={(e) => handleUpdateStatus(aircraft.aircraftReg, stats.activeBooking?.id, e.target.value)}
                        >
                          <option value="Scheduled">📅 Scheduled</option>
                          <option value="Maintenance In Progress">⚙️ In Progress</option>
                          <option value="Completed">✅ Completed</option>
                          <option value="Tentative">⏳ Tentative</option>
                        </select>
                      </div>

                      {/* Quick Status Buttons */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.25rem' }}>
                        <button
                          className="btn btn-secondary btn-sm"
                          style={{ fontSize: '0.675rem', padding: '0.2rem 0.45rem', fontWeight: 700, backgroundColor: stats.status === 'Scheduled' || stats.status === 'Reserved' ? '#0284c7' : '', color: stats.status === 'Scheduled' || stats.status === 'Reserved' ? '#fff' : '' }}
                          onClick={() => handleUpdateStatus(aircraft.aircraftReg, stats.activeBooking?.id, 'Scheduled')}
                          title="Set status to Scheduled"
                        >
                          Scheduled
                        </button>
                        <button
                          className="btn btn-secondary btn-sm"
                          style={{ fontSize: '0.675rem', padding: '0.2rem 0.45rem', fontWeight: 700, backgroundColor: stats.status.includes('Progress') ? '#dc2626' : '', color: stats.status.includes('Progress') ? '#fff' : '' }}
                          onClick={() => handleUpdateStatus(aircraft.aircraftReg, stats.activeBooking?.id, 'Maintenance In Progress')}
                          title="Set status to Maintenance In Progress"
                        >
                          In Progress
                        </button>
                        <button
                          className="btn btn-secondary btn-sm"
                          style={{ fontSize: '0.675rem', padding: '0.2rem 0.45rem', fontWeight: 700, backgroundColor: stats.status === 'Completed' ? '#16a34a' : '', color: stats.status === 'Completed' ? '#fff' : '' }}
                          onClick={() => handleUpdateStatus(aircraft.aircraftReg, stats.activeBooking?.id, 'Completed')}
                          title="Set status to Completed"
                        >
                          Completed
                        </button>
                        <button
                          className="btn btn-secondary btn-sm"
                          style={{ fontSize: '0.675rem', padding: '0.2rem 0.45rem', fontWeight: 700, backgroundColor: stats.status === 'Tentative' || stats.status === 'Pending Approval' ? '#9333ea' : '', color: stats.status === 'Tentative' || stats.status === 'Pending Approval' ? '#fff' : '' }}
                          onClick={() => handleUpdateStatus(aircraft.aircraftReg, stats.activeBooking?.id, 'Tentative')}
                          title="Set status to Tentative"
                        >
                          Tentative
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Dedicated Gantt Chart Track for this Aircraft */}
                  <div>
                    <div style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--color-navy)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.4rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <BarChart3 size={14} className="text-primary" />
                      <span>{aircraft.aircraftReg} Maintenance Gantt Chart — {timeGranularity === 'month' ? `${monthsList[selectedMonth]} ${selectedYear}` : timeGranularity === 'week' ? `Week of ${selectedDayDate}` : `Day ${selectedDayDate}`}</span>
                    </div>

                    {timeGranularity === 'day' ? (
                      <AircraftHourlyGanttTrack
                        aircraftReg={aircraft.aircraftReg}
                        dateStr={selectedDayDate}
                        bookings={bookings}
                        onViewDetail={onViewBookingDetail}
                      />
                    ) : (
                      <AircraftGanttTrack
                        aircraftReg={aircraft.aircraftReg}
                        daysList={daysList}
                        bookings={bookings}
                        onViewDetail={onViewBookingDetail}
                        isMonthView={timeGranularity === 'month'}
                        trackMinWidth={trackMinWidth}
                        onDateClick={onDateClick}
                      />
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* 2. ALL AIRCRAFT MASTER MATRIX GANTT VIEW */}
      {layoutMode === 'matrix' && (
        <div className="table-container" style={{ padding: '1rem' }}>
          <div className="section-header">
            <h3 className="section-title">
              <BarChart3 size={20} className="text-muted" />
              <span>Master Fleet Aircraft Matrix — {filteredAircraft.length} Aircraft Rows ({monthsList[selectedMonth]} {selectedYear})</span>
            </h3>
          </div>

          <div className="gantt-container">
            <div className="gantt-header">
              <div className="gantt-label-col" style={{ color: '#ffffff', backgroundColor: '#081b33', fontWeight: 800, fontSize: '0.85rem', width: '220px', minWidth: '220px' }}>
                Aircraft Reg & Status
              </div>
              <div className="gantt-timeline-header" style={{ minWidth: trackMinWidth }}>
                {daysList.map(d => (
                  <div 
                    key={d.iso} 
                    className="gantt-header-cell clickable"
                    onClick={() => onDateClick && onDateClick(d.iso)}
                    title={`Click to view all aircrafts and count on ${d.dayLabel || d.label}`}
                  >
                    <div style={{ fontWeight: 700, pointerEvents: 'none' }}>{d.dayLabel || d.label}</div>
                    <div className="font-mono text-sm" style={{ opacity: 0.8, fontSize: '0.675rem', pointerEvents: 'none' }}>{d.dateSub || ''}</div>
                  </div>
                ))}
              </div>
            </div>

            {filteredAircraft.map(aircraft => {
              const aReg = aircraft.aircraftReg;
              const stats = getAircraftStats(aReg);
              const rangeStartISO = daysList[0].iso;
              const rangeEndISO = daysList[daysList.length - 1].iso;

              const aircraftBookings = bookings.filter(b => {
                if (b.aircraftReg !== aReg) return false;
                const bStart = b.startDate.split('T')[0];
                const bEnd = b.endDate.split('T')[0];
                return bStart <= rangeEndISO && bEnd >= rangeStartISO;
              });

              return (
                <div key={aReg} className="gantt-row">
                  <div className="gantt-row-label font-mono" style={{ color: '#ffffff', backgroundColor: '#081b33', fontWeight: 800, fontSize: '0.8rem', width: '220px', minWidth: '220px', display: 'flex', flexDirection: 'column', alignItems: 'flex-start', justifyContent: 'center', gap: '0.2rem', padding: '0.4rem 0.6rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%' }}>
                      <span style={{ fontWeight: 800, color: '#38bdf8' }}>{aReg}</span>
                      <select
                        style={{
                          fontSize: '0.65rem',
                          fontWeight: 700,
                          padding: '0.1rem 0.3rem',
                          borderRadius: '3px',
                          backgroundColor: '#0f172a',
                          color: '#38bdf8',
                          border: '1px solid #334155',
                          cursor: 'pointer'
                        }}
                        value={stats.status}
                        onChange={(e) => handleUpdateStatus(aReg, stats.activeBooking?.id, e.target.value)}
                      >
                        <option value="Scheduled">Scheduled</option>
                        <option value="Maintenance In Progress">In Progress</option>
                        <option value="Completed">Completed</option>
                        <option value="Tentative">Tentative</option>
                      </select>
                    </div>
                    <div style={{ fontSize: '0.65rem', color: '#94a3b8', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '200px' }}>
                      {aircraft.operator} ({aircraft.aircraftType})
                    </div>
                  </div>

                  <div className="gantt-track" style={{ minWidth: trackMinWidth }}>
                    <div className="gantt-bg-grid">
                      {daysList.map(d => (
                        <div key={d.iso} className="gantt-bg-cell"></div>
                      ))}
                    </div>

                    {aircraftBookings.map(b => {
                      const totalCols = daysList.length;
                      const bStartDay = b.startDate.split('T')[0];
                      const bEndDay = b.endDate.split('T')[0];

                      let rawStartIdx = daysList.findIndex(d => d.iso === bStartDay);
                      let rawEndIdx = daysList.findIndex(d => d.iso === bEndDay);

                      let startOffset = rawStartIdx < 0 ? 0 : rawStartIdx;
                      let endOffset = rawEndIdx < 0 ? totalCols : rawEndIdx + 1;

                      const durationInDays = Math.max(0.1, endOffset - startOffset);
                      const leftPct = Math.max(0, (startOffset / totalCols) * 100);
                      const widthPct = Math.min(100 - leftPct, (durationInDays / totalCols) * 100);

                      const getBarGradient = (bk) => {
                        if (bk.status === 'Completed') return 'linear-gradient(135deg, #16a34a, #15803d)';
                        if (bk.status === 'Tentative' || bk.status === 'Pending Approval') return 'linear-gradient(135deg, #9333ea, #7e22ce)';
                        if (bk.status === 'Maintenance In Progress' || bk.status === 'Occupied') return 'linear-gradient(135deg, #ea580c, #c2410c)';
                        return bk.manufacturer === 'Airbus' ? 'linear-gradient(135deg, #0284c7, #0369a1)' : 'linear-gradient(135deg, #4f46e5, #3730a3)';
                      };

                      const hangarTag = formatHangarId(b.hangarId);

                      return (
                        <div
                          key={b.id}
                          className="gantt-bar"
                          style={{
                            left: `calc(${leftPct}% + 2px)`,
                            width: `calc(${Math.max(3.5, widthPct)}% - 4px)`,
                            background: getBarGradient(b)
                          }}
                          onClick={() => onViewBookingDetail(b)}
                          title={`${b.aircraftReg} (${b.operator})\nStatus: ${b.status || 'Scheduled'}\nHangar Bay: ${hangarTag}\nScope: ${b.maintenanceType}\nStay: ${b.startDate.replace('T', ' ')} ➔ ${b.endDate.replace('T', ' ')}\nClick for specs`}
                        >
                          <div className="gantt-text">
                            <div className="gantt-reg" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                              <span>Bay {hangarTag} • {b.maintenanceType}</span>
                              <span style={{ fontSize: '0.65rem', opacity: 0.9, fontWeight: 700 }}>{b.status || 'Scheduled'}</span>
                            </div>
                            <div className="gantt-sub">
                              {b.startDate.split('T')[0]} ➔ {b.endDate.split('T')[0]}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};

export default AircraftGanttView;

import React, { useState, useEffect, useMemo } from 'react';
import {
  Grid,
  Calendar,
  Layers,
  Plane,
  Building,
  RotateCcw,
  Sparkles,
  CheckCircle2,
  Trash2,
  Move,
  Maximize2,
  Minimize2,
  Plus,
  Eye,
  FileSpreadsheet,
  Download,
  Check,
  ChevronLeft,
  ChevronRight,
  Sliders,
  AlertCircle,
  Clock,
  Wrench,
  HelpCircle,
  Tv,
  ArrowRight,
  ParkingSquare,
  ShieldCheck,
  MapPin,
  Edit3
} from 'lucide-react';
import {
  HANGAR_LIST,
  APRON_LIST,
  ALL_FACILITY_SLOTS,
  TOTAL_HANGARS,
  TOTAL_APRON_SLOTS,
  TOTAL_FACILITY_SLOTS,
  formatHangarId,
  getBookings,
  updateBooking
} from '../services/bookingService';
import {
  getAircraftPhotoSync,
  fetchAircraftPhoto,
  normalizeAircraftReg
} from '../services/planespottersService';
import { HANGAR_CAPABILITIES } from '../services/allocationEngine';
import * as XLSX from 'xlsx';

const CurrentlyAllocatedBoard = ({ showToast, onViewBookingDetail, onEditBooking, triggerRefresh }) => {
  // 1. Date State (Defaulting to 25-Oct-2026 as requested by user)
  const [selectedDate, setSelectedDate] = useState('2026-10-25');
  const [presentationMode, setPresentationMode] = useState(false);
  const [filterQuery, setFilterQuery] = useState('');
  const [draggedAircraft, setDraggedAircraft] = useState(null);
  const [activeModalSlot, setActiveModalSlot] = useState(null); // For manual click-to-place modal
  const [activeTabFilter, setActiveTabFilter] = useState('ALL'); // 'ALL' | 'HANGAR' | 'APRON'

  // 12 Hangar Bays + 10 Apron Parking Slots map: { '1A': obj | null, 'AP-01': obj | null, ... }
  const [bayAllocations, setBayAllocations] = useState(() => {
    const initial = {};
    ALL_FACILITY_SLOTS.forEach(s => { initial[s] = null; });
    return initial;
  });

  const allBookings = getBookings();

  // Selected date ISO comparison
  const selectedDateObj = useMemo(() => {
    const d = new Date(`${selectedDate}T12:00:00.000Z`);
    return isNaN(d.getTime()) ? new Date() : d;
  }, [selectedDate]);

  // All Candidate Aircraft relevant around selected date or in database
  const candidateAircraftList = useMemo(() => {
    const sDateStr = selectedDate;

    return [...allBookings].sort((a, b) => {
      const aStart = a.startDate.split('T')[0];
      const aEnd = a.endDate.split('T')[0];
      const bStart = b.startDate.split('T')[0];
      const bEnd = b.endDate.split('T')[0];

      const aActive = sDateStr >= aStart && sDateStr <= aEnd;
      const bActive = sDateStr >= bStart && sDateStr <= bEnd;

      if (aActive && !bActive) return -1;
      if (!aActive && bActive) return 1;
      return new Date(a.startDate).getTime() - new Date(b.startDate).getTime();
    });
  }, [allBookings, selectedDate]);

  // Filtered candidate list for search
  const filteredCandidates = useMemo(() => {
    if (!filterQuery) return candidateAircraftList;
    const q = filterQuery.toLowerCase();
    return candidateAircraftList.filter(ac =>
      ac.aircraftReg.toLowerCase().includes(q) ||
      (ac.operator || '').toLowerCase().includes(q) ||
      (ac.manufacturer || '').toLowerCase().includes(q) ||
      (ac.aircraftType || '').toLowerCase().includes(q) ||
      (ac.maintenanceType || '').toLowerCase().includes(q)
    );
  }, [candidateAircraftList, filterQuery]);

  // Check if an aircraft is currently docked in any bay or apron slot
  const getDockedBayForAircraft = (aircraftId) => {
    for (const [slot, ac] of Object.entries(bayAllocations)) {
      if (ac && ac.id === aircraftId) return slot;
    }
    return null;
  };

  // 1. Leave All Slots Empty (User's main requested feature - clears all 12 bays & 10 apron slots)
  const handleEmptyAllBays = () => {
    const emptyMap = {};
    ALL_FACILITY_SLOTS.forEach(s => { emptyMap[s] = null; });
    setBayAllocations(emptyMap);
    showToast('Cleared all 12 hangar bays and 10 apron parking slots. Canvas is ready for manual arrangement.', 'info');
  };

  // 2. Auto-populate bays & aprons from scheduled database bookings for selected date
  // 2. Auto-populate bays & aprons from scheduled database bookings for selected date (enforcing 6 Boeing & 6 Airbus limits)
  const handleAutoPopulateForDate = () => {
    const newAllocations = {};
    ALL_FACILITY_SLOTS.forEach(s => { newAllocations[s] = null; });

    const targetIso = selectedDate;
    const activeForDate = allBookings.filter(b => {
      if (b.status === 'Cancelled' || b.status === 'Pending Approval') return false;
      const bStart = b.startDate.split('T')[0];
      const bEnd = b.endDate.split('T')[0];
      return targetIso >= bStart && targetIso <= bEnd;
    });

    let loadedBoeing = 0;
    let loadedAirbus = 0;

    activeForDate.forEach((b) => {
      const isBoeing = (b.manufacturer === 'Boeing' || b.ac === 'Boeing');
      const isAirbus = (b.manufacturer === 'Airbus' || b.ac === 'Airbus');

      if (isBoeing && loadedBoeing >= 6) return;
      if (isAirbus && loadedAirbus >= 6) return;

      const slotCode = formatHangarId(b.hangarId);
      if (ALL_FACILITY_SLOTS.includes(slotCode) && !newAllocations[slotCode]) {
        newAllocations[slotCode] = b;
        if (isBoeing) loadedBoeing++;
        if (isAirbus) loadedAirbus++;
      } else {
        // First try finding an open hangar bay, then an open apron slot
        const nextHangar = HANGAR_LIST.find(h => !newAllocations[h]);
        if (nextHangar) {
          newAllocations[nextHangar] = b;
          if (isBoeing) loadedBoeing++;
          if (isAirbus) loadedAirbus++;
        } else {
          const nextApron = APRON_LIST.find(a => !newAllocations[a]);
          if (nextApron) {
            newAllocations[nextApron] = b;
            if (isBoeing) loadedBoeing++;
            if (isAirbus) loadedAirbus++;
          }
        }
      }
    });

    setBayAllocations(newAllocations);
    showToast(`Loaded scheduled aircraft for ${formatDisplayDate(selectedDate)} (Capped at strict limits: Max 6 Boeing & Max 6 Airbus).`, 'success');
  };

  // 3. Place specific aircraft into a specific hangar bay or apron slot (Strict 6 Boeing & 6 Airbus limit)
  const handleAssignAircraftToBay = (slotCode, aircraft) => {
    const isBoeing = (aircraft.manufacturer === 'Boeing' || aircraft.ac === 'Boeing');
    const isAirbus = (aircraft.manufacturer === 'Airbus' || aircraft.ac === 'Airbus');

    // Count currently placed Boeing / Airbus on the board (excluding if this aircraft is currently occupying another slot and just moving)
    const currentPlacedBoeing = Object.entries(bayAllocations)
      .filter(([s, ac]) => ac && ac.id !== aircraft.id && (ac.manufacturer === 'Boeing' || ac.ac === 'Boeing')).length;
    const currentPlacedAirbus = Object.entries(bayAllocations)
      .filter(([s, ac]) => ac && ac.id !== aircraft.id && (ac.manufacturer === 'Airbus' || ac.ac === 'Airbus')).length;

    if (isBoeing && currentPlacedBoeing >= 6) {
      showToast('Capacity Limit Reached: Maximum 6 Boeing aircraft allowed simultaneously (Currently 6 Boeing on ground). Cannot place another Boeing.', 'error');
      return;
    }

    if (isAirbus && currentPlacedAirbus >= 6) {
      showToast('Capacity Limit Reached: Maximum 6 Airbus aircraft allowed simultaneously (Currently 6 Airbus on ground). Cannot place another Airbus.', 'error');
      return;
    }

    setBayAllocations(prev => {
      const updated = { ...prev };
      // If aircraft was already in another slot, remove it from that slot
      for (const [s, ac] of Object.entries(updated)) {
        if (ac && ac.id === aircraft.id) {
          updated[s] = null;
        }
      }
      updated[slotCode] = aircraft;
      return updated;
    });

    const isApron = APRON_LIST.includes(slotCode);
    showToast(`Assigned ${aircraft.aircraftReg} (${aircraft.manufacturer}) to ${isApron ? 'Apron Stand ' + slotCode : 'Hangar Bay ' + slotCode}`, 'success');
    setActiveModalSlot(null);
  };

  // 4. Undock/Remove an aircraft from a slot
  const handleUndockBay = (slotCode) => {
    setBayAllocations(prev => ({ ...prev, [slotCode]: null }));
  };

  // Drag and Drop Handlers
  const handleDragStart = (e, aircraft) => {
    setDraggedAircraft(aircraft);
    e.dataTransfer.setData('text/plain', aircraft.id);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
  };

  const handleDropOnBay = (e, slotCode) => {
    e.preventDefault();
    if (draggedAircraft) {
      handleAssignAircraftToBay(slotCode, draggedAircraft);
      setDraggedAircraft(null);
    }
  };

  // Quick Date presets
  const datePresets = [
    { label: '25 Oct (Presentation)', date: '2026-10-25' },
    { label: '29 Jul (Today)', date: '2026-07-29' },
    { label: '24 Jul (A380 Peak)', date: '2026-07-24' },
    { label: '01 Oct 2026', date: '2026-10-01' },
    { label: '15 Nov 2026', date: '2026-11-15' }
  ];

  const navigateDate = (days) => {
    const d = new Date(`${selectedDate}T12:00:00.000Z`);
    d.setDate(d.getDate() + days);
    setSelectedDate(d.toISOString().split('T')[0]);
  };

  // Save current arrangement to database
  const handleSaveArrangement = async () => {
    try {
      const promises = Object.entries(bayAllocations)
        .filter(([slot, ac]) => ac !== null)
        .map(([slot, ac]) => updateBooking(ac.id, { ...ac, hangarId: formatHangarId(slot) }));

      await Promise.all(promises);
      showToast('Custom hangar & apron presentation arrangement saved successfully!', 'success');
      if (triggerRefresh) triggerRefresh();
    } catch (err) {
      showToast('Failed to persist arrangement to database.', 'error');
    }
  };

  // Export current arrangement as Excel
  const handleExportArrangement = () => {
    const rows = ALL_FACILITY_SLOTS.map((slotCode) => {
      const ac = bayAllocations[slotCode];
      const isApron = APRON_LIST.includes(slotCode);
      const complex = isApron
        ? 'Apron Parking Ramp'
        : slotCode.startsWith('1')
        ? 'Hangar 1 Complex'
        : slotCode.startsWith('2')
        ? 'Hangar 2 Complex'
        : slotCode.startsWith('3')
        ? 'Hangar 3 Complex'
        : 'Hangar 4 Complex';

      return {
        'Slot ID': slotCode,
        'Type': isApron ? 'Apron Parking Stand' : 'Hangar Maintenance Bay',
        'Complex': complex,
        'Occupancy Status': ac ? 'OCCUPIED' : 'FREE / EMPTY',
        'Aircraft Reg': ac ? ac.aircraftReg : 'N/A',
        'Airline / Operator': ac ? ac.operator || ac.customer : 'N/A',
        'A/C Type': ac ? ac.aircraftType : 'N/A',
        'Maintenance Scope': ac ? ac.maintenanceType : 'N/A',
        'Scheduled Dates': ac ? `${ac.startDate.split('T')[0]} to ${ac.endDate.split('T')[0]}` : 'N/A',
        'Presentation Date': selectedDate
      };
    });

    const worksheet = XLSX.utils.json_to_sheet(rows);
    worksheet['!cols'] = [
      { wch: 12 }, { wch: 22 }, { wch: 20 }, { wch: 16 }, { wch: 16 },
      { wch: 22 }, { wch: 16 }, { wch: 18 }, { wch: 24 }, { wch: 16 }
    ];

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, 'FacilityAllocation');
    XLSX.writeFile(workbook, `GMR_Hangar_Apron_Allocation_${selectedDate}.xlsx`);
    showToast(`Exported facility allocation for ${selectedDate} to Excel!`, 'success');
  };

  const formatDisplayDate = (dStr) => {
    if (!dStr) return '';
    const d = new Date(dStr);
    if (isNaN(d.getTime())) return dStr;
    return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
  };

  // Telemetry counts
  const hangarAllocations = Object.entries(bayAllocations).filter(([s]) => HANGAR_LIST.includes(s));
  const apronAllocations = Object.entries(bayAllocations).filter(([s]) => APRON_LIST.includes(s));

  const occupiedHangars = hangarAllocations.filter(([, ac]) => ac !== null).length;
  const freeHangars = TOTAL_HANGARS - occupiedHangars;

  const occupiedApron = apronAllocations.filter(([, ac]) => ac !== null).length;
  const freeApron = TOTAL_APRON_SLOTS - occupiedApron;

  const totalOccupied = occupiedHangars + occupiedApron;
  const airbusCount = Object.values(bayAllocations).filter(ac => ac && (ac.manufacturer === 'Airbus' || ac.ac === 'Airbus')).length;
  const boeingCount = Object.values(bayAllocations).filter(ac => ac && (ac.manufacturer === 'Boeing' || ac.ac === 'Boeing')).length;

  return (
    <div className={`allocation-board-container ${presentationMode ? 'presentation-mode' : ''}`} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      
      {/* 1. Header Control Bar */}
      <div
        style={{
          backgroundColor: '#081b33',
          color: '#ffffff',
          borderRadius: 'var(--radius-lg)',
          padding: '1.25rem 1.5rem',
          border: '1px solid rgba(56, 189, 248, 0.25)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '1rem',
          boxShadow: '0 4px 20px rgba(8, 27, 51, 0.4)'
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.35rem', flexWrap: 'wrap' }}>
            <span style={{ backgroundColor: '#0284c7', color: '#ffffff', padding: '0.15rem 0.6rem', borderRadius: 'var(--radius-full)', fontSize: '0.725rem', fontWeight: 800 }}>
              GMR MRO PRESENTATION DECK
            </span>
            <span style={{ fontSize: '0.8rem', color: '#38bdf8', fontWeight: 700 }}>
              • {TOTAL_HANGARS} Hangar Bays &bull; {TOTAL_APRON_SLOTS} Apron Parking Slots ({TOTAL_FACILITY_SLOTS} Total Slots)
            </span>
          </div>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.4rem', fontWeight: 900, margin: 0, color: '#ffffff' }}>
            Currently Allocated Hangar & Apron Deck — {formatDisplayDate(selectedDate)}
          </h2>
          <p style={{ fontSize: '0.825rem', color: '#94a3b8', margin: '0.2rem 0 0 0' }}>
            Select any date (e.g. 25 Oct), start with empty slots, and drag or place aircraft across {TOTAL_HANGARS} Hangars and {TOTAL_APRON_SLOTS} Apron Stands for briefings.
          </p>
        </div>

        {/* Date Selector & Presets */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          <button className="btn btn-secondary btn-sm" onClick={() => navigateDate(-1)} title="Previous Day">
            <ChevronLeft size={16} />
          </button>

          <input
            type="date"
            className="form-input font-mono"
            style={{ width: '155px', fontWeight: 800, padding: '0.45rem 0.65rem', backgroundColor: '#0f294a', color: '#ffffff', border: '1.5px solid #0284c7' }}
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
          />

          <button className="btn btn-secondary btn-sm" onClick={() => navigateDate(1)} title="Next Day">
            <ChevronRight size={16} />
          </button>

          {/* Quick Presets */}
          <div style={{ display: 'flex', gap: '0.35rem', marginLeft: '0.5rem', flexWrap: 'wrap' }}>
            {datePresets.map(p => (
              <button
                key={p.date}
                className={`btn btn-sm ${selectedDate === p.date ? 'btn-primary' : 'btn-outline'}`}
                style={{
                  fontSize: '0.75rem',
                  padding: '0.35rem 0.65rem',
                  fontWeight: 700,
                  backgroundColor: selectedDate === p.date ? '#0284c7' : 'rgba(255, 255, 255, 0.08)',
                  borderColor: selectedDate === p.date ? '#38bdf8' : 'rgba(255, 255, 255, 0.2)',
                  color: '#ffffff'
                }}
                onClick={() => setSelectedDate(p.date)}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* 2. Action Toolbar & Telemetry Counter Strip */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '1rem',
          backgroundColor: '#ffffff',
          borderRadius: 'var(--radius-lg)',
          padding: '0.85rem 1.25rem',
          border: '1px solid var(--color-slate-200)',
          boxShadow: 'var(--shadow-sm)'
        }}
      >
        {/* Buttons: Empty Slots vs Auto Populate */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
          {/* Main User Feature: Leave 12 Hangar Slots & 10 Aprons Empty */}
          <button
            className="btn btn-outline"
            onClick={handleEmptyAllBays}
            style={{
              fontWeight: 800,
              color: '#b91c1c',
              borderColor: '#fca5a5',
              backgroundColor: '#fef2f2',
              display: 'flex',
              alignItems: 'center',
              gap: '0.4rem'
            }}
            title="Clears all 12 Hangar Bays and 10 Apron Parking Stands for a clean presentation canvas"
          >
            <RotateCcw size={16} />
            <span>Leave All 22 Slots Empty (Manual Canvas)</span>
          </button>

          {/* Auto-load from scheduled bookings */}
          <button
            className="btn btn-secondary"
            onClick={handleAutoPopulateForDate}
            style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.4rem' }}
          >
            <Sparkles size={16} style={{ color: '#0284c7' }} />
            <span>Auto-Load {formatDisplayDate(selectedDate)} Schedule</span>
          </button>

          <button
            className="btn btn-outline"
            onClick={handleSaveArrangement}
            style={{ fontWeight: 700, borderColor: '#a7f3d0', color: '#047857', backgroundColor: '#ecfdf5' }}
          >
            <Check size={16} />
            <span>Save Custom Arrangement</span>
          </button>

          <button
            className="btn btn-outline"
            onClick={handleExportArrangement}
            style={{ fontWeight: 700 }}
          >
            <FileSpreadsheet size={16} style={{ color: '#059669' }} />
            <span>Export to Excel</span>
          </button>
        </div>

        {/* Live Presentation Telemetry */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
          <div style={{ padding: '0.35rem 0.65rem', backgroundColor: '#f0f9ff', border: '1px solid #bae6fd', borderRadius: 'var(--radius-md)', fontSize: '0.775rem', fontWeight: 800, color: 'var(--color-navy)' }}>
            Hangars: <span style={{ color: '#0284c7' }}>{occupiedHangars}</span> / 12 ({freeHangars} Free)
          </div>

          <div style={{ padding: '0.35rem 0.65rem', backgroundColor: '#fffbeb', border: '1px solid #fde68a', borderRadius: 'var(--radius-md)', fontSize: '0.775rem', fontWeight: 800, color: '#92400e' }}>
            Apron Parking: <span style={{ color: '#d97706' }}>{occupiedApron}</span> / 10 ({freeApron} Free)
          </div>

          <div style={{ padding: '0.35rem 0.65rem', backgroundColor: '#ecfdf5', border: '1px solid #a7f3d0', borderRadius: 'var(--radius-md)', fontSize: '0.775rem', fontWeight: 800, color: '#047857' }}>
            Total Ground: {totalOccupied} / 22
          </div>

          {/* Strict Limits: 6 Airbus & 6 Boeing */}
          <div style={{
            padding: '0.35rem 0.65rem',
            backgroundColor: airbusCount >= 6 ? '#fef2f2' : '#f0f9ff',
            border: airbusCount >= 6 ? '1.5px solid #f87171' : '1px solid #bae6fd',
            borderRadius: 'var(--radius-md)',
            fontSize: '0.775rem',
            fontWeight: 800,
            color: airbusCount >= 6 ? '#b91c1c' : '#0369a1'
          }}>
            Airbus: {airbusCount} / 6 Max {airbusCount >= 6 ? '⚠️ (FULL)' : ''}
          </div>

          <div style={{
            padding: '0.35rem 0.65rem',
            backgroundColor: boeingCount >= 6 ? '#fef2f2' : '#f8fafc',
            border: boeingCount >= 6 ? '1.5px solid #f87171' : '1px solid #cbd5e1',
            borderRadius: 'var(--radius-md)',
            fontSize: '0.775rem',
            fontWeight: 800,
            color: boeingCount >= 6 ? '#b91c1c' : '#1e293b'
          }}>
            Boeing: {boeingCount} / 6 Max {boeingCount >= 6 ? '⚠️ (FULL)' : ''}
          </div>

          <button
            className="btn btn-secondary btn-sm"
            onClick={() => setPresentationMode(prev => !prev)}
            title="Toggle Presentation Mode (Clean View)"
            style={{ fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.35rem' }}
          >
            <Tv size={15} />
            <span>{presentationMode ? 'Exit Fullscreen' : 'Presentation View'}</span>
          </button>
        </div>
      </div>

      {/* 3. Main Workspace: Candidate Aircraft Deck + 12 Hangar Bays & 10 Apron Slots Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: presentationMode ? '1fr' : '320px 1fr', gap: '1.25rem', alignItems: 'start' }}>
        
        {/* Candidate Aircraft Drawer (Hidden in presentation mode for ultra clean view) */}
        {!presentationMode && (
          <div
            className="table-container"
            style={{
              padding: '1.25rem',
              backgroundColor: '#ffffff',
              borderRadius: 'var(--radius-lg)',
              display: 'flex',
              flexDirection: 'column',
              gap: '0.85rem',
              maxHeight: 'calc(100vh - 220px)',
              overflowY: 'auto'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                <Plane size={18} className="text-primary" />
                <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1rem', fontWeight: 800, color: 'var(--color-navy)', margin: 0 }}>
                  Aircraft Fleet Pool
                </h3>
              </div>
              <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#0284c7' }}>
                {filteredCandidates.length} Available
              </span>
            </div>

            <p style={{ fontSize: '0.75rem', color: '#64748b', margin: 0 }}>
              Drag an aircraft card to any of the <strong>12 Hangar Bays</strong> or <strong>10 Apron Stands</strong> (Strict Capacity: Max 6 Boeing & Max 6 Airbus simultaneously).
            </p>

            {/* Search filter */}
            <input
              type="text"
              className="form-input"
              style={{ fontSize: '0.8rem', padding: '0.4rem 0.65rem' }}
              placeholder="Filter by Reg, Airline, Type..."
              value={filterQuery}
              onChange={(e) => setFilterQuery(e.target.value)}
            />

            {/* Candidate List */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', marginTop: '0.25rem' }}>
              {filteredCandidates.map(ac => {
                const dockedSlot = getDockedBayForAircraft(ac.id);
                const isDocked = !!dockedSlot;
                const isApron = isDocked && APRON_LIST.includes(dockedSlot);
                const sDate = ac.startDate.split('T')[0];
                const eDate = ac.endDate.split('T')[0];
                const isActiveOnDate = selectedDate >= sDate && selectedDate <= eDate;
                const isAcBoeing = (ac.manufacturer === 'Boeing' || ac.ac === 'Boeing');
                const isAcAirbus = (ac.manufacturer === 'Airbus' || ac.ac === 'Airbus');
                const isCapacityBlocked = !isDocked && ((isAcBoeing && boeingCount >= 6) || (isAcAirbus && airbusCount >= 6));

                return (
                  <div
                    key={ac.id}
                    draggable={!isCapacityBlocked}
                    onDragStart={(e) => handleDragStart(e, ac)}
                    style={{
                      padding: '0.75rem',
                      borderRadius: 'var(--radius-md)',
                      border: isDocked
                        ? '1.5px solid #0284c7'
                        : isCapacityBlocked ? '1px dashed #fca5a5' : '1px solid var(--color-slate-200)',
                      backgroundColor: isDocked
                        ? '#f0f9ff'
                        : isCapacityBlocked ? '#fef2f2' : '#ffffff',
                      cursor: isCapacityBlocked ? 'not-allowed' : 'grab',
                      transition: 'all 0.15s ease',
                      boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
                      opacity: isCapacityBlocked ? 0.75 : 1
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.35rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                        <span className="reg-tag" style={{ fontSize: '0.825rem', padding: '0.15rem 0.5rem' }}>
                          {ac.aircraftReg}
                        </span>
                        <span className={`type-chip ${isAcBoeing ? 'boeing' : 'airbus'}`} style={{ fontSize: '0.65rem', padding: '0.05rem 0.35rem' }}>
                          {ac.manufacturer}
                        </span>
                      </div>

                      {isDocked ? (
                        <span style={{ backgroundColor: isApron ? '#fef3c7' : '#e0f2fe', color: isApron ? '#b45309' : '#0369a1', padding: '0.15rem 0.5rem', borderRadius: 'var(--radius-full)', fontSize: '0.65rem', fontWeight: 800, border: `1px solid ${isApron ? '#fde68a' : '#bae6fd'}` }}>
                          {isApron ? `Stand ${dockedSlot}` : `Bay ${dockedSlot}`}
                        </span>
                      ) : isCapacityBlocked ? (
                        <span style={{ backgroundColor: '#fee2e2', color: '#b91c1c', padding: '0.15rem 0.5rem', borderRadius: 'var(--radius-full)', fontSize: '0.65rem', fontWeight: 800, border: '1px solid #fca5a5' }}>
                          Limit (6/6 Max)
                        </span>
                      ) : isActiveOnDate ? (
                        <span style={{ backgroundColor: '#ecfdf5', color: '#059669', padding: '0.15rem 0.5rem', borderRadius: 'var(--radius-full)', fontSize: '0.65rem', fontWeight: 800, border: '1px solid #a7f3d0' }}>
                          Active On Date
                        </span>
                      ) : null}
                    </div>

                    {/* Operator & Model */}
                    <div style={{ fontWeight: 700, fontSize: '0.8rem', color: 'var(--color-navy)' }}>
                      {ac.operator || ac.customer}
                    </div>
                    <div style={{ fontSize: '0.725rem', color: '#64748b' }}>
                      {ac.manufacturer} {ac.aircraftType} • <strong style={{ color: '#0284c7' }}>{ac.maintenanceType || ac.check}</strong> ({ac.tatDays || ac.tat}d)
                    </div>

                    <div className="font-mono" style={{ fontSize: '0.68rem', color: '#94a3b8', marginTop: '0.25rem' }}>
                      {formatDisplayDate(sDate)} ➔ {formatDisplayDate(eDate)}
                    </div>

                    {/* Quick Dock Dropdown */}
                    <div style={{ marginTop: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <select
                        className="form-select"
                        style={{ fontSize: '0.7rem', padding: '0.2rem 0.4rem', height: '26px' }}
                        value={dockedSlot || ''}
                        onChange={(e) => {
                          if (e.target.value) {
                            handleAssignAircraftToBay(e.target.value, ac);
                          } else if (dockedSlot) {
                            handleUndockBay(dockedSlot);
                          }
                        }}
                      >
                        <option value="">-- Quick Place in Slot --</option>
                        <optgroup label="🏢 Hangar Bays (1A–2F)">
                          {HANGAR_LIST.map(h => (
                            <option key={h} value={h}>
                              Hangar Bay {h} {bayAllocations[h] ? `(Occupied: ${bayAllocations[h].aircraftReg})` : '(Free)'}
                            </option>
                          ))}
                        </optgroup>
                        <optgroup label="🅿️ Apron Parking Stands (AP-01–AP-10)">
                          {APRON_LIST.map(a => (
                            <option key={a} value={a}>
                              Apron Stand {a} {bayAllocations[a] ? `(Occupied: ${bayAllocations[a].aircraftReg})` : '(Free)'}
                            </option>
                          ))}
                        </optgroup>
                      </select>

                      <button
                        className="btn btn-secondary btn-sm"
                        style={{ padding: '0.15rem 0.4rem', fontSize: '0.65rem' }}
                        onClick={() => (onEditBooking ? onEditBooking(ac) : onViewBookingDetail(ac))}
                        title="Edit TAT"
                      >
                        <Edit3 size={12} />
                      </button>
                      <button
                        className="btn btn-secondary btn-sm"
                        style={{ padding: '0.15rem 0.4rem', fontSize: '0.65rem' }}
                        onClick={() => onViewBookingDetail(ac)}
                        title="View Specs"
                      >
                        <Eye size={12} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* 4. 12 Hangar Bays & 10 Apron Slots Grid */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
          
          {/* Hangar 1 Complex (Bays 1A through 1F) */}
          <div className="table-container" style={{ padding: '1.25rem', backgroundColor: '#ffffff', borderRadius: 'var(--radius-lg)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', borderBottom: '1px solid var(--color-slate-100)', paddingBottom: '0.5rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <div style={{ width: '12px', height: '12px', backgroundColor: '#0284c7', borderRadius: '50%' }} />
                <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1.15rem', fontWeight: 900, color: 'var(--color-navy)', margin: 0 }}>
                  Hangar 1 Complex — Bays 1A, 1B, 1C, 1D, 1E, 1F
                </h3>
              </div>
              <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#0369a1' }}>
                Narrowbody & Heavy Maintenance Center (6 Bays)
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
              {['1A', '1B', '1C', '1D', '1E', '1F'].map((hCode) => renderBaySlot(hCode))}
            </div>
          </div>

          {/* Hangar 2 Complex (Bays 2A, 2B, 2C, 2E, 2F) */}
          <div className="table-container" style={{ padding: '1.25rem', backgroundColor: '#ffffff', borderRadius: 'var(--radius-lg)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', borderBottom: '1px solid var(--color-slate-100)', paddingBottom: '0.5rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <div style={{ width: '12px', height: '12px', backgroundColor: '#4f46e5', borderRadius: '50%' }} />
                <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1.15rem', fontWeight: 900, color: 'var(--color-navy)', margin: 0 }}>
                  Hangar 2 Complex — Bays 2A, 2B, 2C, 2E, 2F
                </h3>
              </div>
              <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#4338ca' }}>
                Widebody (A380/A350/B777/B787) & Advanced Paint Facility (5 Bays)
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
              {['2A', '2B', '2C', '2E', '2F'].map((hCode) => renderBaySlot(hCode))}
            </div>
          </div>

          {/* Hangar 3 & Hangar 4 */}
          <div className="table-container" style={{ padding: '1.25rem', backgroundColor: '#ffffff', borderRadius: 'var(--radius-lg)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', borderBottom: '1px solid var(--color-slate-100)', paddingBottom: '0.5rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <div style={{ width: '12px', height: '12px', backgroundColor: '#0d9488', borderRadius: '50%' }} />
                <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1.15rem', fontWeight: 900, color: 'var(--color-navy)', margin: 0 }}>
                  Hangar 3 & Hangar 4
                </h3>
              </div>
              <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#0f766e' }}>
                Dedicated Maintenance Hangars (Hangar 3 & Hangar 4)
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
              {['3', '4'].map((hCode) => renderBaySlot(hCode))}
            </div>
          </div>

          {/* Apron Parking Area (Stands AP-01 through AP-10) */}
          <div
            className="table-container"
            style={{
              padding: '1.25rem',
              backgroundColor: '#f8fafc',
              borderRadius: 'var(--radius-lg)',
              border: '2px solid #e2e8f0'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem', borderBottom: '1px solid #cbd5e1', paddingBottom: '0.5rem', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <div style={{ width: '12px', height: '12px', backgroundColor: '#f59e0b', borderRadius: '50%' }} />
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  <ParkingSquare size={20} style={{ color: '#d97706' }} />
                  <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1.15rem', fontWeight: 900, color: 'var(--color-navy)', margin: 0 }}>
                    Apron Parking Area — Stands AP-01 to AP-10
                  </h3>
                </div>
              </div>
              <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#b45309', backgroundColor: '#fef3c7', padding: '0.2rem 0.6rem', borderRadius: 'var(--radius-full)', border: '1px solid #fde68a' }}>
                Tarmac Ramp, Pre-Docking & Post-Maintenance Parking (10 Stands)
              </span>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
              {APRON_LIST.map((apCode) => renderBaySlot(apCode))}
            </div>
          </div>

        </div>
      </div>

      {/* Modal: Click-to-Place Aircraft into Slot */}
      {activeModalSlot && (
        <div className="modal-overlay" onClick={() => setActiveModalSlot(null)}>
          <div
            className="modal-content"
            style={{ maxWidth: '540px', maxHeight: '80vh', display: 'flex', flexDirection: 'column' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                {APRON_LIST.includes(activeModalSlot) ? (
                  <ParkingSquare size={20} style={{ color: '#d97706' }} />
                ) : (
                  <Building size={20} className="text-primary" />
                )}
                <h3 className="modal-title">
                  Select Aircraft to Dock in {APRON_LIST.includes(activeModalSlot) ? `Apron Stand ${activeModalSlot}` : `Hangar Bay ${activeModalSlot}`}
                </h3>
              </div>
              <button className="close-btn" onClick={() => setActiveModalSlot(null)}>✕</button>
            </div>

            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', overflowY: 'auto', flex: 1 }}>
              <p style={{ fontSize: '0.8rem', color: '#64748b' }}>
                Choose an aircraft from the candidate fleet for <strong>{formatDisplayDate(selectedDate)}</strong>:
              </p>

              {candidateAircraftList.map(ac => (
                <div
                  key={ac.id}
                  onClick={() => handleAssignAircraftToBay(activeModalSlot, ac)}
                  style={{
                    padding: '0.75rem',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--color-slate-200)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    cursor: 'pointer',
                    backgroundColor: '#ffffff',
                    transition: 'all 0.15s ease'
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.backgroundColor = '#f0f9ff'}
                  onMouseLeave={(e) => e.currentTarget.style.backgroundColor = '#ffffff'}
                >
                  <div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <span className="reg-tag">{ac.aircraftReg}</span>
                      <span style={{ fontWeight: 800, color: 'var(--color-navy)', fontSize: '0.85rem' }}>{ac.operator || ac.customer}</span>
                    </div>
                    <div style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.2rem' }}>
                      {ac.manufacturer} {ac.aircraftType} • {ac.maintenanceType} ({ac.tatDays || ac.tat} Days)
                    </div>
                  </div>

                  <button className="btn btn-primary btn-sm" style={{ fontWeight: 800, fontSize: '0.75rem' }}>
                    Place in {activeModalSlot}
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

    </div>
  );

  // Helper to render individual slot (12 Hangar Bays + 10 Apron Parking Stands)
  function renderBaySlot(slotCode) {
    const ac = bayAllocations[slotCode];
    const isApron = APRON_LIST.includes(slotCode);
    const cap = !isApron ? (HANGAR_CAPABILITIES[slotCode] || {}) : {};
    const photo = ac ? getAircraftPhotoSync(ac.aircraftReg) : null;

    return (
      <div
        key={slotCode}
        onDragOver={handleDragOver}
        onDrop={(e) => handleDropOnBay(e, slotCode)}
        style={{
          borderRadius: 'var(--radius-lg)',
          border: ac
            ? isApron ? '2px solid #f59e0b' : '2px solid #0284c7'
            : isApron ? '2px dashed #cbd5e1' : '2px dashed #cbd5e1',
          backgroundColor: ac
            ? '#ffffff'
            : isApron ? '#f1f5f9' : '#f8fafc',
          boxShadow: ac
            ? isApron ? '0 4px 16px rgba(245, 158, 11, 0.15)' : '0 4px 16px rgba(2, 132, 199, 0.12)'
            : 'none',
          padding: '1rem',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          minHeight: '210px',
          transition: 'all 0.2s ease',
          position: 'relative'
        }}
      >
        {/* Slot Header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--color-slate-100)', paddingBottom: '0.5rem', marginBottom: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span
              style={{
                backgroundColor: isApron ? '#1e293b' : '#081b33',
                color: isApron ? '#fbbf24' : '#38bdf8',
                padding: '0.2rem 0.6rem',
                borderRadius: 'var(--radius-sm)',
                fontWeight: 900,
                fontSize: '0.875rem',
                fontFamily: 'var(--font-mono)',
                display: 'flex',
                alignItems: 'center',
                gap: '0.3rem'
              }}
            >
              {isApron ? <ParkingSquare size={13} style={{ color: '#fbbf24' }} /> : null}
              {isApron ? `Stand ${slotCode}` : `Bay ${slotCode}`}
            </span>
            {cap.widebody && (
              <span className="type-chip" style={{ fontSize: '0.6rem', backgroundColor: '#e0e7ff', color: '#4338ca', borderColor: '#c7d2fe' }}>
                Widebody
              </span>
            )}
            {isApron && (
              <span className="type-chip" style={{ fontSize: '0.6rem', backgroundColor: '#fef3c7', color: '#b45309', borderColor: '#fde68a' }}>
                Tarmac
              </span>
            )}
          </div>

          <span
            style={{
              padding: '0.15rem 0.5rem',
              borderRadius: 'var(--radius-full)',
              fontSize: '0.675rem',
              fontWeight: 800,
              backgroundColor: ac ? (isApron ? '#fef3c7' : '#ecfdf5') : '#f1f5f9',
              color: ac ? (isApron ? '#b45309' : '#059669') : '#64748b',
              border: `1px solid ${ac ? (isApron ? '#fde68a' : '#a7f3d0') : '#e2e8f0'}`
            }}
          >
            {ac ? 'OCCUPIED' : 'FREE / EMPTY'}
          </span>
        </div>

        {/* Slot Body: Occupied vs Empty */}
        {ac ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
            {/* Image & Reg Row */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              {photo && photo.imageUrl ? (
                <img
                  src={photo.imageUrl}
                  alt={ac.aircraftReg}
                  style={{ width: '60px', height: '42px', objectFit: 'cover', borderRadius: 'var(--radius-sm)', border: `1px solid ${isApron ? '#f59e0b' : '#0284c7'}` }}
                />
              ) : (
                <div style={{ width: '42px', height: '42px', backgroundColor: isApron ? '#fef3c7' : '#e0f2fe', borderRadius: 'var(--radius-sm)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Plane size={22} style={{ color: isApron ? '#b45309' : '#0284c7' }} />
                </div>
              )}

              <div>
                <div className="reg-tag" style={{ fontWeight: 900, fontSize: '1rem', color: 'var(--color-navy)' }}>
                  {ac.aircraftReg}
                </div>
                <div style={{ fontWeight: 800, fontSize: '0.825rem', color: 'var(--color-navy)' }}>
                  {ac.operator || ac.customer}
                </div>
              </div>
            </div>

            {/* Model & Check Scope */}
            <div style={{ fontSize: '0.775rem', color: '#475569', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span>{ac.manufacturer} {ac.aircraftType}</span>
              <span className="type-chip airbus" style={{ fontSize: '0.65rem' }}>{ac.maintenanceType || ac.check}</span>
            </div>

            {/* Date Span */}
            <div className="font-mono" style={{ fontSize: '0.7rem', color: '#64748b', backgroundColor: '#f8fafc', padding: '0.25rem 0.5rem', borderRadius: 'var(--radius-sm)', border: '1px solid #e2e8f0' }}>
              {formatDisplayDate(ac.startDate)} ➔ {formatDisplayDate(ac.endDate)} ({ac.tatDays || ac.tat}d)
            </div>

            {/* Actions: Move to another bay/apron or Undock */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '0.5rem', paddingTop: '0.5rem', borderTop: '1px solid #f1f5f9' }}>
              <select
                className="form-select"
                style={{ fontSize: '0.7rem', padding: '0.15rem 0.35rem', height: '24px', maxWidth: '145px' }}
                value={slotCode}
                onChange={(e) => {
                  if (e.target.value !== slotCode) {
                    handleAssignAircraftToBay(e.target.value, ac);
                  }
                }}
              >
                <option value={slotCode}>Move Aircraft...</option>
                <optgroup label="🏢 Hangar Bays">
                  {HANGAR_LIST.filter(h => h !== slotCode).map(h => (
                    <option key={h} value={h}>➔ Hangar {h}</option>
                  ))}
                </optgroup>
                <optgroup label="🅿️ Apron Stands">
                  {APRON_LIST.filter(a => a !== slotCode).map(a => (
                    <option key={a} value={a}>➔ Apron {a}</option>
                  ))}
                </optgroup>
              </select>

              <div style={{ display: 'flex', gap: '0.25rem' }}>
                <button
                  className="btn btn-primary btn-sm"
                  style={{ padding: '0.2rem 0.45rem', fontSize: '0.675rem', fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.25rem', backgroundColor: '#0284c7' }}
                  onClick={() => (onEditBooking ? onEditBooking(ac) : onViewBookingDetail(ac))}
                  title="Edit TAT & Schedule"
                >
                  <Edit3 size={11} />
                  <span>Edit TAT</span>
                </button>
                <button
                  className="btn btn-secondary btn-sm"
                  style={{ padding: '0.2rem 0.4rem', fontSize: '0.65rem' }}
                  onClick={() => onViewBookingDetail(ac)}
                  title="View Specs"
                >
                  <Eye size={11} />
                </button>
                <button
                  className="btn btn-danger btn-sm"
                  style={{ padding: '0.2rem 0.4rem', fontSize: '0.65rem' }}
                  onClick={() => handleUndockBay(slotCode)}
                  title="Undock / Release Aircraft from Slot"
                >
                  <Trash2 size={11} />
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* Empty Slot */
          <div
            onClick={() => setActiveModalSlot(slotCode)}
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              padding: '1.5rem 0.5rem',
              textAlign: 'center',
              cursor: 'pointer',
              color: '#94a3b8'
            }}
          >
            <Plus size={28} style={{ color: isApron ? '#d97706' : '#0284c7', marginBottom: '0.35rem' }} />
            <div style={{ fontWeight: 800, color: 'var(--color-navy)', fontSize: '0.85rem' }}>
              {isApron ? `Apron Stand ${slotCode} is Free` : `Bay ${slotCode} is Free`}
            </div>
            <div style={{ fontSize: '0.725rem', color: '#64748b', marginTop: '0.15rem' }}>
              Click or Drag Aircraft Here to Park
            </div>
          </div>
        )}
      </div>
    );
  }
};

export default CurrentlyAllocatedBoard;

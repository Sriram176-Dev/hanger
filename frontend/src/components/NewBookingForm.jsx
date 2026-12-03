import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  Plane,
  Wrench,
  Calendar,
  Clock,
  Building,
  RotateCcw,
  Sparkles,
  AlertTriangle,
  X,
  Check,
  Tag,
  Clock3,
  Layers,
  Camera,
  ExternalLink,
  Loader2,
  ArrowRight,
  Edit3
} from 'lucide-react';
import {
  AIRCRAFT_DATA,
  MAINTENANCE_TYPES,
  MONTH_LIST,
  checkAutomaticHangarAllocation,
  saveBooking,
  formatHangarId
} from '../services/bookingService';
import {
  fetchAircraftPhoto,
  getAircraftPhotoSync,
  normalizeAircraftReg
} from '../services/planespottersService';
import EditBookingModal from './EditBookingModal';

const STATUS_OPTIONS = [
  { value: 'Reserved', label: 'Reserved / Scheduled (S)' },
  { value: 'Maintenance In Progress', label: 'Maintenance In Progress (IP)' },
  { value: 'Completed', label: 'Completed (C)' },
  { value: 'Tentative', label: 'Tentative (T)' },
  { value: 'Pending Approval', label: 'Pending Approval' }
];

const CUSTOMER_PRESETS = [
  'IndiGo Airlines',
  'Air India',
  'Emirates',
  'Vistara',
  'Akasa Air',
  'SpiceJet',
  'Qatar Airways Cargo',
  'Singapore Airlines',
  'United Airlines',
  'CUSTOMER 1',
  'CUSTOMER 2',
  'CUSTOMER 3',
  'CUSTOMER 11'
];

const NewBookingForm = ({ onBookingCreated, showToast, preselectedHangar, onEditBooking }) => {
  const getDefaultStartDate = () => {
    const today = new Date();
    return today.toISOString().split('T')[0];
  };

  const getMonthFromDate = (dateStr) => {
    if (!dateStr) return 'JULY';
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return 'JULY';
    return MONTH_LIST[d.getMonth()] || 'JULY';
  };

  const calculateEndDateFromTAT = (startStr, tatDays) => {
    if (!startStr) return '';
    const d = new Date(startStr);
    if (isNaN(d.getTime())) return '';
    const days = parseInt(tatDays, 10);
    if (isNaN(days) || days <= 0) return startStr;
    d.setDate(d.getDate() + days);
    return d.toISOString().split('T')[0];
  };

  const calculateTATFromDates = (startStr, endStr) => {
    if (!startStr || !endStr) return '';
    const s = new Date(startStr);
    const e = new Date(endStr);
    if (isNaN(s.getTime()) || isNaN(e.getTime())) return '';
    const diffTime = e.getTime() - s.getTime();
    const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
    return diffDays >= 0 ? diffDays : 0;
  };

  const defaultStart = getDefaultStartDate();
  const defaultTAT = 6;
  const defaultEnd = calculateEndDateFromTAT(defaultStart, defaultTAT);

  const initialFormState = {
    aircraftReg: '',
    customer: '',
    ac: 'Airbus',
    acType: 'A320 NEO',
    tat: defaultTAT,
    check: 'C-CHECK',
    startDate: defaultStart,
    endDate: defaultEnd,
    month: getMonthFromDate(defaultStart),
    status: 'Reserved'
  };

  const [formData, setFormData] = useState(initialFormState);
  const [availableTypes, setAvailableTypes] = useState(AIRCRAFT_DATA.Airbus || []);
  const [allocationResult, setAllocationResult] = useState(null);
  const [showCapacityModal, setShowCapacityModal] = useState(false);
  const [capacityOccupancy, setCapacityOccupancy] = useState({ boeing: 0, airbus: 0, total: 0 });
  const [showSummaryModal, setShowSummaryModal] = useState(false);
  const [createdSummary, setCreatedSummary] = useState(null);
  const [editingCreatedBooking, setEditingCreatedBooking] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  
  // Real-time Planespotters.net lookup state
  const [planespotterPhoto, setPlanespotterPhoto] = useState(null);
  const [isSearchingPhoto, setIsSearchingPhoto] = useState(false);

  // Live lookup from Planespotters.net whenever registration changes
  useEffect(() => {
    const reg = formData.aircraftReg;
    if (!reg || reg.trim().length < 3) {
      setPlanespotterPhoto(null);
      setIsSearchingPhoto(false);
      return;
    }

    const clean = normalizeAircraftReg(reg);
    const cached = getAircraftPhotoSync(clean);
    if (cached) {
      setPlanespotterPhoto(cached);
      setIsSearchingPhoto(false);
      return;
    }

    setIsSearchingPhoto(true);
    const timer = setTimeout(() => {
      fetchAircraftPhoto(clean).then(photo => {
        setPlanespotterPhoto(photo);
        setIsSearchingPhoto(false);
      });
    }, 450);

    return () => clearTimeout(timer);
  }, [formData.aircraftReg]);

  // Sync available aircraft types when A/C (make) changes
  useEffect(() => {
    const types = AIRCRAFT_DATA[formData.ac] || [];
    setAvailableTypes(types);
    if (!types.includes(formData.acType)) {
      setFormData(prev => ({ ...prev, acType: types[0] || '' }));
    }
    setAllocationResult(null);
  }, [formData.ac]);

  // Handle input changes with auto-calculations for dates, TAT, and month
  const handleChange = (e) => {
    const { name, value } = e.target;

    setFormData(prev => {
      const updated = { ...prev, [name]: value };

      if (name === 'startDate') {
        updated.month = getMonthFromDate(value);
        if (prev.tat) {
          updated.endDate = calculateEndDateFromTAT(value, prev.tat);
        }
      } else if (name === 'tat') {
        if (prev.startDate && value !== '') {
          updated.endDate = calculateEndDateFromTAT(prev.startDate, value);
        }
      } else if (name === 'endDate') {
        if (prev.startDate && value) {
          updated.tat = calculateTATFromDates(prev.startDate, value);
        }
      }

      return updated;
    });

    setAllocationResult(null);
  };

  // Perform Intelligent Hangar Allocation Check
  const handleCheckAllocation = () => {
    const startISO = `${formData.startDate}T08:00`;
    const endISO = `${formData.endDate}T18:00`;

    const result = checkAutomaticHangarAllocation(
      formData.ac,
      formData.acType,
      startISO,
      endISO
    );

    setAllocationResult(result);
    return result;
  };

  // Apply Earliest Suggested Alternative Dates
  const applySuggestedDates = (sug) => {
    if (!sug) return;
    const startD = sug.suggestedStartDate || sug.startDate;
    const endD = sug.suggestedEndDate || sug.endDate;
    const dObj = new Date(startD);
    const months = ['JANUARY','FEBRUARY','MARCH','APRIL','MAY','JUNE','JULY','AUGUST','SEPTEMBER','OCTOBER','NOVEMBER','DECEMBER'];
    const monthName = !isNaN(dObj.getTime()) ? months[dObj.getMonth()] : formData.month;

    setFormData(prev => ({
      ...prev,
      startDate: startD,
      endDate: endD,
      month: monthName
    }));

    const startISO = `${startD}T08:00`;
    const endISO = `${endD}T18:00`;

    const result = checkAutomaticHangarAllocation(
      formData.ac,
      formData.acType,
      startISO,
      endISO
    );

    setAllocationResult(result);
    const hangarCode = sug.suggestedHangar || sug.hangar || result.assignedHangar;
    if (showToast) {
      showToast(`Applied suggested schedule (${sug.formattedStart} ➔ ${sug.formattedEnd}) in Hangar ${formatHangarId(hangarCode)}!`, 'success');
    }
  };

  // Handle Form Submit
  const handleSubmit = (e) => {
    e.preventDefault();
    if (!formData.aircraftReg || !formData.customer) {
      showToast('Please enter Aircraft Registration and Customer name.', 'warning');
      return;
    }

    const check = handleCheckAllocation();

    if (!check.allowed) {
      if (check.reason === 'CAPACITY_LIMIT_EXCEEDED') {
        setCapacityOccupancy(check.currentOccupancy || { boeing: 6, airbus: 4, total: 10 });
        setShowCapacityModal(true);
        return;
      } else if (check.reason === 'BOEING_LIMIT_EXCEEDED') {
        showToast('Boeing operational limit reached (Max 6 simultaneous).', 'error');
        return;
      } else if (check.reason === 'AIRBUS_LIMIT_EXCEEDED') {
        showToast('Airbus operational limit reached (Max 6 simultaneous).', 'error');
        return;
      } else {
        showToast(check.message, 'error');
        return;
      }
    }

    // Auto-allocation succeeded -> save booking directly
    processSaveBooking(false);
  };

  // Process Booking Save
  const processSaveBooking = async (isPendingApproval = false) => {
    setIsSubmitting(true);
    try {
      const startISO = `${formData.startDate}T08:00`;
      const endISO = `${formData.endDate}T18:00`;
      const cleanReg = normalizeAircraftReg(formData.aircraftReg || 'VT-NEW');
      const cleanRegCode = cleanReg.replace(/[^A-Za-z0-9]/g, '').slice(-3) || '001';

      const payload = {
        aircraftReg: cleanReg,
        flightNo: `${cleanReg.slice(0, 2).toUpperCase()}-${cleanRegCode}`,
        operator: formData.customer.trim(),
        customer: formData.customer.trim(),
        manufacturer: formData.ac,
        ac: formData.ac,
        aircraftType: formData.acType,
        acType: formData.acType,
        tat: formData.tat !== '' && formData.tat !== null ? Number(formData.tat) : null,
        tatDays: formData.tat !== '' && formData.tat !== null ? Number(formData.tat) : null,
        maintenanceType: formData.check,
        check: formData.check,
        startDate: startISO,
        endDate: endISO,
        month: formData.month,
        monthPlanned: formData.month,
        status: isPendingApproval ? 'Pending Approval' : formData.status,
        remarks: formData.tat ? `${formData.tat} Days` : formData.check,
        engineerName: 'Eng. Lead Controller',
        imageUrl: planespotterPhoto?.imageUrl || null,
        photoCredit: planespotterPhoto?.photographer || null,
        photoLink: planespotterPhoto?.link || null
      };

      const saved = await saveBooking(payload, isPendingApproval);

      if (isPendingApproval) {
        showToast('Booking submitted as Pending Approval to Administrator.', 'info');
      } else {
        showToast(`Hangar ${formatHangarId(saved.hangarId)} has been automatically allocated!`, 'success');
      }

      setCreatedSummary(saved);
      setShowCapacityModal(false);
      setShowSummaryModal(true);
    } catch (err) {
      showToast(err.message || 'Failed to complete booking.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleReset = () => {
    setFormData(initialFormState);
    setAllocationResult(null);
  };

  const handleSummaryClose = () => {
    setShowSummaryModal(false);
    setCreatedSummary(null);
    handleReset();
    if (onBookingCreated) onBookingCreated();
  };

  return (
    <div className="form-container">
      {/* Header Banner */}
      <div style={{ marginBottom: '1.25rem', borderBottom: '1px solid var(--color-slate-200)', paddingBottom: '1rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '1rem' }}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
            <Sparkles size={20} style={{ color: 'var(--color-primary)' }} />
            <h2 style={{ fontFamily: 'var(--font-display)', color: 'var(--color-navy)', fontSize: '1.3rem', fontWeight: 800 }}>
              Schedule New Aircraft Hangar Booking
            </h2>
          </div>
          <p className="text-muted text-sm">
            Enter aircraft maintenance schedule details. All 10 standard Hangar Plan fields are synchronized with the intelligent capacity engine.
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', backgroundColor: '#e0f2fe', padding: '0.4rem 0.85rem', borderRadius: 'var(--radius-md)', border: '1px solid #bae6fd', fontSize: '0.8rem', fontWeight: 700, color: '#0369a1' }}>
          <Building size={16} />
          <span>Automatic Hangar Allocation Active (1A..2F)</span>
        </div>
      </div>

      {/* Visual Reference Header Strip matching requested columns */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(10, 1fr)',
          backgroundColor: '#3b82f6',
          color: '#ffffff',
          borderRadius: 'var(--radius-md)',
          overflow: 'hidden',
          marginBottom: '1.5rem',
          border: '1px solid #2563eb',
          boxShadow: '0 2px 8px rgba(37, 99, 235, 0.25)'
        }}
      >
        {[
          'AIRCRAFT REGN',
          'CUSTOMER',
          'A/C',
          'A/C TYPE',
          'TAT',
          'CHECK',
          'START DATE',
          'END DATE',
          'MONTH',
          'STATUS'
        ].map((col, idx) => (
          <div
            key={idx}
            style={{
              padding: '0.65rem 0.35rem',
              textAlign: 'center',
              fontWeight: 800,
              fontSize: '0.68rem',
              letterSpacing: '0.04em',
              borderRight: idx < 9 ? '1px solid rgba(255, 255, 255, 0.3)' : 'none',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis'
            }}
            title={col}
          >
            {col}
          </div>
        ))}
      </div>

      <form onSubmit={handleSubmit}>
        <div className="form-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '1.25rem' }}>
          
          {/* 1. AIRCRAFT REGN */}
          <div className="form-group">
            <label className="form-label" style={{ fontWeight: 800, color: '#1e3a8a' }}>
              <Plane size={15} style={{ color: 'var(--color-primary)' }} />
              <span>AIRCRAFT REGN *</span>
            </label>
            <input
              type="text"
              name="aircraftReg"
              placeholder="e.g. VT-978, VT-ISB, A6-EUA"
              value={formData.aircraftReg}
              onChange={handleChange}
              className="form-input font-mono"
              style={{ fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.05em' }}
              required
            />
          </div>

          {/* 2. CUSTOMER */}
          <div className="form-group">
            <label className="form-label" style={{ fontWeight: 800, color: '#1e3a8a' }}>
              <Building size={15} style={{ color: 'var(--color-primary)' }} />
              <span>CUSTOMER *</span>
            </label>
            <input
              type="text"
              name="customer"
              list="customer-presets"
              placeholder="e.g. IndiGo, Air India, CUSTOMER 11"
              value={formData.customer}
              onChange={handleChange}
              className="form-input"
              style={{ fontWeight: 600 }}
              required
            />
            <datalist id="customer-presets">
              {CUSTOMER_PRESETS.map((c, idx) => (
                <option key={idx} value={c} />
              ))}
            </datalist>
          </div>

          {/* 3. A/C (Manufacturer / Make) */}
          <div className="form-group">
            <label className="form-label" style={{ fontWeight: 800, color: '#1e3a8a' }}>
              <Layers size={15} style={{ color: 'var(--color-primary)' }} />
              <span>A/C (Manufacturer) *</span>
            </label>
            <select
              name="ac"
              value={formData.ac}
              onChange={handleChange}
              className="form-select"
              style={{ fontWeight: 700 }}
            >
              <option value="Airbus">Airbus</option>
              <option value="Boeing">Boeing</option>
              <option value="ATR">ATR</option>
            </select>
          </div>

          {/* 4. A/C TYPE (Model) */}
          <div className="form-group">
            <label className="form-label" style={{ fontWeight: 800, color: '#1e3a8a' }}>
              <Plane size={15} style={{ color: 'var(--color-primary)' }} />
              <span>A/C TYPE *</span>
            </label>
            <select
              name="acType"
              value={formData.acType}
              onChange={handleChange}
              className="form-select font-mono"
              style={{ fontWeight: 700 }}
            >
              {availableTypes.map(type => (
                <option key={type} value={type}>{type}</option>
              ))}
            </select>
          </div>

          {/* 5. TAT (Turnaround Time in Days) */}
          <div className="form-group">
            <label className="form-label" style={{ fontWeight: 800, color: '#1e3a8a' }}>
              <Clock3 size={15} style={{ color: 'var(--color-primary)' }} />
              <span>TAT (Days) *</span>
            </label>
            <input
              type="number"
              name="tat"
              min="1"
              max="365"
              placeholder="e.g. 6, 75, 105"
              value={formData.tat}
              onChange={handleChange}
              className="form-input font-mono"
              style={{ fontWeight: 800 }}
              required
            />
          </div>

          {/* 6. CHECK (Maintenance Scope) */}
          <div className="form-group">
            <label className="form-label" style={{ fontWeight: 800, color: '#1e3a8a' }}>
              <Wrench size={15} style={{ color: 'var(--color-primary)' }} />
              <span>CHECK *</span>
            </label>
            <select
              name="check"
              value={formData.check}
              onChange={handleChange}
              className="form-select"
              style={{ fontWeight: 700 }}
            >
              {MAINTENANCE_TYPES.map(m => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>

          {/* 7. START DATE */}
          <div className="form-group">
            <label className="form-label" style={{ fontWeight: 800, color: '#1e3a8a' }}>
              <Calendar size={15} style={{ color: 'var(--color-primary)' }} />
              <span>START DATE *</span>
            </label>
            <input
              type="date"
              name="startDate"
              value={formData.startDate}
              onChange={handleChange}
              className="form-input font-mono"
              style={{ fontWeight: 700 }}
              required
            />
          </div>

          {/* 8. END DATE */}
          <div className="form-group">
            <label className="form-label" style={{ fontWeight: 800, color: '#1e3a8a' }}>
              <Calendar size={15} style={{ color: 'var(--color-primary)' }} />
              <span>END DATE *</span>
            </label>
            <input
              type="date"
              name="endDate"
              value={formData.endDate}
              onChange={handleChange}
              className="form-input font-mono"
              style={{ fontWeight: 700 }}
              required
            />
          </div>

          {/* 9. MONTH */}
          <div className="form-group">
            <label className="form-label" style={{ fontWeight: 800, color: '#1e3a8a' }}>
              <Tag size={15} style={{ color: 'var(--color-primary)' }} />
              <span>MONTH *</span>
            </label>
            <select
              name="month"
              value={formData.month}
              onChange={handleChange}
              className="form-select font-mono"
              style={{ fontWeight: 700 }}
            >
              {MONTH_LIST.map(m => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>

          {/* 10. STATUS */}
          <div className="form-group">
            <label className="form-label" style={{ fontWeight: 800, color: '#1e3a8a' }}>
              <CheckCircle2 size={15} style={{ color: 'var(--color-primary)' }} />
              <span>STATUS *</span>
            </label>
            <select
              name="status"
              value={formData.status}
              onChange={handleChange}
              className="form-select"
              style={{ fontWeight: 700 }}
            >
              {STATUS_OPTIONS.map(opt => (
                <option key={opt.value} value={opt.value}>{opt.label}</option>
              ))}
            </select>
          </div>
        </div>

        {/* Aircraft Preview Bar with live Planespotters integration */}
        <div style={{ marginTop: '1rem', padding: '0.85rem 1rem', backgroundColor: '#f8fafc', borderRadius: 'var(--radius-md)', border: '1px solid var(--color-slate-200)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
            <div style={{ width: '64px', height: '40px', borderRadius: '6px', overflow: 'hidden', backgroundColor: '#0f172a', display: 'flex', alignItems: 'center', justifyContent: 'center', border: '1px solid #cbd5e1', position: 'relative' }}>
              {isSearchingPhoto ? (
                <Loader2 size={18} className="spin" style={{ color: '#38bdf8' }} />
              ) : planespotterPhoto?.imageUrl ? (
                <img
                  src={planespotterPhoto.imageUrl}
                  alt={formData.aircraftReg || 'Aircraft'}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              ) : (
                <Plane size={20} style={{ color: '#94a3b8' }} />
              )}
            </div>

            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <span style={{ fontWeight: 800, color: 'var(--color-navy)', fontSize: '0.95rem' }}>
                  {formData.aircraftReg ? formData.aircraftReg.toUpperCase() : 'NO REG'} &bull; {formData.ac} {formData.acType}
                </span>
                {planespotterPhoto?.imageUrl && (
                  <span style={{ fontSize: '0.675rem', backgroundColor: '#e0f2fe', color: '#0369a1', padding: '0.1rem 0.4rem', borderRadius: '4px', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: '0.2rem' }}>
                    <Camera size={10} /> Planespotters Live
                  </span>
                )}
              </div>
              <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                Planned Month: <strong>{formData.month}</strong> | Scope: <strong>{formData.check}</strong> ({formData.tat || 0} Days TAT)
                {planespotterPhoto?.photographer && (
                  <span> &bull; Photo © {planespotterPhoto.photographer}</span>
                )}
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <span className="status-badge" style={{ backgroundColor: '#e0f2fe', color: '#0284c7', borderColor: '#bae6fd', fontWeight: 800 }}>
              Status: {formData.status}
            </span>
          </div>
        </div>

        {/* Real-time Allocation Status Banner */}
        {/* Real-time Allocation Status Banner */}
        {allocationResult && (
          <div className={`validation-banner ${allocationResult.allowed ? 'success' : 'error'}`} style={{ marginTop: '1.25rem' }}>
            {allocationResult.allowed ? (
              <>
                <CheckCircle2 size={22} style={{ color: 'var(--color-success)', flexShrink: 0 }} />
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem' }}>
                  <span style={{ fontWeight: 800, fontSize: '1rem', color: '#065f46' }}>
                    Hangar {formatHangarId(allocationResult.assignedHangar)} is available and will be auto-allocated.
                  </span>
                  <span style={{ fontSize: '0.8rem', color: '#047857' }}>
                    Estimated simultaneous occupancy during slot: {allocationResult.currentOccupancy?.total + 1} of 12 aircraft (Boeing: {allocationResult.currentOccupancy?.boeing + (formData.ac === 'Boeing' ? 1 : 0)} / 6, Airbus: {allocationResult.currentOccupancy?.airbus + (formData.ac === 'Airbus' ? 1 : 0)} / 6)
                  </span>
                </div>
              </>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', width: '100%' }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '0.75rem' }}>
                  <AlertCircle size={22} style={{ color: 'var(--color-danger)', flexShrink: 0, marginTop: '2px' }} />
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.2rem', flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                      <span style={{ fontWeight: 800, fontSize: '0.975rem', color: '#991b1b' }}>
                        {allocationResult.reason === 'BOEING_LIMIT_EXCEEDED' && `You are handling 6 Boeing aircraft already (Strict Limit: Max 6). We cannot accept a 7th Boeing during this timeframe.`}
                        {allocationResult.reason === 'AIRBUS_LIMIT_EXCEEDED' && `You are handling 6 Airbus aircraft already (Strict Limit: Max 6). We cannot accept a 7th Airbus during this timeframe.`}
                        {allocationResult.reason === 'NO_HANGAR_AVAILABLE' && 'All hangar bays are fully occupied during the requested interval.'}
                        {!['BOEING_LIMIT_EXCEEDED', 'AIRBUS_LIMIT_EXCEEDED', 'NO_HANGAR_AVAILABLE'].includes(allocationResult.reason) && allocationResult.message}
                      </span>
                      <span style={{ fontSize: '0.7rem', fontWeight: 800, backgroundColor: '#fee2e2', color: '#b91c1c', padding: '0.15rem 0.5rem', borderRadius: '4px', border: '1px solid #fecaca' }}>
                        Strict Limit Reached: Max 6 {formData.ac}
                      </span>
                    </div>

                    {allocationResult.suggestion ? (
                      <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.85rem', color: '#7f1d1d', lineHeight: 1.45 }}>
                        Station is already handling 6 {formData.ac} aircraft until <strong>{allocationResult.suggestion.blockedUntilFormatted || 'current bookings complete'}</strong>. You can bring this aircraft <strong>only after {allocationResult.suggestion.blockedUntilFormatted}</strong>.
                        {' '}Earliest recommended period: <strong>{allocationResult.suggestion.formattedStart} ➔ {allocationResult.suggestion.formattedEnd}</strong> in Hangar <strong>{formatHangarId(allocationResult.suggestion.suggestedHangar)}</strong>.
                      </p>
                    ) : (
                      <p style={{ margin: '0.25rem 0 0 0', fontSize: '0.85rem', color: '#7f1d1d' }}>
                        Maximum 6 {formData.ac} aircraft allowed simultaneously. Please adjust schedule dates.
                      </p>
                    )}
                  </div>
                </div>

                {/* Direct Inline Period Suggestion Action inside Alert */}
                {allocationResult.suggestion && (
                  <div
                    style={{
                      marginLeft: '2rem',
                      padding: '0.65rem 0.9rem',
                      backgroundColor: '#ffffff',
                      borderRadius: '8px',
                      border: '1.5px solid #fca5a5',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '0.6rem'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                      <Sparkles size={16} style={{ color: '#059669', flexShrink: 0 }} />
                      <span style={{ fontSize: '0.85rem', color: '#0f172a', fontWeight: 700 }}>
                        Suggested Available Period:
                      </span>
                      <span style={{ fontSize: '0.875rem', fontWeight: 800, color: '#065f46', backgroundColor: '#dcfce7', padding: '0.15rem 0.5rem', borderRadius: '4px', border: '1px solid #86efac' }}>
                        {allocationResult.suggestion.formattedStart} ➔ {allocationResult.suggestion.formattedEnd}
                      </span>
                      <span style={{ fontSize: '0.8rem', color: '#64748b' }}>
                        (Hangar {formatHangarId(allocationResult.suggestion.suggestedHangar)}, {allocationResult.suggestion.tatDays} Days)
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => applySuggestedDates(allocationResult.suggestion)}
                      style={{
                        padding: '0.35rem 0.85rem',
                        backgroundColor: '#16a34a',
                        color: '#ffffff',
                        borderRadius: '6px',
                        border: 'none',
                        fontSize: '0.8rem',
                        fontWeight: 800,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        boxShadow: '0 2px 6px rgba(22, 163, 74, 0.25)',
                        transition: 'all 0.2s'
                      }}
                    >
                      <Sparkles size={13} />
                      <span>Apply Suggested Period</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Intelligent Period Availability Recommendation Panel */}
        {allocationResult && !allocationResult.allowed && allocationResult.suggestion && (
          <div
            style={{
              marginTop: '1.25rem',
              backgroundColor: '#f0fdf4',
              border: '2px solid #86efac',
              borderRadius: 'var(--radius-lg)',
              padding: '1.25rem',
              boxShadow: '0 6px 20px rgba(22, 163, 74, 0.1)',
              display: 'flex',
              flexDirection: 'column',
              gap: '1rem'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                <Sparkles size={20} style={{ color: '#16a34a' }} />
                <span style={{ fontFamily: 'var(--font-display)', fontWeight: 800, color: '#14532d', fontSize: '1.05rem' }}>
                  Smart Availability Period Recommendation
                </span>
              </div>
              <span style={{ fontSize: '0.75rem', fontWeight: 800, backgroundColor: '#dcfce7', color: '#15803d', padding: '0.25rem 0.65rem', borderRadius: 'var(--radius-full)', border: '1px solid #bbf7d0' }}>
                Strict Limit: Max 6 Boeing & Max 6 Airbus Respected
              </span>
            </div>

            <p style={{ margin: 0, fontSize: '0.9rem', color: '#166534', lineHeight: 1.5, fontWeight: 500 }}>
              {allocationResult.suggestion.message}
            </p>

            {/* Primary Earliest Recommended Slot */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#ffffff', padding: '1rem 1.25rem', borderRadius: 'var(--radius-md)', border: '1.5px solid #86efac', flexWrap: 'wrap', gap: '0.85rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', flexWrap: 'wrap' }}>
                <div>
                  <div style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Recommended Start</div>
                  <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '1rem' }}>
                    {allocationResult.suggestion.formattedStart}
                  </div>
                </div>
                <ArrowRight size={18} style={{ color: '#16a34a' }} />
                <div>
                  <div style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Recommended End</div>
                  <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '1rem' }}>
                    {allocationResult.suggestion.formattedEnd}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Assigned Bay</div>
                  <div style={{ fontWeight: 800, color: '#0284c7', fontSize: '1rem' }}>
                    Hangar {formatHangarId(allocationResult.suggestion.suggestedHangar)}
                  </div>
                </div>
                <div>
                  <div style={{ fontSize: '0.7rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Duration</div>
                  <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '1rem' }}>
                    {allocationResult.suggestion.tatDays} Days TAT
                  </div>
                </div>
              </div>

              <button
                type="button"
                className="btn btn-sm"
                onClick={() => applySuggestedDates(allocationResult.suggestion)}
                style={{
                  backgroundColor: '#16a34a',
                  color: '#ffffff',
                  fontWeight: 800,
                  fontSize: '0.85rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  padding: '0.5rem 1rem',
                  boxShadow: '0 3px 10px rgba(22, 163, 74, 0.3)',
                  cursor: 'pointer'
                }}
              >
                <Sparkles size={16} />
                <span>Apply Suggested Period ({allocationResult.suggestion.formattedStart} ➔ {allocationResult.suggestion.formattedEnd})</span>
              </button>
            </div>

            {/* Alternative Upcoming Time Periods (if available) */}
            {allocationResult.suggestion.alternativeSlots && allocationResult.suggestion.alternativeSlots.length > 1 && (
              <div style={{ marginTop: '0.25rem' }}>
                <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#15803d', marginBottom: '0.5rem', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  Alternative Upcoming Available Periods:
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '0.75rem' }}>
                  {allocationResult.suggestion.alternativeSlots.slice(1).map((slot, idx) => (
                    <div
                      key={idx}
                      style={{
                        backgroundColor: '#ffffff',
                        padding: '0.75rem 1rem',
                        borderRadius: 'var(--radius-md)',
                        border: '1px solid #cbd5e1',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '0.75rem'
                      }}
                    >
                      <div>
                        <div style={{ fontSize: '0.75rem', fontWeight: 800, color: '#0369a1' }}>
                          {slot.label || `Option ${idx + 2}`}
                        </div>
                        <div style={{ fontWeight: 700, color: '#1e293b', fontSize: '0.85rem' }}>
                          {slot.formattedStart} ➔ {slot.formattedEnd}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                          Hangar {formatHangarId(slot.hangar)} &bull; {slot.tatDays} Days
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => applySuggestedDates(slot)}
                        style={{
                          padding: '0.35rem 0.75rem',
                          backgroundColor: '#f0fdf4',
                          color: '#15803d',
                          border: '1.5px solid #86efac',
                          borderRadius: '6px',
                          fontWeight: 800,
                          fontSize: '0.75rem',
                          cursor: 'pointer',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        Select Period
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Action Buttons */}
        <div className="btn-group" style={{ marginTop: '1.5rem' }}>
          <button
            type="button"
            className="btn btn-outline"
            onClick={handleCheckAllocation}
            style={{ fontWeight: 700 }}
          >
            <Check size={16} />
            <span>Check Availability</span>
          </button>

          <button
            type="submit"
            className="btn btn-primary"
            disabled={isSubmitting}
            style={{ fontWeight: 800 }}
          >
            <Plane size={16} />
            <span>{isSubmitting ? 'Processing...' : 'Book Hangar (Auto-Allocate)'}</span>
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={handleReset}
          >
            <RotateCcw size={16} />
            <span>Reset Form</span>
          </button>
        </div>
      </form>

      {/* Red Warning Dialog Modal for Capacity Limit Reached */}
      {showCapacityModal && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '520px', border: '2px solid #dc2626', boxShadow: '0 20px 50px rgba(220, 38, 38, 0.35)' }}>
            <div className="modal-header" style={{ backgroundColor: '#fef2f2', borderBottom: '1px solid #fecaca' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <AlertTriangle size={24} style={{ color: '#dc2626' }} />
                <h3 className="modal-title" style={{ color: '#dc2626', fontWeight: 800, fontSize: '1.2rem' }}>
                  Capacity Limit Reached
                </h3>
              </div>
              <button className="close-btn" onClick={() => setShowCapacityModal(false)}>
                <X size={18} />
              </button>
            </div>

            <div className="modal-body" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
              <p style={{ color: '#1e293b', fontSize: '0.975rem', lineHeight: 1.5, fontWeight: 500 }}>
                This booking exceeds station operational limits (Strict Rule: Max 6 Boeing and Max 6 Airbus simultaneously, total 12 bays).
              </p>

              <div style={{ backgroundColor: '#f8fafc', padding: '1rem 1.25rem', borderRadius: 'var(--radius-md)', border: '1px solid #e2e8f0', fontFamily: 'var(--font-mono)' }}>
                <div style={{ fontWeight: 800, color: '#0f172a', marginBottom: '0.5rem', fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                  Current occupancy:
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.35rem', fontSize: '0.95rem' }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Boeing:</span>
                    <strong style={{ color: '#1e293b' }}>{capacityOccupancy.boeing}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                    <span>Airbus:</span>
                    <strong style={{ color: '#0284c7' }}>{capacityOccupancy.airbus}</strong>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #cbd5e1', paddingTop: '0.35rem', marginTop: '0.2rem', fontWeight: 800 }}>
                    <span>Total:</span>
                    <strong style={{ color: '#dc2626' }}>{capacityOccupancy.total}</strong>
                  </div>
                </div>
              </div>

              <p style={{ color: '#475569', fontSize: '0.925rem', fontWeight: 600 }}>
                Do you still want to continue and request Administrator Approval?
              </p>
            </div>

            <div className="modal-footer" style={{ backgroundColor: '#fef2f2', borderTop: '1px solid #fecaca', display: 'flex', justifyContent: 'space-between' }}>
              <button
                className="btn btn-secondary"
                onClick={() => setShowCapacityModal(false)}
                style={{ borderColor: '#cbd5e1' }}
              >
                Cancel Booking
              </button>

              <button
                className="btn"
                onClick={() => processSaveBooking(true)}
                disabled={isSubmitting}
                style={{ backgroundColor: '#d97706', color: '#ffffff', fontWeight: 700 }}
              >
                {isSubmitting ? 'Submitting...' : 'Request Approval'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Booking Summary Modal after Successful Allocation */}
      {showSummaryModal && createdSummary && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '560px' }}>
            <div className="modal-header" style={{ backgroundColor: createdSummary.status === 'Pending Approval' ? '#fffbeb' : '#ecfdf5' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <CheckCircle2 size={22} style={{ color: createdSummary.status === 'Pending Approval' ? '#d97706' : '#059669' }} />
                <h3 className="modal-title" style={{ color: createdSummary.status === 'Pending Approval' ? '#b45309' : '#047857', fontWeight: 800 }}>
                  {createdSummary.status === 'Pending Approval' ? 'Approval Requested' : 'Booking Confirmation & Hangar Summary'}
                </h3>
              </div>
              <button className="close-btn" onClick={handleSummaryClose}>
                <X size={18} />
              </button>
            </div>

            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', padding: '1.5rem' }}>
              {createdSummary.status !== 'Pending Approval' ? (
                <div style={{ backgroundColor: '#e0f2fe', padding: '0.85rem 1rem', borderRadius: 'var(--radius-md)', border: '1px solid #bae6fd', color: '#0369a1', fontWeight: 700, fontSize: '0.95rem' }}>
                  Hangar {formatHangarId(createdSummary.hangarId)} has been automatically assigned.
                </div>
              ) : (
                <div style={{ backgroundColor: '#fffbeb', padding: '0.85rem 1rem', borderRadius: 'var(--radius-md)', border: '1px solid #fde68a', color: '#b45309', fontWeight: 700, fontSize: '0.95rem' }}>
                  Booking status set to Pending Approval. Pending administrator review.
                </div>
              )}

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', backgroundColor: 'var(--color-slate-100)', padding: '1.25rem', borderRadius: 'var(--radius-md)' }}>
                <div>
                  <span className="detail-label">Booking ID</span>
                  <div className="font-mono" style={{ fontWeight: 800, fontSize: '1.05rem', color: 'var(--color-navy)' }}>
                    {createdSummary.id || createdSummary._id || 'N/A'}
                  </div>
                </div>

                <div>
                  <span className="detail-label">AIRCRAFT REGN</span>
                  <div className="font-mono" style={{ fontWeight: 800, fontSize: '1.05rem', color: 'var(--color-primary)' }}>
                    {createdSummary.aircraftReg || 'N/A'}
                  </div>
                </div>

                <div>
                  <span className="detail-label">CUSTOMER</span>
                  <div style={{ fontWeight: 700, color: 'var(--color-navy)' }}>
                    {createdSummary.operator || createdSummary.customer || 'N/A'}
                  </div>
                </div>

                <div>
                  <span className="detail-label">A/C & TYPE</span>
                  <div style={{ fontWeight: 700 }}>
                    {createdSummary.manufacturer || createdSummary.ac || ''} {createdSummary.aircraftType || createdSummary.acType || ''}
                  </div>
                </div>

                <div>
                  <span className="detail-label">TAT & CHECK</span>
                  <div style={{ fontWeight: 700 }}>
                    {(createdSummary.tatDays || createdSummary.tat) ? `${createdSummary.tatDays || createdSummary.tat} Days` : 'N/A'} — {createdSummary.maintenanceType || createdSummary.check || 'Check'}
                  </div>
                </div>

                <div>
                  <span className="detail-label">MONTH PLANNED</span>
                  <div style={{ fontWeight: 700, color: '#0369a1' }}>
                    {createdSummary.monthPlanned || createdSummary.month || 'N/A'}
                  </div>
                </div>

                <div>
                  <span className="detail-label">ASSIGNED HANGAR</span>
                  <div style={{ fontWeight: 800, fontSize: '1.05rem', color: createdSummary.hangarId === 'Unassigned' ? '#d97706' : '#059669' }}>
                    {createdSummary.hangarId === 'Unassigned' ? 'Unassigned (Pending Approval)' : `Hangar ${formatHangarId(createdSummary.hangarId)}`}
                  </div>
                </div>

                <div>
                  <span className="detail-label">STATUS</span>
                  <div>
                    <span className={`status-badge ${createdSummary.status === 'Pending Approval' ? 'pending' : 'occupied'}`} style={{
                      backgroundColor: createdSummary.status === 'Pending Approval' ? '#fffbeb' : '#ecfdf5',
                      color: createdSummary.status === 'Pending Approval' ? '#d97706' : '#059669',
                      borderColor: createdSummary.status === 'Pending Approval' ? '#fde68a' : '#a7f3d0'
                    }}>
                      {createdSummary.status || 'Active'}
                    </span>
                  </div>
                </div>

                <div style={{ gridColumn: 'span 2' }}>
                  <span className="detail-label">SCHEDULE TIMELINE (START ➔ END)</span>
                  <div className="font-mono text-sm" style={{ fontWeight: 700 }}>
                    {createdSummary.startDate ? String(createdSummary.startDate).replace('T', ' ') : ''} ➔ {createdSummary.endDate ? String(createdSummary.endDate).replace('T', ' ') : ''}
                  </div>
                </div>
              </div>
            </div>

            <div className="modal-footer" style={{ display: 'flex', gap: '0.75rem', justifyContent: 'space-between', backgroundColor: '#f8fafc', borderTop: '1px solid #e2e8f0', padding: '1rem 1.25rem' }}>
              <button
                type="button"
                className="btn btn-primary"
                style={{ fontWeight: 800, display: 'flex', alignItems: 'center', gap: '0.45rem', padding: '0.65rem 1.25rem', backgroundColor: '#0284c7', color: '#ffffff' }}
                onClick={() => {
                  setShowSummaryModal(false);
                  if (onEditBooking) {
                    onEditBooking(createdSummary);
                  } else {
                    setEditingCreatedBooking(createdSummary);
                  }
                }}
              >
                <Edit3 size={16} />
                <span>Edit Booking / Change TAT</span>
              </button>

              <button className="btn btn-secondary" style={{ flex: 1, fontWeight: 700 }} onClick={handleSummaryClose}>
                Done & Return to Dashboard
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Direct In-Place Edit Booking Modal */}
      {editingCreatedBooking && (
        <EditBookingModal
          booking={editingCreatedBooking}
          onClose={() => setEditingCreatedBooking(null)}
          onSaveSuccess={(updated) => {
            setEditingCreatedBooking(null);
            if (onBookingCreated) onBookingCreated();
          }}
          showToast={showToast}
        />
      )}
    </div>
  );
};

export default NewBookingForm;

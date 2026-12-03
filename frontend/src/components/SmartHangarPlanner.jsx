import React, { useState, useEffect, useMemo } from 'react';
import {
  Sparkles,
  Plane,
  Building,
  Calendar,
  Clock,
  ArrowRight,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  FileSpreadsheet,
  Download,
  RotateCcw,
  Check,
  ChevronRight,
  Layers,
  Wrench,
  BarChart3,
  Eye,
  Sliders,
  Maximize2,
  CalendarDays,
  ShieldCheck,
  Zap,
  Info
} from 'lucide-react';
import {
  AIRCRAFT_DATA,
  MAINTENANCE_TYPES,
  MONTH_LIST,
  HANGAR_LIST,
  formatHangarId,
  getBookings,
  saveAllocationPlan
} from '../services/bookingService';
import {
  fetchAircraftPhoto,
  getAircraftPhotoSync,
  normalizeAircraftReg
} from '../services/planespottersService';
import {
  generateAllAllocationPlans,
  exportAllocationPlanToExcel,
  formatDisplayDate,
  getIntervalDays,
  HANGAR_CAPABILITIES
} from '../services/allocationEngine';

const CUSTOMER_PRESETS = [
  'IndiGo Airlines',
  'Air India',
  'Emirates',
  'Vistara',
  'Akasa Air',
  'SpiceJet',
  'Qatar Airways Cargo',
  'Singapore Airlines',
  'United Airlines'
];

const SmartHangarPlanner = ({ showToast, onPlanConfirmed, onViewBookingDetail }) => {
  // 1. Initial State Definition
  const getDefaultStartDate = () => {
    const today = new Date();
    return today.toISOString().split('T')[0];
  };

  const calculateEndDate = (startStr, tatDays) => {
    if (!startStr) return '';
    const d = new Date(startStr);
    if (isNaN(d.getTime())) return '';
    const days = parseInt(tatDays, 10);
    if (isNaN(days) || days <= 0) return startStr;
    d.setDate(d.getDate() + days);
    return d.toISOString().split('T')[0];
  };

  const calculateTATFromDates = (startStr, endStr) => {
    if (!startStr || !endStr) return 60;
    const s = new Date(startStr);
    const e = new Date(endStr);
    if (isNaN(s.getTime()) || isNaN(e.getTime())) return 60;
    const diff = Math.round((e.getTime() - s.getTime()) / (1000 * 60 * 60 * 24));
    return Math.max(1, diff);
  };

  const defaultStart = '2026-10-01';
  const defaultTAT = 60;
  const defaultEnd = calculateEndDate(defaultStart, defaultTAT);

  const [formData, setFormData] = useState({
    aircraftReg: 'VT-RTF',
    customer: 'Air India',
    ac: 'Airbus',
    acType: 'A320 NEO',
    tat: defaultTAT,
    check: 'C-CHECK',
    startDate: defaultStart,
    endDate: defaultEnd,
    maxMovements: 4
  });

  const [availableTypes, setAvailableTypes] = useState(AIRCRAFT_DATA.Airbus || []);
  const [planespotterPhoto, setPlanespotterPhoto] = useState(null);
  const [isSearchingPhoto, setIsSearchingPhoto] = useState(false);

  // Engine Calculation State
  const [calculationResult, setCalculationResult] = useState(null);
  const [selectedPlanIndex, setSelectedPlanIndex] = useState(0);
  const [isComputing, setIsComputing] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [activeTabMode, setActiveTabMode] = useState('comparison'); // 'comparison' | 'timeline' | 'details'

  // Sync available aircraft types when manufacturer changes
  useEffect(() => {
    const types = AIRCRAFT_DATA[formData.ac] || [];
    setAvailableTypes(types);
    if (!types.includes(formData.acType)) {
      setFormData(prev => ({ ...prev, acType: types[0] || '' }));
    }
  }, [formData.ac]);

  // Live Planespotters photo search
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
    }, 400);

    return () => clearTimeout(timer);
  }, [formData.aircraftReg]);

  // Handle Form Change
  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => {
      const updated = { ...prev, [name]: value };
      if (name === 'startDate') {
        if (prev.tat) {
          updated.endDate = calculateEndDate(value, prev.tat);
        }
      } else if (name === 'tat') {
        if (prev.startDate && value !== '') {
          updated.endDate = calculateEndDate(prev.startDate, value);
        }
      } else if (name === 'endDate') {
        if (prev.startDate && value) {
          updated.tat = calculateTATFromDates(prev.startDate, value);
        }
      }
      return updated;
    });
  };

  // Run Combinatorial Allocation Engine across all 12 Hangars
  const handleCalculateCombinations = () => {
    setIsComputing(true);
    const allBookings = getBookings();

    setTimeout(() => {
      const startISO = `${formData.startDate}T08:00`;
      const endISO = `${formData.endDate}T18:00`;

      const result = generateAllAllocationPlans(
        {
          aircraftReg: formData.aircraftReg.trim().toUpperCase(),
          customer: formData.customer.trim(),
          manufacturer: formData.ac,
          aircraftType: formData.acType,
          tat: Number(formData.tat),
          check: formData.check,
          startDate: startISO,
          endDate: endISO
        },
        allBookings,
        {
          maxMovements: Number(formData.maxMovements),
          maxOptions: 6
        }
      );

      setCalculationResult(result);
      setSelectedPlanIndex(0);
      setIsComputing(false);

      if (result.success) {
        showToast(
          `Found ${result.plansCount} feasible allocation plan${result.plansCount === 1 ? '' : 's'} across 12 hangars!`,
          'success'
        );
      } else {
        showToast('No single or multi-hangar combination could be found for the required period.', 'warning');
      }
    }, 300);
  };

  // Apply Earliest Suggested Alternative Dates
  const handleApplySuggestedDates = (sug) => {
    if (!sug) return;
    const startD = sug.suggestedStartDate;
    const endD = sug.suggestedEndDate;
    const dObj = new Date(startD);
    const months = ['JANUARY','FEBRUARY','MARCH','APRIL','MAY','JUNE','JULY','AUGUST','SEPTEMBER','OCTOBER','NOVEMBER','DECEMBER'];
    const monthName = !isNaN(dObj.getTime()) ? months[dObj.getMonth()] : formData.month;

    setFormData(prev => ({
      ...prev,
      startDate: startD,
      endDate: endD,
      month: monthName
    }));

    setTimeout(() => {
      handleCalculateCombinations();
      if (showToast) {
        showToast(`Applied suggested schedule (${sug.formattedStart} ➔ ${sug.formattedEnd}) and re-ran planner!`, 'success');
      }
    }, 150);
  };

  // Initial calculation on mount
  useEffect(() => {
    handleCalculateCombinations();
  }, []);

  const selectedPlan = calculationResult?.plans?.[selectedPlanIndex] || null;

  // Confirm and Save Plan to Database
  const handleConfirmPlan = async () => {
    if (!selectedPlan) return;
    setIsSaving(true);
    try {
      const saved = await saveAllocationPlan(
        {
          ...formData,
          imageUrl: planespotterPhoto?.imageUrl || null,
          photoCredit: planespotterPhoto?.photographer || null,
          photoLink: planespotterPhoto?.link || null
        },
        selectedPlan
      );

      showToast(
        `Allocation Plan #${selectedPlan.optionId} confirmed & saved! ${selectedPlan.segments.length} hangar maintenance legs recorded.`,
        'success'
      );

      if (onPlanConfirmed) onPlanConfirmed(saved);
    } catch (err) {
      console.error('Plan save error:', err);
      showToast(err.message || 'Failed to save allocation plan.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // Export Plan to Excel
  const handleExportPlanExcel = () => {
    if (!calculationResult?.aircraft || !selectedPlan) return;
    try {
      const filename = exportAllocationPlanToExcel(calculationResult.aircraft, selectedPlan);
      showToast(`Exported Plan #${selectedPlan.optionId} to ${filename}`, 'success');
    } catch (err) {
      showToast(err.message || 'Failed to export plan.', 'error');
    }
  };

  // Export Plan to CSV
  const handleExportPlanCSV = () => {
    if (!selectedPlan || !selectedPlan.segments) return;
    const headers = ['Option', 'Aircraft', 'Operator', 'Type', 'Hangar Bay', 'From', 'To', 'Days', 'Movement'];
    const rows = selectedPlan.segments.map(s => [
      s.optionNumber,
      formData.aircraftReg,
      formData.customer,
      formData.acType,
      s.hangar,
      s.from,
      s.to,
      s.days,
      s.movement
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encoded = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encoded);
    link.setAttribute('download', `GMR_Hangar_Allocation_${formData.aircraftReg}_Option${selectedPlan.optionId}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Exported allocation plan to CSV.', 'success');
  };

  // Build 12-Hangar Timeline Grid Preview dates
  const timelineDates = useMemo(() => {
    if (!formData.startDate || !formData.endDate) return [];
    const s = new Date(formData.startDate);
    const e = new Date(formData.endDate);
    if (isNaN(s.getTime()) || isNaN(e.getTime())) return [];
    const dates = [];
    const curr = new Date(s);
    while (curr <= e && dates.length < 90) {
      dates.push(new Date(curr));
      curr.setDate(curr.getDate() + 1);
    }
    return dates;
  }, [formData.startDate, formData.endDate]);

  const allCurrentBookings = getBookings();

  return (
    <div className="planner-container" style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem' }}>
      {/* Top Banner */}
      <div
        style={{
          background: 'linear-gradient(135deg, #081b33 0%, #0f3057 100%)',
          color: '#ffffff',
          padding: '1.5rem',
          borderRadius: 'var(--radius-lg)',
          boxShadow: 'var(--shadow-md)',
          border: '1px solid rgba(56, 189, 248, 0.25)',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '1rem'
        }}
      >
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', marginBottom: '0.4rem' }}>
            <span
              style={{
                backgroundColor: 'rgba(56, 189, 248, 0.2)',
                color: '#38bdf8',
                padding: '0.2rem 0.6rem',
                borderRadius: 'var(--radius-full)',
                fontSize: '0.75rem',
                fontWeight: 800,
                letterSpacing: '0.05em',
                border: '1px solid rgba(56, 189, 248, 0.4)'
              }}
            >
              GMR MRO OPTIMIZATION SUITE
            </span>
            <span style={{ fontSize: '0.8rem', color: '#94a3b8' }}>• Multi-Bay Combinatorial Engine</span>
          </div>

          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.5rem', fontWeight: 800, margin: 0, color: '#ffffff' }}>
            Smart Hangar Planning & Multi-Bay Aircraft Allocation
          </h2>
          <p style={{ color: '#cbd5e1', fontSize: '0.85rem', margin: '0.35rem 0 0 0', maxWidth: '750px' }}>
            When aircraft maintenance spans long durations (e.g. 60 days), the system performs exhaustive feasibility checks across all 12 bays (1A–2F) to find all single and multi-bay movement combinations covering 100% of the required TAT.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
          <div
            style={{
              padding: '0.6rem 1rem',
              backgroundColor: 'rgba(255, 255, 255, 0.08)',
              borderRadius: 'var(--radius-md)',
              border: '1px solid rgba(255, 255, 255, 0.15)',
              textAlign: 'center'
            }}
          >
            <div style={{ fontSize: '0.7rem', color: '#94a3b8', textTransform: 'uppercase', fontWeight: 700 }}>Hangar Bays</div>
            <div style={{ fontSize: '1.3rem', fontWeight: 800, color: '#38bdf8' }}>12 Active</div>
          </div>

          <div
            style={{
              padding: '0.6rem 1rem',
              backgroundColor: 'rgba(5, 150, 105, 0.2)',
              borderRadius: 'var(--radius-md)',
              border: '1px solid rgba(16, 185, 129, 0.4)',
              textAlign: 'center'
            }}
          >
            <div style={{ fontSize: '0.7rem', color: '#6ee7b7', textTransform: 'uppercase', fontWeight: 700 }}>Search Mode</div>
            <div style={{ fontSize: '1.1rem', fontWeight: 800, color: '#ffffff' }}>All Paths</div>
          </div>
        </div>
      </div>

      {/* Input Cockpit Form */}
      <div className="table-container" style={{ padding: '1.5rem', backgroundColor: '#ffffff', borderRadius: 'var(--radius-lg)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', borderBottom: '1px solid var(--color-slate-200)', paddingBottom: '0.75rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <Sliders size={20} className="text-primary" />
            <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1.15rem', fontWeight: 800, color: 'var(--color-navy)', margin: 0 }}>
              Aircraft Maintenance Package Requirements
            </h3>
          </div>
          <span style={{ fontSize: '0.8rem', color: 'var(--color-slate-500)', fontWeight: 600 }}>
            Specify check-in, TAT, and scope for full 12-bay feasibility evaluation
          </span>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1.25rem' }}>
          {/* Registration */}
          <div className="form-group">
            <label className="form-label" style={{ fontWeight: 800 }}>
              <Plane size={14} className="text-primary" />
              <span>AIRCRAFT REGN *</span>
            </label>
            <input
              type="text"
              name="aircraftReg"
              className="form-input font-mono"
              placeholder="e.g. VT-RTF, A6-EUA"
              value={formData.aircraftReg}
              onChange={handleChange}
              style={{ fontWeight: 800, textTransform: 'uppercase' }}
            />
          </div>

          {/* Customer */}
          <div className="form-group">
            <label className="form-label" style={{ fontWeight: 800 }}>
              <Building size={14} className="text-primary" />
              <span>CUSTOMER / AIRLINE *</span>
            </label>
            <input
              type="text"
              name="customer"
              list="customer-planner-presets"
              className="form-input"
              placeholder="Select or enter airline"
              value={formData.customer}
              onChange={handleChange}
              style={{ fontWeight: 700 }}
            />
            <datalist id="customer-planner-presets">
              {CUSTOMER_PRESETS.map(c => <option key={c} value={c} />)}
            </datalist>
          </div>

          {/* Manufacturer (A/C) */}
          <div className="form-group">
            <label className="form-label" style={{ fontWeight: 800 }}>A/C (MAKE) *</label>
            <select
              name="ac"
              className="form-select"
              value={formData.ac}
              onChange={handleChange}
              style={{ fontWeight: 700 }}
            >
              <option value="Airbus">Airbus</option>
              <option value="Boeing">Boeing</option>
              <option value="ATR">ATR</option>
            </select>
          </div>

          {/* Aircraft Type */}
          <div className="form-group">
            <label className="form-label" style={{ fontWeight: 800 }}>A/C TYPE *</label>
            <select
              name="acType"
              className="form-select"
              value={formData.acType}
              onChange={handleChange}
              style={{ fontWeight: 700 }}
            >
              {availableTypes.map(t => <option key={t} value={t}>{t}</option>)}
            </select>
          </div>

          {/* TAT Days */}
          <div className="form-group">
            <label className="form-label" style={{ fontWeight: 800 }}>
              <Clock size={14} className="text-primary" />
              <span>TAT DURATION (DAYS) *</span>
            </label>
            <input
              type="number"
              name="tat"
              min="1"
              max="180"
              className="form-input font-mono"
              value={formData.tat}
              onChange={handleChange}
              style={{ fontWeight: 800, color: 'var(--color-navy)', fontSize: '1.05rem' }}
            />
          </div>

          {/* Maintenance Scope */}
          <div className="form-group">
            <label className="form-label" style={{ fontWeight: 800 }}>
              <Wrench size={14} className="text-primary" />
              <span>CHECK / SCOPE *</span>
            </label>
            <select
              name="check"
              className="form-select"
              value={formData.check}
              onChange={handleChange}
              style={{ fontWeight: 700 }}
            >
              {MAINTENANCE_TYPES.map(m => <option key={m} value={m}>{m}</option>)}
            </select>
          </div>

          {/* Check-in Date */}
          <div className="form-group">
            <label className="form-label" style={{ fontWeight: 800 }}>
              <Calendar size={14} className="text-primary" />
              <span>CHECK-IN (START DATE) *</span>
            </label>
            <input
              type="date"
              name="startDate"
              className="form-input font-mono"
              value={formData.startDate}
              onChange={handleChange}
              style={{ fontWeight: 800 }}
            />
          </div>

          {/* Check-out Date */}
          <div className="form-group">
            <label className="form-label" style={{ fontWeight: 800 }}>
              <Calendar size={14} className="text-primary" />
              <span>CHECK-OUT (END DATE) *</span>
            </label>
            <input
              type="date"
              name="endDate"
              className="form-input font-mono"
              value={formData.endDate}
              onChange={handleChange}
              style={{ fontWeight: 800 }}
            />
          </div>

          {/* Max Move Tolerance */}
          <div className="form-group">
            <label className="form-label" style={{ fontWeight: 800 }}>MAX MOVEMENTS ALLOWED</label>
            <select
              name="maxMovements"
              className="form-select"
              value={formData.maxMovements}
              onChange={handleChange}
              style={{ fontWeight: 700 }}
            >
              <option value="0">0 Moves (Single Bay Only)</option>
              <option value="1">Up to 1 Move (Max 2 Bays)</option>
              <option value="2">Up to 2 Moves (Max 3 Bays)</option>
              <option value="4">Up to 4 Moves (Flexible Multi-Bay)</option>
              <option value="6">Up to 6 Moves (Maximum Search)</option>
            </select>
          </div>
        </div>

        {/* Live Photo Strip & Calculate Action */}
        <div style={{ marginTop: '1.25rem', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', borderTop: '1px solid var(--color-slate-100)', paddingTop: '1rem' }}>
          {planespotterPhoto && planespotterPhoto.imageUrl ? (
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', backgroundColor: '#f0f9ff', padding: '0.4rem 0.8rem', borderRadius: 'var(--radius-md)', border: '1px solid #bae6fd' }}>
              <img
                src={planespotterPhoto.imageUrl}
                alt={formData.aircraftReg}
                style={{ width: '54px', height: '36px', objectFit: 'cover', borderRadius: '4px', border: '1px solid #0284c7' }}
              />
              <div style={{ fontSize: '0.75rem' }}>
                <div style={{ fontWeight: 800, color: 'var(--color-navy)' }}>{formData.aircraftReg} • {formData.acType}</div>
                <div style={{ color: '#0369a1' }}>Planespotters.net Live Verified • Photo by {planespotterPhoto.photographer || 'Contributor'}</div>
              </div>
            </div>
          ) : (
            <div style={{ fontSize: '0.8rem', color: 'var(--color-slate-500)', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <Info size={16} className="text-primary" />
              <span>Intelligent search will evaluate all 12 bays across {formData.tat} days from {formData.startDate} to {formData.endDate}.</span>
            </div>
          )}

          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleCalculateCombinations}
              disabled={isComputing}
              style={{
                fontWeight: 800,
                padding: '0.65rem 1.4rem',
                fontSize: '0.95rem',
                backgroundColor: '#0284c7',
                borderColor: '#0369a1',
                boxShadow: '0 4px 14px rgba(2, 132, 199, 0.3)'
              }}
            >
              <Zap size={18} />
              <span>{isComputing ? 'Computing All Combinations...' : 'Evaluate All 12-Hangar Combinations'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Results & Feasibility Evaluation Display */}
      {calculationResult && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {/* Aircraft Specification Summary Header matching prompt */}
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: 'var(--radius-lg)',
              padding: '1.25rem 1.5rem',
              border: '1px solid var(--color-slate-200)',
              boxShadow: 'var(--shadow-sm)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '1rem'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', flexWrap: 'wrap' }}>
              <div>
                <span className="detail-label" style={{ fontSize: '0.7rem', fontWeight: 800 }}>AIRCRAFT</span>
                <div style={{ fontFamily: 'var(--font-mono)', fontSize: '1.3rem', fontWeight: 900, color: 'var(--color-navy)' }}>
                  {calculationResult.aircraft?.reg || formData.aircraftReg}
                </div>
              </div>

              <div style={{ borderLeft: '1px solid var(--color-slate-200)', paddingLeft: '1.5rem' }}>
                <span className="detail-label" style={{ fontSize: '0.7rem', fontWeight: 800 }}>TAT DURATION</span>
                <div style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0284c7' }}>
                  {calculationResult.aircraft?.tat || formData.tat} Days
                </div>
              </div>

              <div style={{ borderLeft: '1px solid var(--color-slate-200)', paddingLeft: '1.5rem' }}>
                <span className="detail-label" style={{ fontSize: '0.7rem', fontWeight: 800 }}>CHECK-IN</span>
                <div style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--color-navy)' }}>
                  {calculationResult.aircraft?.checkIn}
                </div>
              </div>

              <div style={{ borderLeft: '1px solid var(--color-slate-200)', paddingLeft: '1.5rem' }}>
                <span className="detail-label" style={{ fontSize: '0.7rem', fontWeight: 800 }}>REQUIRED CHECK-OUT</span>
                <div style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--color-navy)' }}>
                  {calculationResult.aircraft?.checkOut}
                </div>
              </div>

              <div style={{ borderLeft: '1px solid var(--color-slate-200)', paddingLeft: '1.5rem' }}>
                <span className="detail-label" style={{ fontSize: '0.7rem', fontWeight: 800 }}>SCOPE</span>
                <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#475569' }}>
                  {calculationResult.aircraft?.check}
                </div>
              </div>
            </div>

            {calculationResult.success && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                <button
                  className="btn btn-outline btn-sm"
                  onClick={handleExportPlanExcel}
                  title="Export Current Selected Plan to Excel"
                  style={{ fontWeight: 700 }}
                >
                  <FileSpreadsheet size={16} style={{ color: '#059669' }} />
                  <span>Export Option #{selectedPlan?.optionId} (.xlsx)</span>
                </button>

                <button
                  className="btn btn-outline btn-sm"
                  onClick={handleExportPlanCSV}
                  title="Export to CSV"
                  style={{ fontWeight: 700 }}
                >
                  <Download size={16} />
                  <span>CSV</span>
                </button>
              </div>
            )}
          </div>

          {/* IF NO FEASIBLE COMBINATION EXISTS */}
          {!calculationResult.success ? (
            <div
              style={{
                backgroundColor: '#fef2f2',
                borderRadius: 'var(--radius-lg)',
                padding: '2rem',
                border: '2px solid #fecaca',
                textAlign: 'center',
                boxShadow: 'var(--shadow-sm)'
              }}
            >
              <AlertTriangle size={48} style={{ color: '#dc2626', margin: '0 auto 1rem auto' }} />
              <h3 style={{ fontFamily: 'var(--font-display)', fontSize: '1.4rem', fontWeight: 900, color: '#991b1b', marginBottom: '0.5rem' }}>
                No feasible hangar allocation found for the required period.
              </h3>
              <p style={{ fontSize: '0.95rem', color: '#b91c1c', maxWidth: '650px', margin: '0 auto 1.5rem auto' }}>
                {calculationResult.error || calculationResult.diagnostics?.reason}
              </p>

              {calculationResult.diagnostics?.bottleneckDates && calculationResult.diagnostics.bottleneckDates.length > 0 && (
                <div
                  style={{
                    backgroundColor: '#ffffff',
                    borderRadius: 'var(--radius-md)',
                    padding: '1.25rem',
                    maxWidth: '680px',
                    margin: '0 auto 1rem auto',
                    textAlign: 'left',
                    border: '1px solid #fca5a5'
                  }}
                >
                  <div style={{ fontWeight: 800, fontSize: '0.85rem', color: '#991b1b', marginBottom: '0.5rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                    <CalendarDays size={16} />
                    <span>Bottleneck Dates (All Hangar Bays 100% Fully Occupied / Capacity Reached):</span>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                    {calculationResult.diagnostics.bottleneckDates.map(d => (
                      <span
                        key={d}
                        style={{
                          backgroundColor: '#fee2e2',
                          color: '#991b1b',
                          padding: '0.25rem 0.6rem',
                          borderRadius: 'var(--radius-sm)',
                          fontSize: '0.75rem',
                          fontFamily: 'var(--font-mono)',
                          fontWeight: 700
                        }}
                      >
                        {formatDisplayDate(d)}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Intelligent Forward Suggestion Box */}
              {calculationResult.diagnostics?.suggestion && (
                <div
                  style={{
                    backgroundColor: '#f0fdf4',
                    border: '2px solid #86efac',
                    borderRadius: 'var(--radius-lg)',
                    padding: '1.25rem',
                    maxWidth: '680px',
                    margin: '0 auto',
                    textAlign: 'left',
                    boxShadow: '0 4px 15px rgba(22, 163, 74, 0.12)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.85rem'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <Sparkles size={18} style={{ color: '#16a34a' }} />
                      <span style={{ fontWeight: 800, color: '#14532d', fontSize: '0.95rem' }}>
                        Intelligent Schedule Recommendation
                      </span>
                    </div>
                    <span style={{ fontSize: '0.7rem', fontWeight: 800, backgroundColor: '#dcfce7', color: '#15803d', padding: '0.15rem 0.5rem', borderRadius: 'var(--radius-full)', border: '1px solid #bbf7d0' }}>
                      Max 6 Boeing & 6 Airbus Respected
                    </span>
                  </div>

                  <p style={{ margin: 0, fontSize: '0.85rem', color: '#166534', lineHeight: 1.5 }}>
                    {calculationResult.diagnostics.suggestion.message}
                  </p>

                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#ffffff', padding: '0.75rem 1rem', borderRadius: 'var(--radius-md)', border: '1px solid #bbf7d0', flexWrap: 'wrap', gap: '0.75rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '1rem', flexWrap: 'wrap' }}>
                      <div>
                        <div style={{ fontSize: '0.65rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Recommended Start</div>
                        <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '0.9rem' }}>
                          {calculationResult.diagnostics.suggestion.formattedStart}
                        </div>
                      </div>
                      <ArrowRight size={15} style={{ color: '#16a34a' }} />
                      <div>
                        <div style={{ fontSize: '0.65rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Recommended End</div>
                        <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '0.9rem' }}>
                          {calculationResult.diagnostics.suggestion.formattedEnd}
                        </div>
                      </div>
                      <div>
                        <div style={{ fontSize: '0.65rem', color: '#64748b', fontWeight: 700, textTransform: 'uppercase' }}>Assigned Bay</div>
                        <div style={{ fontWeight: 800, color: '#0369a1', fontSize: '0.9rem' }}>
                          Hangar {formatHangarId(calculationResult.diagnostics.suggestion.suggestedHangar)}
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => handleApplySuggestedDates(calculationResult.diagnostics.suggestion)}
                      style={{
                        backgroundColor: '#16a34a',
                        color: '#ffffff',
                        fontWeight: 800,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.35rem',
                        boxShadow: '0 2px 8px rgba(22, 163, 74, 0.3)'
                      }}
                    >
                      <Sparkles size={14} />
                      <span>Apply Recommended Dates</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            /* FEASIBLE PLANS FOUND */
            <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              {/* Feasible Options Selector Cards */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '1rem' }}>
                {calculationResult.plans.map((plan, idx) => {
                  const isSelected = selectedPlanIndex === idx;
                  const isOptimal = plan.movementsCount === 0;

                  return (
                    <div
                      key={plan.optionId}
                      onClick={() => setSelectedPlanIndex(idx)}
                      style={{
                        backgroundColor: isSelected ? '#f0f9ff' : '#ffffff',
                        border: isSelected ? '2px solid #0284c7' : '1px solid var(--color-slate-200)',
                        borderRadius: 'var(--radius-lg)',
                        padding: '1.25rem',
                        cursor: 'pointer',
                        transition: 'all 0.2s ease',
                        boxShadow: isSelected ? '0 6px 20px rgba(2, 132, 199, 0.15)' : 'var(--shadow-sm)',
                        position: 'relative'
                      }}
                    >
                      {/* Badge */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.75rem' }}>
                        <span
                          style={{
                            padding: '0.2rem 0.6rem',
                            borderRadius: 'var(--radius-full)',
                            fontSize: '0.725rem',
                            fontWeight: 800,
                            backgroundColor: isOptimal ? '#ecfdf5' : '#e0f2fe',
                            color: isOptimal ? '#059669' : '#0284c7',
                            border: `1px solid ${isOptimal ? '#a7f3d0' : '#bae6fd'}`
                          }}
                        >
                          {isOptimal ? '⭐ Recommended (0 Moves)' : `Option ${plan.optionId} • ${plan.movementsCount} Movement${plan.movementsCount === 1 ? '' : 's'}`}
                        </span>

                        <span style={{ fontSize: '0.75rem', fontWeight: 800, color: 'var(--color-navy)' }}>
                          {plan.totalDaysCovered} / {plan.requiredTatDays} Days (100%)
                        </span>
                      </div>

                      {/* Path summary */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexWrap: 'wrap', marginBottom: '0.75rem' }}>
                        {plan.segments.map((seg, sIdx) => (
                          <React.Fragment key={sIdx}>
                            <span
                              style={{
                                backgroundColor: isSelected ? '#0284c7' : '#081b33',
                                color: '#ffffff',
                                padding: '0.25rem 0.55rem',
                                borderRadius: 'var(--radius-sm)',
                                fontSize: '0.8rem',
                                fontWeight: 800,
                                fontFamily: 'var(--font-mono)'
                              }}
                            >
                              Bay {seg.hangarId}
                            </span>
                            {sIdx < plan.segments.length - 1 && (
                              <ArrowRight size={14} style={{ color: '#0284c7' }} />
                            )}
                          </React.Fragment>
                        ))}
                      </div>

                      {/* Brief description */}
                      <div style={{ fontSize: '0.775rem', color: 'var(--color-slate-600)' }}>
                        {plan.reasoning}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* View Switcher: Table View vs Visual 12-Hangar Timeline */}
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid var(--color-slate-200)', paddingBottom: '0.5rem' }}>
                <div className="view-mode-tabs">
                  <button
                    className={`view-tab ${activeTabMode === 'comparison' ? 'active' : ''}`}
                    onClick={() => setActiveTabMode('comparison')}
                  >
                    📋 Option #{selectedPlan?.optionId} Breakdown Table
                  </button>
                  <button
                    className={`view-tab ${activeTabMode === 'timeline' ? 'active' : ''}`}
                    onClick={() => setActiveTabMode('timeline')}
                  >
                    📊 Visual 12-Hangar Timeline Preview (Bays 1A–2F)
                  </button>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                  <button
                    className="btn btn-primary"
                    onClick={handleConfirmPlan}
                    disabled={isSaving}
                    style={{
                      fontWeight: 800,
                      padding: '0.55rem 1.25rem',
                      backgroundColor: '#059669',
                      borderColor: '#047857',
                      boxShadow: '0 4px 12px rgba(5, 150, 105, 0.3)'
                    }}
                  >
                    <CheckCircle2 size={18} />
                    <span>{isSaving ? 'Allocating & Saving...' : `Confirm & Book Plan #${selectedPlan?.optionId}`}</span>
                  </button>
                </div>
              </div>

              {/* 1. EXACT BREAKDOWN TABLE SPECIFIED BY USER */}
              {activeTabMode === 'comparison' && selectedPlan && (
                <div className="table-container" style={{ padding: '1.25rem', backgroundColor: '#ffffff', borderRadius: 'var(--radius-lg)' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1rem' }}>
                    <div>
                      <h4 style={{ fontFamily: 'var(--font-display)', fontSize: '1.1rem', fontWeight: 800, color: 'var(--color-navy)', margin: 0 }}>
                        {selectedPlan.name}
                      </h4>
                      <p style={{ fontSize: '0.8rem', color: 'var(--color-slate-600)', margin: '0.2rem 0 0 0' }}>
                        Exact movement sequence & continuous day distribution across GMR MRO bays
                      </p>
                    </div>

                    <div style={{ display: 'flex', gap: '1rem', alignItems: 'center' }}>
                      <div style={{ textAlign: 'right', fontSize: '0.8rem' }}>
                        <span className="text-muted">Total TAT Covered: </span>
                        <strong style={{ color: '#059669' }}>{selectedPlan.totalDaysCovered} Days (100%)</strong>
                      </div>
                      <div style={{ textAlign: 'right', fontSize: '0.8rem' }}>
                        <span className="text-muted">Bay Movements: </span>
                        <strong>{selectedPlan.movementsCount} Moves</strong>
                      </div>
                    </div>
                  </div>

                  <table className="data-table" style={{ width: '100%', fontSize: '0.85rem' }}>
                    <thead>
                      <tr style={{ backgroundColor: '#081b33', color: '#ffffff' }}>
                        <th style={{ padding: '0.75rem 1rem', textAlign: 'center', width: '80px' }}>Option</th>
                        <th style={{ padding: '0.75rem 1rem' }}>Hanger</th>
                        <th style={{ padding: '0.75rem 1rem' }}>From</th>
                        <th style={{ padding: '0.75rem 1rem' }}>To</th>
                        <th style={{ padding: '0.75rem 1rem', textAlign: 'center' }}>Days</th>
                        <th style={{ padding: '0.75rem 1rem' }}>Movement</th>
                        <th style={{ padding: '0.75rem 1rem' }}>Facility Complex</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedPlan.segments.map((row, rIdx) => (
                        <tr
                          key={rIdx}
                          style={{
                            borderBottom: '1px solid var(--color-slate-200)',
                            backgroundColor: rIdx % 2 === 0 ? '#ffffff' : '#f8fafc'
                          }}
                        >
                          <td style={{ padding: '0.75rem 1rem', textAlign: 'center', fontWeight: 800, color: 'var(--color-navy)' }}>
                            {row.optionNumber}
                          </td>
                          <td style={{ padding: '0.75rem 1rem', fontWeight: 800 }}>
                            <span
                              style={{
                                backgroundColor: '#081b33',
                                color: '#38bdf8',
                                padding: '0.25rem 0.65rem',
                                borderRadius: 'var(--radius-sm)',
                                fontFamily: 'var(--font-mono)'
                              }}
                            >
                              {row.hangar}
                            </span>
                          </td>
                          <td style={{ padding: '0.75rem 1rem', fontWeight: 700, color: 'var(--color-navy)' }}>
                            {row.from}
                          </td>
                          <td style={{ padding: '0.75rem 1rem', fontWeight: 700, color: 'var(--color-navy)' }}>
                            {row.to}
                          </td>
                          <td style={{ padding: '0.75rem 1rem', textAlign: 'center', fontWeight: 900, color: '#0284c7' }}>
                            {row.days}
                          </td>
                          <td style={{ padding: '0.75rem 1rem' }}>
                            <span
                              style={{
                                padding: '0.2rem 0.6rem',
                                borderRadius: 'var(--radius-full)',
                                fontSize: '0.75rem',
                                fontWeight: 800,
                                backgroundColor: row.isInitial ? '#ecfdf5' : '#fef3c7',
                                color: row.isInitial ? '#059669' : '#b45309',
                                border: `1px solid ${row.isInitial ? '#a7f3d0' : '#fde68a'}`
                              }}
                            >
                              {row.isInitial ? 'Initial' : 'Move'}
                            </span>
                          </td>
                          <td style={{ padding: '0.75rem 1rem', color: '#64748b', fontWeight: 600 }}>
                            {row.complex}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>

                  {/* Recommendation Metric Banner */}
                  <div
                    style={{
                      marginTop: '1.25rem',
                      padding: '1rem',
                      backgroundColor: '#f0fdf4',
                      borderRadius: 'var(--radius-md)',
                      border: '1px solid #bbf7d0',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      flexWrap: 'wrap',
                      gap: '1rem'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                      <CheckCircle2 size={20} style={{ color: '#059669' }} />
                      <div style={{ fontSize: '0.85rem', color: '#166534', fontWeight: 700 }}>
                        Feasibility Assessment: 100% of required {selectedPlan.requiredTatDays} TAT days verified without hangar overlap.
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '0.5rem' }}>
                      <span className="type-chip" style={{ backgroundColor: '#ffffff', color: '#059669', borderColor: '#86efac' }}>
                        Zero Double-Booking Conflicts
                      </span>
                      <span className="type-chip" style={{ backgroundColor: '#ffffff', color: '#0284c7', borderColor: '#93c5fd' }}>
                        {selectedPlan.uniqueHangarsCount} Hangars Used
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {/* 2. VISUAL 12-HANGAR TIMELINE GANTT PREVIEW */}
              {activeTabMode === 'timeline' && selectedPlan && (
                <div className="table-container" style={{ padding: '1.25rem', backgroundColor: '#ffffff', borderRadius: 'var(--radius-lg)', overflowX: 'auto' }}>
                  <div style={{ marginBottom: '1rem' }}>
                    <h4 style={{ fontFamily: 'var(--font-display)', fontSize: '1.1rem', fontWeight: 800, color: 'var(--color-navy)', margin: 0 }}>
                      12-Hangar Facility Schedule Visualization for Option #{selectedPlan.optionId}
                    </h4>
                    <p style={{ fontSize: '0.8rem', color: 'var(--color-slate-600)', margin: '0.2rem 0 0 0' }}>
                      Highlighting where {formData.aircraftReg} is docked across Bays 1A–2F in relation to existing fleet bookings.
                    </p>
                  </div>

                  <div className="gantt-container" style={{ borderRadius: 'var(--radius-md)', minWidth: '950px' }}>
                    {/* Header Row */}
                    <div className="gantt-header">
                      <div className="gantt-label-col" style={{ width: '130px', minWidth: '130px', backgroundColor: '#081b33', color: '#ffffff', fontWeight: 800 }}>
                        Hangar Bay
                      </div>
                      <div className="gantt-timeline-header">
                        {timelineDates.map((d, dIdx) => (
                          <div key={dIdx} className="gantt-header-cell">
                            <div style={{ fontWeight: 700 }}>{d.getDate()}</div>
                            <div style={{ fontSize: '0.65rem', opacity: 0.8 }}>
                              {d.toLocaleDateString('en-GB', { month: 'short' })}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* 12 Hangar Rows */}
                    {HANGAR_LIST.map((hCode) => {
                      const formattedCode = formatHangarId(hCode);
                      const mySegmentsInThisHangar = selectedPlan.segments.filter(s => s.hangarId === formattedCode);

                      return (
                        <div key={hCode} className="gantt-row">
                          <div
                            className="gantt-label-col"
                            style={{
                              width: '130px',
                              minWidth: '130px',
                              fontWeight: 800,
                              backgroundColor: mySegmentsInThisHangar.length > 0 ? '#e0f2fe' : '#ffffff',
                              color: 'var(--color-navy)'
                            }}
                          >
                            <span style={{ fontFamily: 'var(--font-mono)' }}>Bay {formattedCode}</span>
                            {mySegmentsInThisHangar.length > 0 && (
                              <span style={{ fontSize: '0.65rem', color: '#0284c7', marginLeft: '0.3rem', fontWeight: 900 }}>
                                ★
                              </span>
                            )}
                          </div>

                          <div className="gantt-timeline-cells" style={{ position: 'relative', display: 'flex', flex: 1 }}>
                            {timelineDates.map((d, dIdx) => {
                              const dIso = d.toISOString().split('T')[0];

                              // Check if proposed aircraft is in this hangar on dIso
                              const activeSeg = mySegmentsInThisHangar.find(s => {
                                const sStart = s.startISO.split('T')[0];
                                const sEnd = s.endISO.split('T')[0];
                                return dIso >= sStart && dIso <= sEnd;
                              });

                              // Check if existing aircraft is in this hangar on dIso
                              const existingBooking = allCurrentBookings.find(b => {
                                if (formatHangarId(b.hangarId) !== formattedCode) return false;
                                if (b.status === 'Cancelled' || b.status === 'Pending Approval') return false;
                                const bStart = b.startDate.split('T')[0];
                                const bEnd = b.endDate.split('T')[0];
                                return dIso >= bStart && dIso <= bEnd;
                              });

                              if (activeSeg) {
                                return (
                                  <div
                                    key={dIdx}
                                    style={{
                                      flex: 1,
                                      minWidth: '24px',
                                      height: '38px',
                                      backgroundColor: '#0284c7',
                                      borderRight: '1px solid rgba(255, 255, 255, 0.2)',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      color: '#ffffff',
                                      fontSize: '0.65rem',
                                      fontWeight: 800,
                                      title: `${formData.aircraftReg} (${activeSeg.movement})`
                                    }}
                                  >
                                    {dIdx % 4 === 0 ? formData.aircraftReg.slice(0, 4) : ''}
                                  </div>
                                );
                              }

                              if (existingBooking) {
                                return (
                                  <div
                                    key={dIdx}
                                    style={{
                                      flex: 1,
                                      minWidth: '24px',
                                      height: '38px',
                                      backgroundColor: '#cbd5e1',
                                      borderRight: '1px solid rgba(255, 255, 255, 0.4)',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      color: '#475569',
                                      fontSize: '0.625rem',
                                      fontWeight: 700
                                    }}
                                    title={`Occupied by ${existingBooking.aircraftReg} (${existingBooking.customer})`}
                                  >
                                    {dIdx % 5 === 0 ? existingBooking.aircraftReg.slice(0, 3) : ''}
                                  </div>
                                );
                              }

                              return (
                                <div
                                  key={dIdx}
                                  style={{
                                    flex: 1,
                                    minWidth: '24px',
                                    height: '38px',
                                    backgroundColor: '#ffffff',
                                    borderRight: '1px solid #f1f5f9'
                                  }}
                                />
                              );
                            })}
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {/* Legend */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '1.5rem', marginTop: '1rem', fontSize: '0.8rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <div style={{ width: '16px', height: '16px', backgroundColor: '#0284c7', borderRadius: '3px' }} />
                      <span style={{ fontWeight: 700, color: 'var(--color-navy)' }}>Proposed Aircraft: {formData.aircraftReg}</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <div style={{ width: '16px', height: '16px', backgroundColor: '#cbd5e1', borderRadius: '3px' }} />
                      <span style={{ color: '#475569', fontWeight: 600 }}>Existing Scheduled Aircraft</span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                      <div style={{ width: '16px', height: '16px', backgroundColor: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '3px' }} />
                      <span style={{ color: '#64748b' }}>Free Bay Availability</span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export default SmartHangarPlanner;

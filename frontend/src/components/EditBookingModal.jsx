import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Plane,
  Calendar,
  Clock,
  Building,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  Wrench,
  User,
  ArrowRight,
  ShieldCheck,
  RefreshCw,
  Sparkles,
  Layers,
  Check,
  Tag
} from 'lucide-react';
import {
  HANGAR_LIST,
  APRON_LIST,
  MAINTENANCE_TYPES,
  AIRCRAFT_DATA,
  formatHangarId,
  calculateEndDateFromTAT,
  calculateTATFromDates,
  checkBookingCollisions,
  updateBooking
} from '../services/bookingService';

const QUICK_TAT_PRESETS = [3, 5, 7, 10, 14, 20, 25, 30];

const formatNiceDate = (isoStr) => {
  if (!isoStr) return 'N/A';
  const d = new Date(isoStr);
  if (isNaN(d.getTime())) return isoStr;
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  }) + ' ' + d.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit'
  });
};

const EditBookingModal = ({ booking, onClose, onSaveSuccess, showToast }) => {
  if (!booking) return null;

  const initialTAT = booking.tatDays !== undefined && booking.tatDays !== null
    ? Number(booking.tatDays)
    : (booking.tat !== undefined && booking.tat !== null ? Number(booking.tat) : 6);

  const [formData, setFormData] = useState({
    id: booking.id,
    aircraftReg: booking.aircraftReg || '',
    operator: booking.operator || booking.customer || '',
    manufacturer: booking.manufacturer || booking.ac || 'Airbus',
    aircraftType: booking.aircraftType || booking.acType || 'A320 NEO',
    maintenanceType: booking.maintenanceType || booking.check || 'C-CHECK',
    hangarId: formatHangarId(booking.hangarId || '1A'),
    tat: initialTAT,
    startDate: booking.startDate ? String(booking.startDate).slice(0, 16) : '',
    endDate: booking.endDate ? String(booking.endDate).slice(0, 16) : '',
    engineerName: booking.engineerName || 'Eng. Technical Lead',
    status: booking.status || 'Reserved',
    remarks: booking.remarks || '',
    flightNo: booking.flightNo || ''
  });

  const [availableTypes, setAvailableTypes] = useState(() => AIRCRAFT_DATA[formData.manufacturer] || []);
  const [showCollisionDialog, setShowCollisionDialog] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Sync aircraft types when manufacturer changes
  useEffect(() => {
    const types = AIRCRAFT_DATA[formData.manufacturer] || [];
    setAvailableTypes(types);
    if (!types.includes(formData.aircraftType)) {
      setFormData(prev => ({ ...prev, aircraftType: types[0] || '' }));
    }
  }, [formData.manufacturer]);

  // Real-time Collision Detection
  const collisionState = useMemo(() => {
    if (!formData.startDate || !formData.endDate) {
      return { hasCollision: false, bayCollisions: [], availableAlternativeBays: [] };
    }
    return checkBookingCollisions({
      bookingId: formData.id,
      hangarId: formData.hangarId,
      startDate: formData.startDate,
      endDate: formData.endDate,
      manufacturer: formData.manufacturer,
      aircraftType: formData.aircraftType,
      tat: formData.tat
    });
  }, [
    formData.id,
    formData.hangarId,
    formData.startDate,
    formData.endDate,
    formData.manufacturer,
    formData.aircraftType,
    formData.tat
  ]);

  // Handler for TAT adjustment (e.g. changing to 20 days)
  const handleTATChange = (newTAT) => {
    const val = parseInt(newTAT, 10);
    const tatDays = isNaN(val) ? '' : Math.max(1, val);

    setFormData(prev => {
      let updatedEnd = prev.endDate;
      if (prev.startDate && tatDays) {
        updatedEnd = calculateEndDateFromTAT(prev.startDate, tatDays);
      }
      return {
        ...prev,
        tat: tatDays,
        endDate: updatedEnd,
        remarks: tatDays ? `${tatDays} Days` : prev.remarks
      };
    });
  };

  // Handler for Start Date change
  const handleStartDateChange = (val) => {
    setFormData(prev => {
      let updatedEnd = prev.endDate;
      if (val && prev.tat) {
        updatedEnd = calculateEndDateFromTAT(val, prev.tat);
      }
      return {
        ...prev,
        startDate: val,
        endDate: updatedEnd
      };
    });
  };

  // Handler for End Date change (recalculates TAT)
  const handleEndDateChange = (val) => {
    setFormData(prev => {
      let updatedTAT = prev.tat;
      if (prev.startDate && val) {
        updatedTAT = calculateTATFromDates(prev.startDate, val);
      }
      return {
        ...prev,
        endDate: val,
        tat: updatedTAT,
        remarks: updatedTAT ? `${updatedTAT} Days` : prev.remarks
      };
    });
  };

  // Perform Save with conflict evaluation
  const handleFormSubmit = async (e) => {
    if (e) e.preventDefault();

    if (!formData.startDate || !formData.endDate) {
      if (showToast) showToast('Please specify valid arrival and departure dates.', 'error');
      return;
    }

    // If collisions exist and user hasn't explicitly reviewed or forced
    if (collisionState.hasCollision) {
      setShowCollisionDialog(true);
      return;
    }

    await executeSave(formData);
  };

  // Execute Save payload to API and local state
  const executeSave = async (payloadToSave) => {
    setIsSaving(true);
    try {
      const payload = {
        ...payloadToSave,
        tat: payloadToSave.tat ? Number(payloadToSave.tat) : null,
        tatDays: payloadToSave.tat ? Number(payloadToSave.tat) : null,
        customer: payloadToSave.operator,
        ac: payloadToSave.manufacturer,
        acType: payloadToSave.aircraftType,
        check: payloadToSave.maintenanceType
      };

      const updated = await updateBooking(payload.id, payload);
      if (showToast) {
        showToast(
          `Booking ${updated.aircraftReg} updated successfully! TAT: ${updated.tatDays || updated.tat} Days in Hangar ${formatHangarId(updated.hangarId)}.`,
          'success'
        );
      }
      if (onSaveSuccess) onSaveSuccess(updated);
      onClose();
    } catch (err) {
      if (showToast) showToast(err.message || 'Failed to update booking.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  // Switch to conflict-free alternative bay and save immediately
  const handleSwitchBayAndSave = async (altBay) => {
    const updatedPayload = {
      ...formData,
      hangarId: altBay
    };
    setFormData(updatedPayload);
    setShowCollisionDialog(false);
    await executeSave(updatedPayload);
  };

  // Smart Hangar Transition Split-Bay Apply Handler
  const handleApplyTransitionPlan = async (targetBay) => {
    const plan = collisionState.smartTransitionPlan;
    if (!plan) return;
    const bayToMove = targetBay || plan.recommendedBay;
    const formattedBay = formatHangarId(bayToMove);

    let planRemark = '';
    let transitionData = null;

    if (plan.planType === 'SPLIT_BAY') {
      planRemark = `Smart Transition: Hangar ${plan.currentBay} (Days 1–${plan.safeDays}) ➔ Transfer on ${plan.splitDateFormatted} to ${formattedBay.startsWith('AP-') ? `Apron ${formattedBay}` : `Hangar ${formattedBay}`} (Days ${plan.safeDays + 1}–${formData.tat} / ${plan.remainingDays}d)`;
      transitionData = {
        type: 'SPLIT_BAY',
        phase1Bay: plan.currentBay,
        phase1Days: plan.safeDays,
        phase1Start: formData.startDate,
        phase1End: plan.splitDateISO,
        phase2Bay: formattedBay,
        phase2Days: plan.remainingDays,
        phase2Start: plan.splitDateISO,
        phase2End: formData.endDate,
        splitDate: plan.splitDateISO,
        splitDateFormatted: plan.splitDateFormatted
      };
    } else {
      planRemark = `Auto Switch: Reassigned to ${formattedBay} to clear collisions (${formData.tat} Days)`;
      transitionData = {
        type: 'FULL_SWITCH',
        reassignedBay: formattedBay
      };
    }

    const updatedPayload = {
      ...formData,
      hangarId: plan.planType === 'SPLIT_BAY' ? formatHangarId(plan.currentBay) : formattedBay,
      transitionPlan: transitionData,
      remarks: planRemark,
      status: 'Scheduled'
    };

    setFormData(updatedPayload);
    setShowCollisionDialog(false);
    await executeSave(updatedPayload);
  };

  // Force Save with 'Pending Approval' status
  const handleForceSaveAsPending = async () => {
    const updatedPayload = {
      ...formData,
      status: 'Pending Approval'
    };
    setFormData(updatedPayload);
    setShowCollisionDialog(false);
    await executeSave(updatedPayload);
  };

  return (
    <>
      <div className="modal-overlay" style={{ zIndex: 100 }}>
        <div className="modal-content" style={{ maxWidth: '680px', width: '100%', maxHeight: '92vh', overflowY: 'auto' }}>
          {/* Modal Header */}
          <div className="modal-header" style={{ borderBottom: '1px solid #e2e8f0', padding: '1.1rem 1.5rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <span className="reg-tag" style={{ fontSize: '0.95rem' }}>{formData.aircraftReg || 'VT-AC'}</span>
              <div>
                <h3 className="modal-title" style={{ fontSize: '1.15rem', color: '#0f172a', fontWeight: 800 }}>
                  Edit Booking & Modify TAT
                </h3>
                <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Work Order ID: #{formData.id}</span>
              </div>
            </div>
            <button className="close-btn" onClick={onClose}>
              <X size={18} />
            </button>
          </div>

          <form onSubmit={handleFormSubmit}>
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', padding: '1.5rem' }}>
              
              {/* Highlighted TAT (Turnaround Time) Modification Section */}
              <div style={{
                backgroundColor: '#f0f9ff',
                border: '1.5px solid #0284c7',
                borderRadius: 'var(--radius-md)',
                padding: '1.1rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.75rem'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                    <Clock size={18} style={{ color: '#0284c7' }} />
                    <span style={{ fontWeight: 800, color: '#0369a1', fontSize: '0.95rem' }}>
                      Turn Around Time (TAT) in Days
                    </span>
                  </div>
                  <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#0284c7', backgroundColor: '#e0f2fe', padding: '0.2rem 0.5rem', borderRadius: '4px' }}>
                    Target: {formData.tat} Days
                  </span>
                </div>

                <div style={{ display: 'flex', gap: '0.75rem', alignItems: 'center' }}>
                  <div style={{ position: 'relative', width: '130px' }}>
                    <input
                      type="number"
                      min="1"
                      max="365"
                      className="form-input"
                      value={formData.tat}
                      onChange={(e) => handleTATChange(e.target.value)}
                      style={{
                        fontSize: '1.2rem',
                        fontWeight: 800,
                        textAlign: 'center',
                        color: '#0369a1',
                        border: '2px solid #0284c7',
                        backgroundColor: '#ffffff'
                      }}
                      required
                    />
                  </div>

                  {/* Quick Preset Buttons (e.g. 20 Days for C-check) */}
                  <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', flex: 1 }}>
                    {QUICK_TAT_PRESETS.map(days => (
                      <button
                        type="button"
                        key={days}
                        className={`btn btn-sm ${Number(formData.tat) === days ? 'btn-primary' : 'btn-outline'}`}
                        style={{
                          fontSize: '0.75rem',
                          padding: '0.3rem 0.55rem',
                          fontWeight: 700,
                          borderRadius: '6px'
                        }}
                        onClick={() => handleTATChange(days)}
                      >
                        {days}d
                      </button>
                    ))}
                  </div>
                </div>

                <span style={{ fontSize: '0.75rem', color: '#475569' }}>
                  💡 Modifying TAT automatically recalibrates Departure Date & validates Hangar Bay collisions.
                </span>
              </div>

              {/* Real-time Collision Status Indicator Callout */}
              {collisionState.hasCollision ? (
                <div style={{
                  backgroundColor: '#fef2f2',
                  border: '1.5px solid #dc2626',
                  borderRadius: 'var(--radius-md)',
                  padding: '0.85rem 1rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: '0.75rem',
                  animation: 'fadeIn 0.2s ease'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                    <AlertTriangle size={20} style={{ color: '#dc2626', flexShrink: 0 }} />
                    <div>
                      <div style={{ fontWeight: 800, color: '#991b1b', fontSize: '0.85rem' }}>
                        COLLISION DETECTED IN HANGAR {formData.hangarId}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: '#b91c1c' }}>
                        Extended {formData.tat}-day interval overlaps with {collisionState.bayCollisions.length} active flight(s) in this bay.
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    className="btn btn-sm"
                    style={{
                      backgroundColor: '#dc2626',
                      color: '#ffffff',
                      fontWeight: 800,
                      fontSize: '0.75rem',
                      padding: '0.35rem 0.65rem',
                      whiteSpace: 'nowrap'
                    }}
                    onClick={() => setShowCollisionDialog(true)}
                  >
                    View Collisions ({collisionState.bayCollisions.length})
                  </button>
                </div>
              ) : (
                <div style={{
                  backgroundColor: '#ecfdf5',
                  border: '1.5px solid #059669',
                  borderRadius: 'var(--radius-md)',
                  padding: '0.75rem 1rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.6rem'
                }}>
                  <CheckCircle2 size={18} style={{ color: '#059669', flexShrink: 0 }} />
                  <span style={{ fontSize: '0.825rem', fontWeight: 700, color: '#065f46' }}>
                    ✓ Zero Collisions in Hangar {formData.hangarId} for {formData.tat} Days TAT.
                  </span>
                </div>
              )}

              {/* Form Grid */}
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                
                {/* Arrival Date */}
                <div className="form-group">
                  <label className="form-label" style={{ fontWeight: 700 }}>
                    Arrival Date & Time
                  </label>
                  <input
                    type="datetime-local"
                    className="form-input"
                    value={formData.startDate}
                    onChange={(e) => handleStartDateChange(e.target.value)}
                    required
                  />
                </div>

                {/* Departure Date */}
                <div className="form-group">
                  <label className="form-label" style={{ fontWeight: 700 }}>
                    Departure Date & Time
                  </label>
                  <input
                    type="datetime-local"
                    className="form-input"
                    value={formData.endDate}
                    onChange={(e) => handleEndDateChange(e.target.value)}
                    required
                  />
                </div>

                {/* Assigned Hangar Bay */}
                <div className="form-group">
                  <label className="form-label" style={{ fontWeight: 700 }}>
                    Assigned Hangar Bay
                  </label>
                  <select
                    className="form-select"
                    value={formData.hangarId}
                    onChange={(e) => setFormData({ ...formData, hangarId: e.target.value })}
                  >
                    {HANGAR_LIST.map(h => (
                      <option key={h} value={h}>Hangar {h}</option>
                    ))}
                    {APRON_LIST.map(ap => (
                      <option key={ap} value={ap}>Apron {ap}</option>
                    ))}
                  </select>
                </div>

                {/* Maintenance Scope */}
                <div className="form-group">
                  <label className="form-label" style={{ fontWeight: 700 }}>
                    Maintenance Check Scope
                  </label>
                  <select
                    className="form-select"
                    value={formData.maintenanceType}
                    onChange={(e) => setFormData({ ...formData, maintenanceType: e.target.value })}
                  >
                    {MAINTENANCE_TYPES.map(m => (
                      <option key={m} value={m}>{m}</option>
                    ))}
                  </select>
                </div>

                {/* Operator / Airline */}
                <div className="form-group">
                  <label className="form-label">Operator / Airline</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formData.operator}
                    onChange={(e) => setFormData({ ...formData, operator: e.target.value })}
                    required
                  />
                </div>

                {/* Aircraft Reg */}
                <div className="form-group">
                  <label className="form-label">Aircraft Reg</label>
                  <input
                    type="text"
                    className="form-input font-mono"
                    value={formData.aircraftReg}
                    onChange={(e) => setFormData({ ...formData, aircraftReg: e.target.value.toUpperCase() })}
                    required
                  />
                </div>

                {/* Aircraft Make */}
                <div className="form-group">
                  <label className="form-label">Manufacturer (A/C)</label>
                  <select
                    className="form-select"
                    value={formData.manufacturer}
                    onChange={(e) => setFormData({ ...formData, manufacturer: e.target.value })}
                  >
                    <option value="Airbus">Airbus</option>
                    <option value="Boeing">Boeing</option>
                    <option value="ATR">ATR</option>
                  </select>
                </div>

                {/* Aircraft Type */}
                <div className="form-group">
                  <label className="form-label">Aircraft Type</label>
                  <select
                    className="form-select"
                    value={formData.aircraftType}
                    onChange={(e) => setFormData({ ...formData, aircraftType: e.target.value })}
                  >
                    {availableTypes.map(t => (
                      <option key={t} value={t}>{t}</option>
                    ))}
                  </select>
                </div>

                {/* Lead Engineer */}
                <div className="form-group">
                  <label className="form-label">Lead Engineer</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formData.engineerName}
                    onChange={(e) => setFormData({ ...formData, engineerName: e.target.value })}
                  />
                </div>

                {/* Booking Status */}
                <div className="form-group">
                  <label className="form-label">Booking Status</label>
                  <select
                    className="form-select"
                    value={formData.status}
                    onChange={(e) => setFormData({ ...formData, status: e.target.value })}
                  >
                    <option value="Reserved">Reserved / Scheduled</option>
                    <option value="Maintenance In Progress">Maintenance In Progress</option>
                    <option value="Completed">Completed</option>
                    <option value="Tentative">Tentative</option>
                    <option value="Pending Approval">Pending Approval</option>
                  </select>
                </div>

                {/* Remarks */}
                <div className="form-group" style={{ gridColumn: 'span 2' }}>
                  <label className="form-label">Remarks / Work Order Notes</label>
                  <input
                    type="text"
                    className="form-input"
                    value={formData.remarks}
                    onChange={(e) => setFormData({ ...formData, remarks: e.target.value })}
                    placeholder="e.g. 20 Days TAT for C Check, Landing Gear Replacement"
                  />
                </div>
              </div>

              {/* Formatted Stay Interval Summary Footer */}
              <div style={{
                backgroundColor: '#f8fafc',
                padding: '0.75rem 1rem',
                borderRadius: 'var(--radius-md)',
                border: '1px solid #e2e8f0',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                fontSize: '0.85rem'
              }}>
                <span style={{ color: '#64748b', fontWeight: 600 }}>Scheduled Stay Window:</span>
                <span className="font-mono" style={{ fontWeight: 800, color: '#0f172a' }}>
                  {formatNiceDate(formData.startDate)} ➔ {formatNiceDate(formData.endDate)} ({formData.tat} Days)
                </span>
              </div>
            </div>

            {/* Modal Footer Buttons */}
            <div className="modal-footer" style={{ display: 'flex', justifyContent: 'space-between' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onClose}
                disabled={isSaving}
              >
                Cancel
              </button>

              <div style={{ display: 'flex', gap: '0.5rem' }}>
                {collisionState.hasCollision && (
                  <button
                    type="button"
                    className="btn"
                    style={{ backgroundColor: '#dc2626', color: '#ffffff', fontWeight: 700 }}
                    onClick={() => setShowCollisionDialog(true)}
                  >
                    <AlertTriangle size={15} />
                    <span>View Collisions ({collisionState.bayCollisions.length})</span>
                  </button>
                )}

                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={isSaving}
                  style={{ fontWeight: 800 }}
                >
                  {isSaving ? 'Saving Changes...' : 'Save Updated Booking'}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>

      {/* POP-UP MODAL: Collision Details & Resolution Dialog */}
      {showCollisionDialog && (
        <div className="modal-overlay" style={{ zIndex: 150 }}>
          <div className="modal-content" style={{
            maxWidth: '620px',
            border: '2px solid #dc2626',
            boxShadow: '0 25px 60px rgba(220, 38, 38, 0.4)'
          }}>
            {/* Header */}
            <div className="modal-header" style={{ backgroundColor: '#fef2f2', borderBottom: '1px solid #fecaca' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
                <AlertTriangle size={24} style={{ color: '#dc2626' }} />
                <div>
                  <h3 className="modal-title" style={{ color: '#dc2626', fontWeight: 800, fontSize: '1.2rem' }}>
                    Flight Schedule Collision Warning
                  </h3>
                  <span style={{ fontSize: '0.8rem', color: '#991b1b', fontWeight: 600 }}>
                    Direct overlap in Hangar {formData.hangarId} for {formData.tat} Days TAT
                  </span>
                </div>
              </div>
              <button className="close-btn" onClick={() => setShowCollisionDialog(false)}>
                <X size={18} />
              </button>
            </div>

            {/* Modal Body */}
            <div className="modal-body" style={{ padding: '1.5rem', display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
              
              {/* Context Summary Box */}
              <div style={{
                backgroundColor: '#fff1f2',
                borderRadius: 'var(--radius-md)',
                padding: '0.9rem 1.1rem',
                border: '1px solid #fecdd3',
                fontSize: '0.9rem',
                color: '#9f1239',
                lineHeight: 1.5
              }}>
                Extending Turnaround Time (TAT) to <strong>{formData.tat} Days</strong> for{' '}
                <strong>{formData.aircraftReg}</strong> ({formData.maintenanceType}) in{' '}
                <strong>Hangar {formData.hangarId}</strong> creates a conflict with{' '}
                <strong>{collisionState.bayCollisions.length} scheduled flight(s)</strong> during interval:
                <div className="font-mono" style={{ fontWeight: 800, marginTop: '0.4rem', color: '#881337' }}>
                  {formatNiceDate(formData.startDate)} ➔ {formatNiceDate(formData.endDate)}
                </div>
              </div>

              {/* LIST OF COLLIDING FLIGHTS */}
              <div>
                <span style={{
                  fontSize: '0.8rem',
                  fontWeight: 800,
                  textTransform: 'uppercase',
                  letterSpacing: '0.05em',
                  color: '#475569',
                  display: 'block',
                  marginBottom: '0.65rem'
                }}>
                  Colliding Flights in Hangar {formData.hangarId}:
                </span>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', maxHeight: '250px', overflowY: 'auto' }}>
                  {collisionState.bayCollisions.map((coll, idx) => (
                    <div
                      key={coll.id || idx}
                      style={{
                        backgroundColor: '#ffffff',
                        border: '1.5px solid #f87171',
                        borderRadius: 'var(--radius-md)',
                        padding: '1rem',
                        boxShadow: '0 2px 4px rgba(0,0,0,0.05)'
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '0.5rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <Plane size={18} style={{ color: '#dc2626' }} />
                          <div>
                            <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '0.95rem' }}>
                              Flight {coll.flightNo} &bull; <span className="font-mono" style={{ color: '#dc2626' }}>{coll.aircraftReg}</span>
                            </div>
                            <div style={{ fontSize: '0.775rem', color: '#64748b' }}>
                              {coll.operator} &bull; {coll.manufacturer} {coll.aircraftType}
                            </div>
                          </div>
                        </div>

                        <span className="status-badge occupied" style={{ fontSize: '0.725rem', backgroundColor: '#fee2e2', color: '#b91c1c' }}>
                          {coll.maintenanceType}
                        </span>
                      </div>

                      <div style={{
                        display: 'grid',
                        gridTemplateColumns: '1fr 1fr',
                        gap: '0.5rem',
                        backgroundColor: '#f8fafc',
                        padding: '0.65rem',
                        borderRadius: '6px',
                        fontSize: '0.775rem',
                        marginTop: '0.5rem'
                      }}>
                        <div>
                          <span style={{ color: '#64748b', display: 'block' }}>Scheduled Stay:</span>
                          <span className="font-mono" style={{ fontWeight: 700, color: '#334155' }}>
                            {formatNiceDate(coll.startDate)} ➔ {formatNiceDate(coll.endDate)}
                          </span>
                        </div>
                        <div>
                          <span style={{ color: '#dc2626', fontWeight: 700, display: 'block' }}>Conflict Overlap:</span>
                          <span className="font-mono" style={{ fontWeight: 800, color: '#dc2626' }}>
                            {coll.overlapDays} Days Direct Conflict
                          </span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* SMART HANGAR TRANSITION RECOMMENDATION PLAN */}
              {collisionState.smartTransitionPlan?.hasPlan && (
                <div style={{
                  backgroundColor: '#eff6ff',
                  border: '2px solid #2563eb',
                  borderRadius: 'var(--radius-md)',
                  padding: '1.1rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.85rem',
                  boxShadow: '0 4px 14px rgba(37, 99, 235, 0.18)'
                }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                      <Sparkles size={18} style={{ color: '#2563eb' }} />
                      <span style={{ fontWeight: 800, color: '#1e40af', fontSize: '0.9rem', textTransform: 'uppercase' }}>
                        Suggested Plan: Smart Hangar Transition
                      </span>
                    </div>
                    <span style={{ fontSize: '0.725rem', fontWeight: 800, backgroundColor: '#2563eb', color: '#ffffff', padding: '0.2rem 0.6rem', borderRadius: '999px' }}>
                      Recommended Solution
                    </span>
                  </div>

                  <div style={{ backgroundColor: '#ffffff', border: '1px solid #bfdbfe', borderRadius: '6px', padding: '0.75rem', fontSize: '0.825rem', color: '#0f172a', lineHeight: 1.45 }}>
                    {collisionState.smartTransitionPlan.headline}
                  </div>

                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{
                      justifyContent: 'center',
                      fontWeight: 800,
                      backgroundColor: '#2563eb',
                      borderColor: '#2563eb',
                      padding: '0.65rem 1rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      boxShadow: '0 3px 10px rgba(37, 99, 235, 0.3)'
                    }}
                    onClick={() => handleApplyTransitionPlan(collisionState.smartTransitionPlan.recommendedBay)}
                  >
                    <Sparkles size={16} />
                    <span>
                      {collisionState.smartTransitionPlan.planType === 'SPLIT_BAY'
                        ? `Apply Smart Transition Plan: Move to Hangar ${collisionState.smartTransitionPlan.recommendedBay} after Day ${collisionState.smartTransitionPlan.safeDays}`
                        : `Apply Plan: Reassign to Hangar ${collisionState.smartTransitionPlan.recommendedBay}`}
                    </span>
                  </button>
                </div>
              )}

              {/* RESOLUTION SECTION: Conflict-free alternative bays */}
              <div style={{
                backgroundColor: '#f8fafc',
                border: '1px solid #e2e8f0',
                borderRadius: 'var(--radius-md)',
                padding: '1rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.75rem'
              }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  <Sparkles size={16} style={{ color: '#0284c7' }} />
                  <span style={{ fontWeight: 800, color: '#0f172a', fontSize: '0.875rem' }}>
                    Recommended Action: Auto-Switch to Available Conflict-Free Bay
                  </span>
                </div>

                {collisionState.availableAlternativeBays && collisionState.availableAlternativeBays.length > 0 ? (
                  <>
                    <p style={{ fontSize: '0.8rem', color: '#475569', margin: 0 }}>
                      The following hangar bays have <strong>0 conflicts</strong> for this {formData.tat}-day period. Click to switch and save immediately:
                    </p>

                    <div style={{ display: 'flex', gap: '0.45rem', flexWrap: 'wrap' }}>
                      {collisionState.availableAlternativeBays.map(bay => (
                        <button
                          key={bay}
                          type="button"
                          className="btn btn-sm btn-outline"
                          style={{
                            borderColor: '#0284c7',
                            color: '#0369a1',
                            fontWeight: 700,
                            fontSize: '0.8rem',
                            padding: '0.35rem 0.75rem',
                            backgroundColor: '#f0f9ff'
                          }}
                          onClick={() => handleSwitchBayAndSave(bay)}
                        >
                          <Building size={14} />
                          <span>Hangar {bay} (Available)</span>
                        </button>
                      ))}
                    </div>
                  </>
                ) : (
                  <p style={{ fontSize: '0.8rem', color: '#dc2626', margin: 0 }}>
                    No other hangar bay is completely free during this entire {formData.tat}-day interval.
                  </p>
                )}
              </div>
            </div>

            {/* Modal Footer with Actions */}
            <div className="modal-footer" style={{ backgroundColor: '#fef2f2', borderTop: '1px solid #fecaca', display: 'flex', justifyContent: 'space-between' }}>
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setShowCollisionDialog(false)}
              >
                ↩️ Back to Edit TAT / Dates
              </button>

              <button
                type="button"
                className="btn"
                style={{ backgroundColor: '#d97706', color: '#ffffff', fontWeight: 700 }}
                onClick={handleForceSaveAsPending}
              >
                ⏳ Request Approval / Save as Pending
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default EditBookingModal;

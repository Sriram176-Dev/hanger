import React, { useState, useEffect, useMemo } from 'react';
import {
  Plane,
  Building,
  Wrench,
  User,
  Calendar,
  Clock,
  FileText,
  X,
  Building2,
  MapPin,
  ShieldCheck,
  ShieldAlert,
  Trash2,
  ExternalLink,
  Camera,
  Edit3,
  AlertTriangle,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
  Save,
  RotateCcw,
  Plus,
  Minus,
  Sparkles,
  Check,
  ChevronRight,
  Info
} from 'lucide-react';

import {
  formatHangarId,
  updateBookingStatus,
  updateBooking,
  checkBookingCollisions,
  calculateEndDateFromTAT,
  calculateTATFromDates,
  HANGAR_LIST,
  APRON_LIST
} from '../services/bookingService';
import { fetchAircraftPhoto, getAircraftPhotoSync } from '../services/planespottersService';

const QUICK_TAT_PRESETS = [3, 5, 7, 10, 14, 16, 20, 25, 30, 45];

const BookingDetailModal = ({
  booking,
  onClose,
  onEdit,
  onDelete,
  onUpdateSuccess,
  showToast
}) => {
  if (!booking) return null;

  // Active booking record in local state
  const [currentBooking, setCurrentBooking] = useState(booking);

  useEffect(() => {
    setCurrentBooking(booking);
  }, [booking]);

  // Compute baseline TAT in days from existing booking
  const initialTAT = useMemo(() => {
    if (booking?.tatDays !== undefined && booking?.tatDays !== null && !isNaN(Number(booking.tatDays))) {
      return Number(booking.tatDays);
    }
    if (booking?.tat !== undefined && booking?.tat !== null && !isNaN(Number(booking.tat))) {
      return Number(booking.tat);
    }
    if (booking?.remarks && typeof booking.remarks === 'string') {
      const match = booking.remarks.match(/(\d+)\s*(?:Days|Day|d)/i);
      if (match) return parseInt(match[1], 10);
    }
    if (booking?.startDate && booking?.endDate) {
      const diff = calculateTATFromDates(booking.startDate, booking.endDate);
      if (diff > 0) return diff;
    }
    return 6;
  }, [booking]);

  // Interactive TAT & Bay states
  const [tatDays, setTatDays] = useState(initialTAT);
  const [selectedBay, setSelectedBay] = useState(() => formatHangarId(booking?.hangarId || '1A'));
  const [chosenTransitionBay, setChosenTransitionBay] = useState(null);
  const [isSaving, setIsSaving] = useState(false);
  const [showCollisionModal, setShowCollisionModal] = useState(false);
  const [lastNotifiedCollision, setLastNotifiedCollision] = useState(null);

  const getOrdinal = (n) => {
    const s = ['th', 'st', 'nd', 'rd'];
    const v = n % 100;
    return n + (s[(v - 20) % 10] || s[v] || s[0]);
  };

  // Sync state whenever the booking changes
  useEffect(() => {
    setTatDays(initialTAT);
    setSelectedBay(formatHangarId(booking?.hangarId || '1A'));
    setChosenTransitionBay(null);
    setShowCollisionModal(false);
    setLastNotifiedCollision(null);
  }, [initialTAT, booking?.hangarId]);

  // Planespotters photo integration
  const [photoInfo, setPhotoInfo] = useState(() => getAircraftPhotoSync(currentBooking?.aircraftReg));
  const [loadingPhoto, setLoadingPhoto] = useState(!photoInfo);

  useEffect(() => {
    if (currentBooking?.aircraftReg) {
      const cached = getAircraftPhotoSync(currentBooking.aircraftReg);
      if (cached) {
        setPhotoInfo(cached);
        setLoadingPhoto(false);
      } else {
        setLoadingPhoto(true);
        fetchAircraftPhoto(currentBooking.aircraftReg).then(res => {
          setPhotoInfo(res);
          setLoadingPhoto(false);
        });
      }
    }
  }, [currentBooking?.aircraftReg]);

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

  // Recalculate Departure / End Date dynamically from Start Date & TAT Days
  const calculatedEndDate = useMemo(() => {
    if (!currentBooking?.startDate || !tatDays) return currentBooking?.endDate;
    return calculateEndDateFromTAT(currentBooking.startDate, tatDays);
  }, [currentBooking?.startDate, tatDays]);

  // Check for any modifications compared to the active record
  const initialBay = formatHangarId(booking?.hangarId || '1A');
  const hasTATChanged = Number(tatDays) !== Number(initialTAT);
  const hasBayChanged = selectedBay !== initialBay;
  const hasModifications = hasTATChanged || hasBayChanged;

  // Real-time Collision Detection
  const collisionState = useMemo(() => {
    if (!currentBooking?.startDate || !calculatedEndDate) {
      return { hasCollision: false, bayCollisions: [], availableAlternativeBays: [] };
    }
    return checkBookingCollisions({
      bookingId: currentBooking.id,
      hangarId: selectedBay,
      startDate: currentBooking.startDate,
      endDate: calculatedEndDate,
      manufacturer: currentBooking.manufacturer || currentBooking.ac || 'Airbus',
      aircraftType: currentBooking.aircraftType || currentBooking.acType || 'A320 NEO',
      tat: tatDays
    });
  }, [
    currentBooking?.id,
    selectedBay,
    currentBooking?.startDate,
    calculatedEndDate,
    currentBooking?.manufacturer,
    currentBooking?.ac,
    currentBooking?.aircraftType,
    currentBooking?.acType,
    tatDays
  ]);

  // Notify User dynamically via toast when collisions are triggered by TAT modification
  useEffect(() => {
    if (hasModifications && collisionState.hasCollision && collisionState.bayCollisions.length > 0) {
      const collisionKey = `${tatDays}-${selectedBay}-${collisionState.bayCollisions.length}`;
      if (lastNotifiedCollision !== collisionKey) {
        if (showToast) {
          showToast(
            `⚠️ Collision Warning: TAT of ${tatDays} Days causes overlap with ${collisionState.bayCollisions.length} aircraft in Hangar ${selectedBay}!`,
            'warning'
          );
        }
        setLastNotifiedCollision(collisionKey);
      }
    } else if (!collisionState.hasCollision) {
      setLastNotifiedCollision(null);
    }
  }, [
    hasModifications,
    collisionState.hasCollision,
    collisionState.bayCollisions.length,
    tatDays,
    selectedBay,
    showToast,
    lastNotifiedCollision
  ]);

  // Stepper handlers
  const handleIncrementTAT = () => {
    setTatDays(prev => Math.min(365, (Number(prev) || 1) + 1));
  };

  const handleDecrementTAT = () => {
    setTatDays(prev => Math.max(1, (Number(prev) || 1) - 1));
  };

  const handleCustomTATChange = (e) => {
    const raw = e.target.value;
    if (raw === '') {
      setTatDays('');
      return;
    }
    const val = parseInt(raw, 10);
    if (!isNaN(val)) {
      setTatDays(Math.max(1, Math.min(365, val)));
    }
  };

  const handleResetModifications = () => {
    setTatDays(initialTAT);
    setSelectedBay(initialBay);
    setShowCollisionModal(false);
  };

  // Save modified TAT to backend & persistence
  const executeSaveTAT = async (overrideStatus = null, overrideBay = null) => {
    if (!tatDays || tatDays < 1) {
      if (showToast) showToast('Please enter a valid turnaround time in days.', 'warning');
      return;
    }

    const bayToUse = overrideBay || selectedBay;
    const statusToUse =
      overrideStatus || (collisionState.hasCollision ? 'Pending Approval' : currentBooking.status);

    setIsSaving(true);
    try {
      const payload = {
        ...currentBooking,
        hangarId: formatHangarId(bayToUse),
        tat: Number(tatDays),
        tatDays: Number(tatDays),
        endDate: calculatedEndDate,
        status: statusToUse,
        remarks: `${tatDays} Days`
      };

      const updated = await updateBooking(currentBooking.id, payload);
      setCurrentBooking(updated);
      setSelectedBay(formatHangarId(updated.hangarId));
      setShowCollisionModal(false);

      if (showToast) {
        showToast(
          `TAT updated to ${tatDays} Days in Hangar ${formatHangarId(updated.hangarId)}! Scheduled until ${formatDate(calculatedEndDate)}.`,
          'success'
        );
      }
      if (onUpdateSuccess) {
        onUpdateSuccess(updated);
      }
    } catch (err) {
      if (showToast) {
        showToast(err.message || 'Failed to update TAT.', 'error');
      }
    } finally {
      setIsSaving(false);
    }
  };

  const effectiveTransitionBay =
    chosenTransitionBay ||
    collisionState.smartTransitionPlan?.recommendedBay ||
    (collisionState.availableAlternativeBays?.length > 0 ? collisionState.availableAlternativeBays[0] : '1B');

  const handleApplySmartTransitionPlan = async (targetBay) => {
    const plan = collisionState.smartTransitionPlan;
    if (!plan) return;
    const bayToMove = targetBay || effectiveTransitionBay;
    setIsSaving(true);
    try {
      let planRemark = '';
      let transitionData = null;

      if (plan.planType === 'SPLIT_BAY') {
        const formattedTargetBay = formatHangarId(bayToMove);
        planRemark = `Smart Transition: Hangar ${plan.currentBay} (Days 1–${plan.safeDays}) ➔ Transfer on ${plan.splitDateFormatted} to ${formattedTargetBay.startsWith('AP-') ? `Apron ${formattedTargetBay}` : `Hangar ${formattedTargetBay}`} (Days ${plan.safeDays + 1}–${tatDays} / ${plan.remainingDays}d)`;
        transitionData = {
          type: 'SPLIT_BAY',
          phase1Bay: plan.currentBay,
          phase1Days: plan.safeDays,
          phase1Start: currentBooking.startDate,
          phase1End: plan.splitDateISO,
          phase2Bay: formattedTargetBay,
          phase2Days: plan.remainingDays,
          phase2Start: plan.splitDateISO,
          phase2End: calculatedEndDate,
          splitDate: plan.splitDateISO,
          splitDateFormatted: plan.splitDateFormatted
        };
      } else {
        const formattedTargetBay = formatHangarId(bayToMove);
        planRemark = `Auto Switch: Reassigned to ${formattedTargetBay} to clear collisions (${tatDays} Days)`;
        transitionData = {
          type: 'FULL_SWITCH',
          reassignedBay: formattedTargetBay
        };
      }

      const payload = {
        ...currentBooking,
        hangarId: plan.planType === 'SPLIT_BAY' ? formatHangarId(plan.currentBay) : formatHangarId(bayToMove),
        tat: Number(tatDays),
        tatDays: Number(tatDays),
        endDate: calculatedEndDate,
        transitionPlan: transitionData,
        remarks: planRemark,
        status: 'Scheduled'
      };

      const updated = await updateBooking(currentBooking.id, payload);
      setCurrentBooking(updated);
      setSelectedBay(formatHangarId(payload.hangarId));
      setShowCollisionModal(false);

      if (showToast) {
        if (plan.planType === 'SPLIT_BAY') {
          showToast(
            `🚀 Smart Plan Applied! Stay in Hangar ${plan.currentBay} for ${plan.safeDays} Days, then after Day ${plan.safeDays} (${plan.splitDateFormatted}) change your hangar to ${bayToMove.startsWith('AP-') ? `Apron ${bayToMove}` : `Hangar ${bayToMove}`}.`,
            'success'
          );
        } else {
          showToast(
            `✓ Successfully reassigned to conflict-free ${bayToMove} for ${tatDays} Days!`,
            'success'
          );
        }
      }
      if (onUpdateSuccess) {
        onUpdateSuccess(updated);
      }
    } catch (err) {
      if (showToast) showToast(err.message || 'Failed to apply smart transition plan.', 'error');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveClick = () => {
    if (collisionState.hasCollision) {
      setShowCollisionModal(true);
    } else {
      executeSaveTAT();
    }
  };

  // Quick Status Updater with smooth React update
  const handleStatusChange = async (newStatusVal) => {
    try {
      const updated = await updateBookingStatus(currentBooking.id, newStatusVal);
      setCurrentBooking(prev => ({ ...prev, status: newStatusVal }));
      if (showToast) {
        showToast(`Booking status updated to "${newStatusVal}"!`, 'success');
      }
      if (onUpdateSuccess) {
        onUpdateSuccess(updated || { ...currentBooking, status: newStatusVal });
      }
    } catch (err) {
      if (showToast) showToast(err.message || 'Failed to update status.', 'error');
    }
  };

  const hCode = formatHangarId(selectedBay);
  const activeImageUrl =
    currentBooking.imageUrl && !currentBooking.imageUrl.startsWith('./assets/')
      ? currentBooking.imageUrl
      : photoInfo?.imageUrl || null;
  const photoLink =
    photoInfo?.link ||
    currentBooking.photoLink ||
    (currentBooking.aircraftReg
      ? `https://www.planespotters.net/search?q=${encodeURIComponent(currentBooking.aircraftReg)}`
      : null);
  const photographer = photoInfo?.photographer || currentBooking.photoCredit || null;

  return (
    <div className="modal-overlay" style={{ zIndex: 100 }}>
      <div className="modal-content" style={{ maxWidth: '680px', width: '100%', maxHeight: '92vh', overflowY: 'auto' }}>
        {/* Modal Header */}
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <span className="reg-tag">{currentBooking.aircraftReg}</span>
            <span className="modal-title" style={{ fontSize: '1.1rem' }}>
              Work Order Specification #{currentBooking.id}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            {onEdit && (
              <button
                className="btn btn-outline btn-sm"
                onClick={() => {
                  onEdit(currentBooking);
                  onClose();
                }}
                style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.35rem', padding: '0.35rem 0.75rem' }}
                title="Open Full Edit Form"
              >
                <Edit3 size={14} />
                <span>Full Edit</span>
              </button>
            )}
            <button className="close-btn" onClick={onClose}>
              <X size={18} />
            </button>
          </div>
        </div>

        {/* Aircraft Image Hero Banner */}
        <div style={{ position: 'relative', height: '190px', width: '100%', overflow: 'hidden', backgroundColor: '#0f172a' }}>
          {activeImageUrl ? (
            <img
              src={activeImageUrl}
              alt={`${currentBooking.aircraftReg} ${currentBooking.aircraftType}`}
              style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            />
          ) : (
            <div
              style={{
                width: '100%',
                height: '100%',
                display: 'flex',
                flexDirection: 'column',
                alignItems: 'center',
                justifyContent: 'center',
                background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
                color: '#94a3b8',
                gap: '0.5rem'
              }}
            >
              <Plane size={36} style={{ color: '#38bdf8', opacity: 0.8 }} />
              <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>
                {currentBooking.manufacturer} {currentBooking.aircraftType} &bull; {currentBooking.aircraftReg}
              </span>
              {loadingPhoto && (
                <span style={{ fontSize: '0.75rem', color: '#64748b' }}>Searching Planespotters.net...</span>
              )}
            </div>
          )}

          {/* Registration & Aircraft Chip */}
          <div style={{ position: 'absolute', bottom: 12, left: 16, display: 'flex', gap: '0.5rem', alignItems: 'center', zIndex: 2 }}>
            <span
              className="reg-tag"
              style={{ fontSize: '1rem', backgroundColor: 'rgba(255,255,255,0.95)', boxShadow: '0 2px 6px rgba(0,0,0,0.2)' }}
            >
              {currentBooking.aircraftReg}
            </span>
            <span
              className={`type-chip ${(currentBooking.manufacturer || '').toLowerCase()}`}
              style={{ fontSize: '0.85rem', padding: '0.3rem 0.65rem' }}
            >
              {currentBooking.manufacturer} {currentBooking.aircraftType}
            </span>
          </div>

          {/* Planespotters Attribution Badge */}
          {photoLink && (
            <div style={{ position: 'absolute', bottom: 12, right: 16, zIndex: 2 }}>
              <a
                href={photoLink}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.35rem',
                  backgroundColor: 'rgba(15, 23, 42, 0.85)',
                  backdropFilter: 'blur(4px)',
                  color: '#e2e8f0',
                  padding: '0.25rem 0.6rem',
                  borderRadius: '6px',
                  fontSize: '0.725rem',
                  textDecoration: 'none',
                  border: '1px solid rgba(255,255,255,0.15)'
                }}
                title="View original high-res photo on Planespotters.net"
              >
                <Camera size={12} style={{ color: '#38bdf8' }} />
                <span>Photo: {photographer || 'Planespotters'}</span>
                <ExternalLink size={10} style={{ opacity: 0.8 }} />
              </a>
            </div>
          )}

          <div style={{ position: 'absolute', top: 12, right: 16, zIndex: 2 }}>
            <span
              className="status-badge available"
              style={{ fontSize: '0.75rem', padding: '0.25rem 0.65rem', backgroundColor: 'rgba(255,255,255,0.95)', boxShadow: '0 2px 4px rgba(0,0,0,0.15)' }}
            >
              <ShieldCheck size={14} /> {currentBooking.status || 'Reserved'}
            </span>
          </div>
        </div>

        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem', padding: '1.25rem' }}>
          {/* Top Banner - Assigned Bay */}
          <div
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: '0.9rem 1.1rem',
              backgroundColor: collisionState.hasCollision ? '#fff1f2' : 'var(--color-slate-100)',
              borderRadius: 'var(--radius-md)',
              border: collisionState.hasCollision ? '1.5px solid #fecdd3' : '1px solid #e2e8f0',
              transition: 'all 0.25s ease'
            }}
          >
            <div>
              <span className="detail-label" style={{ color: collisionState.hasCollision ? '#be123c' : 'var(--color-slate-600)' }}>
                Assigned Facility Slot
              </span>
              <div
                style={{
                  fontSize: '1.25rem',
                  fontWeight: 800,
                  color: hCode === 'Unassigned' ? '#d97706' : (collisionState.hasCollision ? '#e11d48' : 'var(--color-primary-dark)'),
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.5rem'
                }}
              >
                <Building size={20} />
                <span>{hCode.startsWith('AP-') ? `Apron ${hCode}` : (hCode === 'Unassigned' ? 'Unassigned' : `Hangar ${hCode}`)}</span>
              </div>
            </div>

            {/* Bay Switcher Pill */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
              <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b' }}>Change Bay:</span>
              <select
                className="form-select"
                value={selectedBay}
                onChange={(e) => setSelectedBay(e.target.value)}
                style={{
                  fontSize: '0.8rem',
                  padding: '0.3rem 0.6rem',
                  fontWeight: 700,
                  borderRadius: '6px',
                  border: '1.5px solid #cbd5e1',
                  backgroundColor: '#ffffff'
                }}
              >
                <optgroup label="Hangar Bays">
                  {HANGAR_LIST.map(h => (
                    <option key={h} value={h}>Hangar {h}</option>
                  ))}
                </optgroup>
                <optgroup label="Apron Parking">
                  {APRON_LIST.map(ap => (
                    <option key={ap} value={ap}>Apron {ap}</option>
                  ))}
                </optgroup>
              </select>
            </div>
          </div>

          {/* Details Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.85rem' }}>
            <div className="card-detail-row">
              <span className="detail-label">Operator / Airline</span>
              <span className="detail-value" style={{ fontWeight: 600, color: 'var(--color-navy)' }}>
                {currentBooking.operator || currentBooking.customer || 'Commercial Airline'}
              </span>
            </div>

            <div className="card-detail-row">
              <span className="detail-label">Maintenance Scope</span>
              <span className="detail-value" style={{ fontWeight: 600 }}>
                {currentBooking.maintenanceType || currentBooking.check || 'C-CHECK'}
              </span>
            </div>

            <div className="card-detail-row">
              <span className="detail-label">Lead Engineer In Charge</span>
              <span className="detail-value">{currentBooking.engineerName || 'Eng. Technical Lead'}</span>
            </div>

            <div className="card-detail-row">
              <span className="detail-label">System Record Date</span>
              <span className="detail-value text-sm font-mono">{formatDate(currentBooking.createdAt)}</span>
            </div>

            {/* Active Split Hangar / Smart Transition Plan Banner */}
            {currentBooking.transitionPlan && (
              <div
                style={{
                  gridColumn: 'span 2',
                  backgroundColor: '#eff6ff',
                  border: '1.5px solid #60a5fa',
                  borderRadius: 'var(--radius-md)',
                  padding: '0.85rem 1rem',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '0.75rem',
                  boxShadow: '0 2px 6px rgba(37, 99, 235, 0.08)'
                }}
              >
                <Sparkles size={20} style={{ color: '#2563eb', flexShrink: 0 }} />
                <div style={{ fontSize: '0.825rem', color: '#1e3a8a', lineHeight: 1.45 }}>
                  <div style={{ fontWeight: 800, color: '#1e40af', marginBottom: '0.15rem' }}>
                    Active Smart Hangar Transition Plan ({currentBooking.remarks || 'Split Stay'})
                  </div>
                  {currentBooking.transitionPlan.type === 'SPLIT_BAY' ? (
                    <div>
                      Phase 1 in <strong>Hangar {currentBooking.transitionPlan.phase1Bay}</strong> ({currentBooking.transitionPlan.phase1Days} Days) &bull;{' '}
                      <span style={{ color: '#2563eb', fontWeight: 800 }}>
                        Change Hangar after Day {currentBooking.transitionPlan.phase1Days} ({currentBooking.transitionPlan.splitDateFormatted})
                      </span>{' '}
                      &bull; Phase 2 in <strong>{currentBooking.transitionPlan.phase2Bay.startsWith('AP-') ? `Apron ${currentBooking.transitionPlan.phase2Bay}` : `Hangar ${currentBooking.transitionPlan.phase2Bay}`}</strong> ({currentBooking.transitionPlan.phase2Days} Days)
                    </div>
                  ) : (
                    <div>Reassigned to <strong>Hangar {currentBooking.transitionPlan.reassignedBay}</strong></div>
                  )}
                </div>
              </div>
            )}

            {/* Scheduled Stay Interval with Real-time End Date Recalculation */}
            <div className="card-detail-row" style={{ gridColumn: 'span 2' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.35rem' }}>
                <span className="detail-label">Scheduled Stay Interval</span>
                {hasTATChanged && (
                  <span
                    style={{
                      fontSize: '0.725rem',
                      fontWeight: 800,
                      padding: '0.15rem 0.55rem',
                      borderRadius: '999px',
                      backgroundColor: tatDays > initialTAT ? '#fef3c7' : '#ecfdf5',
                      color: tatDays > initialTAT ? '#b45309' : '#047857',
                      border: `1px solid ${tatDays > initialTAT ? '#fde68a' : '#a7f3d0'}`
                    }}
                  >
                    {tatDays > initialTAT ? `+${tatDays - initialTAT}d extended` : `${tatDays - initialTAT}d shortened`}
                  </span>
                )}
              </div>
              <div
                className="font-mono"
                style={{
                  backgroundColor: '#ffffff',
                  padding: '0.65rem 0.85rem',
                  borderRadius: 'var(--radius-md)',
                  border: hasTATChanged ? '1.5px solid #0284c7' : '1px solid var(--color-slate-200)',
                  fontWeight: 700,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  boxShadow: hasTATChanged ? '0 0 0 3px rgba(2, 132, 199, 0.1)' : 'none'
                }}
              >
                <span>
                  {formatDate(currentBooking.startDate)} <span style={{ color: '#0284c7', margin: '0 0.35rem' }}>➔</span> {formatDate(calculatedEndDate)}
                </span>
                {hasTATChanged && (
                  <span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 500 }}>
                    (Original end: {formatDate(currentBooking.endDate).split(' ')[0]})
                  </span>
                )}
              </div>
            </div>

            {/* ============================================================== */}
            {/* INTERACTIVE TAT (TURN AROUND TIME) EDIT OPTION & COLLISION HUB */}
            {/* ============================================================== */}
            <div
              className="card-detail-row"
              style={{
                gridColumn: 'span 2',
                backgroundColor: collisionState.hasCollision ? '#fff7ed' : (hasModifications ? '#f0f9ff' : '#f8fafc'),
                border: `2px solid ${collisionState.hasCollision ? '#ea580c' : (hasModifications ? '#0284c7' : '#bae6fd')}`,
                borderRadius: 'var(--radius-md)',
                padding: '1.1rem',
                display: 'flex',
                flexDirection: 'column',
                gap: '0.85rem',
                transition: 'all 0.25s ease',
                boxShadow: collisionState.hasCollision
                  ? '0 4px 15px rgba(234, 88, 12, 0.15)'
                  : (hasModifications ? '0 4px 15px rgba(2, 132, 199, 0.12)' : 'none')
              }}
            >
              {/* TAT Header with modification indicator */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem' }}>
                  <Clock size={18} style={{ color: collisionState.hasCollision ? '#ea580c' : '#0284c7' }} />
                  <span style={{ fontWeight: 800, color: collisionState.hasCollision ? '#c2410c' : '#0369a1', fontSize: '0.95rem' }}>
                    TAT (Turn Around Time)
                  </span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                  {hasTATChanged ? (
                    <span
                      style={{
                        fontSize: '0.75rem',
                        fontWeight: 800,
                        backgroundColor: '#e0f2fe',
                        color: '#0369a1',
                        padding: '0.2rem 0.6rem',
                        borderRadius: '999px',
                        border: '1px solid #7dd3fc',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '0.3rem'
                      }}
                    >
                      <Sparkles size={12} />
                      Modified: {initialTAT}d ➔ {tatDays}d
                    </span>
                  ) : (
                    <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b' }}>
                      Baseline: {initialTAT} Days
                    </span>
                  )}
                </div>
              </div>

              {/* Stepper & Number Input Controller */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
                <div style={{ display: 'inline-flex', alignItems: 'center', backgroundColor: '#ffffff', borderRadius: '8px', border: '2px solid #0284c7', overflow: 'hidden' }}>
                  <button
                    type="button"
                    onClick={handleDecrementTAT}
                    disabled={Number(tatDays) <= 1}
                    style={{
                      border: 'none',
                      backgroundColor: '#f1f5f9',
                      padding: '0.55rem 0.75rem',
                      cursor: Number(tatDays) <= 1 ? 'not-allowed' : 'pointer',
                      color: '#0f172a',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      transition: 'background-color 0.15s'
                    }}
                    title="Decrease 1 Day"
                  >
                    <Minus size={16} />
                  </button>

                  <div style={{ position: 'relative', width: '90px' }}>
                    <input
                      type="number"
                      min="1"
                      max="365"
                      value={tatDays}
                      onChange={handleCustomTATChange}
                      style={{
                        width: '100%',
                        border: 'none',
                        outline: 'none',
                        textAlign: 'center',
                        fontSize: '1.25rem',
                        fontWeight: 900,
                        color: '#0369a1',
                        padding: '0.35rem 0',
                        backgroundColor: 'transparent'
                      }}
                      title="Enter custom TAT in days"
                    />
                  </div>

                  <button
                    type="button"
                    onClick={handleIncrementTAT}
                    disabled={Number(tatDays) >= 365}
                    style={{
                      border: 'none',
                      backgroundColor: '#f1f5f9',
                      padding: '0.55rem 0.75rem',
                      cursor: 'pointer',
                      color: '#0f172a',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      transition: 'background-color 0.15s'
                    }}
                    title="Increase 1 Day"
                  >
                    <Plus size={16} />
                  </button>
                </div>

                <span style={{ fontSize: '0.95rem', fontWeight: 800, color: '#0369a1' }}>Days</span>

                {/* Quick Preset Buttons */}
                <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', flex: 1 }}>
                  {QUICK_TAT_PRESETS.map(days => {
                    const isSelected = Number(tatDays) === days;
                    return (
                      <button
                        type="button"
                        key={days}
                        onClick={() => setTatDays(days)}
                        className={`btn btn-sm ${isSelected ? 'btn-primary' : 'btn-outline'}`}
                        style={{
                          fontSize: '0.75rem',
                          padding: '0.3rem 0.55rem',
                          fontWeight: 700,
                          borderRadius: '6px',
                          backgroundColor: isSelected ? '#0284c7' : '#ffffff',
                          borderColor: isSelected ? '#0284c7' : '#cbd5e1',
                          color: isSelected ? '#ffffff' : '#334155'
                        }}
                      >
                        {days}d
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* ======================================================= */}
              {/* REAL-TIME COLLISION NOTIFICATION BANNER                 */}
              {/* ======================================================= */}
              {collisionState.hasCollision ? (
                <div
                  style={{
                    backgroundColor: '#fef2f2',
                    border: '1.5px solid #dc2626',
                    borderRadius: '8px',
                    padding: '0.85rem 1rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '0.65rem',
                    animation: 'fadeIn 0.25s ease'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '0.75rem' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem' }}>
                      <AlertTriangle size={20} style={{ color: '#dc2626', flexShrink: 0 }} />
                      <div>
                        <div style={{ fontWeight: 800, color: '#991b1b', fontSize: '0.875rem' }}>
                          SCHEDULE COLLISION DETECTED IN HANGAR {selectedBay}!
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#b91c1c' }}>
                          Changing TAT to {tatDays} Days ({formatDate(currentBooking.startDate).split(' ')[0]} ➔ {formatDate(calculatedEndDate).split(' ')[0]}) overlaps with {collisionState.bayCollisions.length} active scheduled flight(s) in this bay.
                        </div>
                      </div>
                    </div>

                    <span
                      style={{
                        backgroundColor: '#dc2626',
                        color: '#ffffff',
                        fontSize: '0.7rem',
                        fontWeight: 800,
                        padding: '0.2rem 0.55rem',
                        borderRadius: '999px',
                        whiteSpace: 'nowrap'
                      }}
                    >
                      {collisionState.bayCollisions.length} Overlap(s)
                    </span>
                  </div>

                  {/* Overlapping Flights Detailed List */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', marginTop: '0.2rem' }}>
                    {collisionState.bayCollisions.map((coll, idx) => (
                      <div
                        key={coll.id || idx}
                        style={{
                          backgroundColor: '#ffffff',
                          border: '1px solid #fecaca',
                          borderRadius: '6px',
                          padding: '0.5rem 0.75rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          fontSize: '0.75rem'
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <span className="reg-tag" style={{ fontSize: '0.7rem', padding: '0.15rem 0.4rem' }}>
                            {coll.aircraftReg}
                          </span>
                          <span style={{ fontWeight: 700, color: '#1e293b' }}>
                            {coll.operator} &bull; {coll.maintenanceType}
                          </span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', color: '#b91c1c', fontWeight: 700 }}>
                          <span>{formatDate(coll.startDate).split(' ')[0]} ➔ {formatDate(coll.endDate).split(' ')[0]}</span>
                          <span style={{ backgroundColor: '#fee2e2', padding: '0.1rem 0.4rem', borderRadius: '4px' }}>
                            {coll.overlapDays}d overlap
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Station Capacity Limit Warning */}
                  {collisionState.hasCapacityCollision && (
                    <div style={{ fontSize: '0.75rem', color: '#b45309', backgroundColor: '#fef3c7', padding: '0.4rem 0.65rem', borderRadius: '6px', border: '1px solid #fde68a' }}>
                      ⚠️ <strong>Station Limit Exceeded:</strong> {collisionState.capacityCollision?.message}
                    </div>
                  )}

                  {/* ============================================================== */}
                  {/* 💡 AI SUGGESTED SMART HANGAR TRANSITION / SPLIT-BAY PLAN       */}
                  {/* ============================================================== */}
                  {collisionState.smartTransitionPlan?.hasPlan && (
                    <div
                      style={{
                        backgroundColor: '#eff6ff',
                        border: '2px solid #2563eb',
                        borderRadius: '10px',
                        padding: '1.1rem',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '0.85rem',
                        boxShadow: '0 6px 20px rgba(37, 99, 235, 0.18)',
                        position: 'relative',
                        overflow: 'hidden',
                        marginTop: '0.5rem'
                      }}
                    >
                      {/* Decorative Accent Ribbon */}
                      <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: '4px', background: 'linear-gradient(90deg, #2563eb 0%, #38bdf8 50%, #059669 100%)' }} />

                      {/* Plan Card Header */}
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                          <Sparkles size={18} style={{ color: '#2563eb' }} />
                          <span style={{ fontWeight: 800, fontSize: '0.875rem', color: '#1e40af', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                            Suggested Plan: Smart Hangar Transition
                          </span>
                        </div>
                        <span
                          style={{
                            fontSize: '0.725rem',
                            fontWeight: 800,
                            backgroundColor: '#2563eb',
                            color: '#ffffff',
                            padding: '0.2rem 0.65rem',
                            borderRadius: '999px',
                            boxShadow: '0 1px 3px rgba(0,0,0,0.1)'
                          }}
                        >
                          Recommended Solution
                        </span>
                      </div>

                      {/* Plan Headline Callout */}
                      <div
                        style={{
                          backgroundColor: '#ffffff',
                          border: '1.5px solid #bfdbfe',
                          borderRadius: '8px',
                          padding: '0.8rem 1rem',
                          fontSize: '0.85rem',
                          lineHeight: 1.5,
                          color: '#0f172a'
                        }}
                      >
                        <div style={{ fontWeight: 700, color: '#1e40af', marginBottom: '0.25rem', fontSize: '0.825rem' }}>
                          💡 Increasing TAT from {initialTAT} to {tatDays} Days creates a collision after Day {collisionState.smartTransitionPlan.safeDays} in Hangar {collisionState.smartTransitionPlan.currentBay}:
                        </div>
                        <div style={{ fontWeight: 800, color: '#0f172a', fontSize: '0.95rem' }}>
                          After the {collisionState.smartTransitionPlan.safeOrdinal || getOrdinal(collisionState.smartTransitionPlan.safeDays)} day ({collisionState.smartTransitionPlan.splitDateFormatted}), you can change your hangar to{' '}
                          <span style={{ color: '#2563eb', textDecoration: 'underline' }}>
                            {effectiveTransitionBay.startsWith('AP-') ? `Apron ${effectiveTransitionBay}` : `Hangar ${effectiveTransitionBay}`}
                          </span>!
                        </div>
                      </div>

                      {/* Visual Multi-Phase Timeline Progression */}
                      {collisionState.smartTransitionPlan.planType === 'SPLIT_BAY' && (
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr auto 1fr', gap: '0.65rem', alignItems: 'center' }}>
                          {/* Phase 1 Box */}
                          <div
                            style={{
                              backgroundColor: '#ffffff',
                              border: '1.5px solid #cbd5e1',
                              borderRadius: '8px',
                              padding: '0.75rem',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '0.35rem'
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <span style={{ fontSize: '0.7rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase' }}>
                                Phase 1 (Days 1–{collisionState.smartTransitionPlan.safeDays})
                              </span>
                              <span style={{ fontSize: '0.65rem', fontWeight: 800, color: '#059669', backgroundColor: '#ecfdf5', padding: '0.1rem 0.35rem', borderRadius: '4px' }}>
                                ✓ Safe
                              </span>
                            </div>
                            <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#0f172a' }}>
                              Hangar {collisionState.smartTransitionPlan.currentBay}
                            </div>
                            <div style={{ fontSize: '0.725rem', color: '#475569', fontWeight: 600 }}>
                              {formatDate(currentBooking.startDate).split(' ')[0]} ➔ {collisionState.smartTransitionPlan.splitDateFormatted}
                            </div>
                            <div style={{ fontSize: '0.725rem', color: '#0284c7', fontWeight: 700 }}>
                              {collisionState.smartTransitionPlan.safeDays} Days in Bay
                            </div>
                          </div>

                          {/* Transfer Arrow Indicator */}
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '0.2rem', padding: '0 0.25rem' }}>
                            <div
                              style={{
                                backgroundColor: '#2563eb',
                                color: '#ffffff',
                                borderRadius: '50%',
                                width: '28px',
                                height: '28px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                boxShadow: '0 2px 6px rgba(37, 99, 235, 0.3)'
                              }}
                              title="Transfer aircraft to new hangar"
                            >
                              <ArrowRight size={16} />
                            </div>
                            <span style={{ fontSize: '0.65rem', fontWeight: 800, color: '#1e40af', textAlign: 'center', lineHeight: 1.1 }}>
                              Transfer<br />Day {collisionState.smartTransitionPlan.safeDays}
                            </span>
                          </div>

                          {/* Phase 2 Box */}
                          <div
                            style={{
                              backgroundColor: '#ffffff',
                              border: '1.5px solid #2563eb',
                              borderRadius: '8px',
                              padding: '0.75rem',
                              display: 'flex',
                              flexDirection: 'column',
                              gap: '0.35rem',
                              boxShadow: '0 2px 8px rgba(37, 99, 235, 0.1)'
                            }}
                          >
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                              <span style={{ fontSize: '0.7rem', fontWeight: 800, color: '#1e40af', textTransform: 'uppercase' }}>
                                Phase 2 (Days {collisionState.smartTransitionPlan.safeDays + 1}–{tatDays})
                              </span>
                              <span style={{ fontSize: '0.65rem', fontWeight: 800, color: '#059669', backgroundColor: '#ecfdf5', padding: '0.1rem 0.35rem', borderRadius: '4px' }}>
                                ✓ Free Slot
                              </span>
                            </div>
                            <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#1e40af' }}>
                              {effectiveTransitionBay.startsWith('AP-') ? `Apron ${effectiveTransitionBay}` : `Hangar ${effectiveTransitionBay}`}
                            </div>
                            <div style={{ fontSize: '0.725rem', color: '#475569', fontWeight: 600 }}>
                              {collisionState.smartTransitionPlan.splitDateFormatted} ➔ {formatDate(calculatedEndDate).split(' ')[0]}
                            </div>
                            <div style={{ fontSize: '0.725rem', color: '#059669', fontWeight: 700 }}>
                              {collisionState.smartTransitionPlan.remainingDays} Days Extended
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Choose Alternative Transition Bay for Phase 2 */}
                      {collisionState.smartTransitionPlan.availableTransitionBays?.length > 1 && (
                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', flexWrap: 'wrap' }}>
                          <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#334155' }}>
                            Select Phase 2 Facility Slot:
                          </span>
                          <div style={{ display: 'flex', gap: '0.3rem', flexWrap: 'wrap' }}>
                            {collisionState.smartTransitionPlan.availableTransitionBays.slice(0, 6).map(bay => {
                              const isBayChosen = effectiveTransitionBay === bay;
                              return (
                                <button
                                  type="button"
                                  key={bay}
                                  className="btn btn-sm"
                                  onClick={() => setChosenTransitionBay(bay)}
                                  style={{
                                    fontSize: '0.725rem',
                                    padding: '0.2rem 0.6rem',
                                    fontWeight: 800,
                                    borderRadius: '6px',
                                    backgroundColor: isBayChosen ? '#2563eb' : '#ffffff',
                                    borderColor: isBayChosen ? '#2563eb' : '#cbd5e1',
                                    color: isBayChosen ? '#ffffff' : '#334155'
                                  }}
                                >
                                  {bay.startsWith('AP-') ? `Apron ${bay}` : `Hangar ${bay}`}
                                </button>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Apply Smart Transition Plan Button */}
                      <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '0.25rem' }}>
                        <button
                          type="button"
                          className="btn btn-primary"
                          onClick={() => handleApplySmartTransitionPlan(effectiveTransitionBay)}
                          disabled={isSaving}
                          style={{
                            fontSize: '0.825rem',
                            padding: '0.55rem 1.25rem',
                            fontWeight: 800,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '0.5rem',
                            backgroundColor: '#2563eb',
                            borderColor: '#2563eb',
                            color: '#ffffff',
                            boxShadow: '0 4px 14px rgba(37, 99, 235, 0.4)'
                          }}
                        >
                          <Sparkles size={16} />
                          <span>
                            {collisionState.smartTransitionPlan.planType === 'SPLIT_BAY'
                              ? `Apply Smart Transition Plan: Change to ${effectiveTransitionBay.startsWith('AP-') ? `Apron ${effectiveTransitionBay}` : `Hangar ${effectiveTransitionBay}`} after Day ${collisionState.smartTransitionPlan.safeDays}`
                              : `Apply Plan: Reassign to Hangar ${effectiveTransitionBay}`}
                          </span>
                        </button>
                      </div>
                    </div>
                  )}

                  {/* Alternative Conflict-Free Bays Recommendation */}
                  {collisionState.availableAlternativeBays?.length > 0 && (
                    <div style={{ marginTop: '0.35rem', paddingTop: '0.5rem', borderTop: '1px dashed #fca5a5' }}>
                      <div style={{ fontSize: '0.75rem', fontWeight: 700, color: '#991b1b', marginBottom: '0.35rem' }}>
                        💡 Available Conflict-Free Bays for this {tatDays}-day stay:
                      </div>
                      <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap' }}>
                        {collisionState.availableAlternativeBays.slice(0, 5).map(altBay => (
                          <button
                            type="button"
                            key={altBay}
                            className="btn btn-sm"
                            style={{
                              fontSize: '0.75rem',
                              padding: '0.25rem 0.6rem',
                              fontWeight: 800,
                              backgroundColor: '#ffffff',
                              border: '1.5px solid #059669',
                              color: '#059669',
                              borderRadius: '6px'
                            }}
                            onClick={() => setSelectedBay(altBay)}
                            title={`Switch to Hangar ${altBay} to clear collisions`}
                          >
                            ✓ Switch to Hangar {altBay}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : hasModifications ? (
                <div
                  style={{
                    backgroundColor: '#ecfdf5',
                    border: '1.5px solid #059669',
                    borderRadius: '8px',
                    padding: '0.75rem 1rem',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    animation: 'fadeIn 0.25s ease'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                    <CheckCircle2 size={18} style={{ color: '#059669', flexShrink: 0 }} />
                    <span style={{ fontSize: '0.825rem', fontWeight: 700, color: '#065f46' }}>
                      Zero Collisions Detected in Hangar {selectedBay}! Bay is 100% available for {tatDays} Days.
                    </span>
                  </div>
                  <span style={{ fontSize: '0.725rem', fontWeight: 700, color: '#047857' }}>
                    Clear until {formatDate(calculatedEndDate).split(' ')[0]}
                  </span>
                </div>
              ) : null}

              {/* Action Buttons when changes are made */}
              {hasModifications && (
                <div style={{ display: 'flex', gap: '0.65rem', alignItems: 'center', justifyContent: 'flex-end', marginTop: '0.25rem' }}>
                  <button
                    type="button"
                    className="btn btn-outline btn-sm"
                    onClick={handleResetModifications}
                    disabled={isSaving}
                    style={{ fontSize: '0.8rem', padding: '0.4rem 0.85rem', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.35rem' }}
                  >
                    <RotateCcw size={14} />
                    <span>Reset / Revert</span>
                  </button>

                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    onClick={handleSaveClick}
                    disabled={isSaving}
                    style={{
                      fontSize: '0.8rem',
                      padding: '0.45rem 1.15rem',
                      fontWeight: 800,
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.45rem',
                      backgroundColor: collisionState.hasCollision ? '#ea580c' : '#059669',
                      borderColor: collisionState.hasCollision ? '#ea580c' : '#059669',
                      color: '#ffffff',
                      boxShadow: '0 2px 8px rgba(0,0,0,0.12)'
                    }}
                  >
                    {isSaving ? (
                      <span>Saving Updates...</span>
                    ) : (
                      <>
                        <Save size={15} />
                        <span>{collisionState.hasCollision ? 'Save with Collision Warning' : 'Apply & Save New TAT'}</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>

            {/* Quick Status Update Section */}
            <div
              className="card-detail-row"
              style={{
                gridColumn: 'span 2',
                backgroundColor: '#f8fafc',
                padding: '0.85rem',
                borderRadius: 'var(--radius-md)',
                border: '1px solid var(--color-slate-200)'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.4rem' }}>
                <span className="detail-label" style={{ fontWeight: 800, color: 'var(--color-navy)' }}>
                  Update Booking Status
                </span>
                <span style={{ fontSize: '0.725rem', color: '#64748b' }}>Immediate station status change</span>
              </div>
              <div style={{ display: 'flex', gap: '0.4rem', flexWrap: 'wrap' }}>
                {[
                  { label: '📅 Scheduled', val: 'Scheduled' },
                  { label: '⚙️ In Progress', val: 'Maintenance In Progress' },
                  { label: '✅ Completed', val: 'Completed' },
                  { label: '⏳ Tentative', val: 'Tentative' }
                ].map(st => (
                  <button
                    key={st.val}
                    type="button"
                    className={`btn btn-sm ${currentBooking.status === st.val ? 'btn-primary' : 'btn-outline'}`}
                    style={{ fontSize: '0.75rem', padding: '0.3rem 0.65rem', fontWeight: 700 }}
                    onClick={() => handleStatusChange(st.val)}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="modal-footer" style={{ justifyContent: 'space-between', padding: '1rem 1.25rem', backgroundColor: '#f8fafc', borderTop: '1px solid #e2e8f0' }}>
          <div>
            {onDelete && (
              <button
                type="button"
                className="btn btn-danger btn-sm"
                onClick={() => {
                  onDelete(currentBooking.id);
                  onClose();
                }}
                style={{ fontWeight: 700 }}
              >
                <Trash2 size={14} />
                <span>Cancel Reservation / Delete</span>
              </button>
            )}
          </div>
          <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
            {onEdit && (
              <button
                type="button"
                className="btn btn-outline btn-sm"
                onClick={() => {
                  onEdit(currentBooking);
                  onClose();
                }}
                style={{ fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.35rem' }}
              >
                <Edit3 size={14} />
                <span>Edit Full Booking</span>
              </button>
            )}
            <button
              type="button"
              className="btn btn-primary btn-sm"
              onClick={onClose}
              style={{ fontWeight: 700, minWidth: '100px' }}
            >
              Close Window
            </button>
          </div>
        </div>
      </div>

      {/* ============================================================== */}
      {/* COLLISION RESOLUTION CONFIRMATION MODAL (IF SAVING IN CONFLICT) */}
      {/* ============================================================== */}
      {showCollisionModal && (
        <div
          className="modal-overlay"
          style={{
            zIndex: 150,
            backgroundColor: 'rgba(15, 23, 42, 0.75)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center'
          }}
        >
          <div
            className="modal-content"
            style={{
              maxWidth: '520px',
              width: '92%',
              backgroundColor: '#ffffff',
              borderRadius: '12px',
              boxShadow: '0 20px 40px rgba(0,0,0,0.3)',
              overflow: 'hidden',
              animation: 'scaleIn 0.2s ease'
            }}
          >
            <div
              style={{
                backgroundColor: '#dc2626',
                color: '#ffffff',
                padding: '1.1rem 1.25rem',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between'
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.55rem' }}>
                <AlertTriangle size={22} />
                <h4 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800 }}>
                  Collision Warning Confirmation
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setShowCollisionModal(false)}
                style={{ background: 'none', border: 'none', color: '#ffffff', cursor: 'pointer' }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ padding: '1.25rem', display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
              <div style={{ fontSize: '0.875rem', color: '#334155', lineHeight: 1.5 }}>
                Changing Turnaround Time to <strong>{tatDays} Days</strong> for <strong>{currentBooking.aircraftReg}</strong> extends stay until <strong>{formatDate(calculatedEndDate)}</strong> and creates a physical overlap with <strong>{collisionState.bayCollisions.length}</strong> active booking(s) in <strong>Hangar {selectedBay}</strong>:
              </div>

              <div style={{ backgroundColor: '#fef2f2', border: '1px solid #fecaca', borderRadius: '8px', padding: '0.75rem' }}>
                {collisionState.bayCollisions.map((coll, idx) => (
                  <div key={coll.id || idx} style={{ fontSize: '0.8rem', color: '#991b1b', marginBottom: '0.35rem' }}>
                    &bull; <strong>{coll.aircraftReg}</strong> ({coll.operator}) &mdash; {formatDate(coll.startDate).split(' ')[0]} to {formatDate(coll.endDate).split(' ')[0]} ({coll.overlapDays} days conflict)
                  </div>
                ))}
              </div>

              <div style={{ fontSize: '0.825rem', fontWeight: 700, color: '#0f172a' }}>
                How would you like to proceed?
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
                {collisionState.smartTransitionPlan?.hasPlan && (
                  <button
                    type="button"
                    className="btn btn-primary"
                    style={{
                      justifyContent: 'center',
                      fontWeight: 800,
                      backgroundColor: '#2563eb',
                      borderColor: '#2563eb',
                      padding: '0.7rem 1rem',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.5rem',
                      boxShadow: '0 4px 12px rgba(37, 99, 235, 0.35)'
                    }}
                    onClick={() => handleApplySmartTransitionPlan(effectiveTransitionBay)}
                  >
                    <Sparkles size={16} />
                    <span>
                      {collisionState.smartTransitionPlan.planType === 'SPLIT_BAY'
                        ? `Option 1 (Recommended Plan): Change Hangar to ${effectiveTransitionBay.startsWith('AP-') ? `Apron ${effectiveTransitionBay}` : `Hangar ${effectiveTransitionBay}`} after Day ${collisionState.smartTransitionPlan.safeDays} & Save`
                        : `Option 1 (Recommended Plan): Re-assign to Hangar ${effectiveTransitionBay} & Save`}
                    </span>
                  </button>
                )}

                {collisionState.availableAlternativeBays?.length > 0 && (
                  <button
                    type="button"
                    className="btn btn-outline"
                    style={{
                      justifyContent: 'center',
                      fontWeight: 800,
                      backgroundColor: '#ecfdf5',
                      borderColor: '#059669',
                      color: '#065f46',
                      padding: '0.65rem 1rem'
                    }}
                    onClick={() => {
                      const alt = collisionState.availableAlternativeBays[0];
                      setSelectedBay(alt);
                      executeSaveTAT(null, alt);
                    }}
                  >
                    <CheckCircle2 size={16} />
                    <span>Option 2: Re-assign Entire Stay to Hangar {collisionState.availableAlternativeBays[0]} & Save</span>
                  </button>
                )}

                <button
                  type="button"
                  className="btn btn-outline"
                  style={{
                    justifyContent: 'center',
                    fontWeight: 700,
                    borderColor: '#f59e0b',
                    color: '#b45309',
                    backgroundColor: '#fffbeb',
                    padding: '0.6rem 1rem'
                  }}
                  onClick={() => executeSaveTAT('Pending Approval')}
                >
                  <ShieldAlert size={16} />
                  <span>Save Anyway as "Pending Approval"</span>
                </button>

                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ justifyContent: 'center', fontWeight: 700, padding: '0.6rem 1rem' }}
                  onClick={() => setShowCollisionModal(false)}
                >
                  Cancel & Adjust TAT Days
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BookingDetailModal;

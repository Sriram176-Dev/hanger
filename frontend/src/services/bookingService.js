import excelSeedData from './excelSeedData.json';
import { loadExcelScheduleData } from './excelService';
import {
  fetchAircraftPhoto,
  getAircraftPhotoSync,
  preloadAircraftPhotos,
  normalizeAircraftReg
} from './planespottersService';

// GMR Aero Technic MRO Intelligent Booking & Hangar Allocation Service
const API_BASE = '/api';
const STORAGE_KEY = 'gmr_hangar_bookings_v5';

// In-memory cache for ultra-fast local renders & offline fallback
let cachedBookings = [];
let isCacheLoaded = false;

// Planespotters.net dynamic image resolver
export const getAircraftImageUrl = (manufacturer, aircraftType, customUrl, aircraftReg) => {
  if (customUrl && customUrl.trim() !== '' && !customUrl.startsWith('./assets/')) {
    return customUrl;
  }
  if (aircraftReg) {
    const photo = getAircraftPhotoSync(aircraftReg);
    if (photo && photo.imageUrl) {
      return photo.imageUrl;
    }
  }
  return null;
};

export const HANGAR_LIST = [
  '1A', '1B', '1C', '1D', '1E', '1F',
  '2A', '2B', '2C', '2E', '2F',
  '3', '4'
];

export const APRON_LIST = [
  'AP-01', 'AP-02', 'AP-03', 'AP-04', 'AP-05',
  'AP-06', 'AP-07', 'AP-08', 'AP-09', 'AP-10'
];

export const ALL_FACILITY_SLOTS = [...HANGAR_LIST, ...APRON_LIST];
export const TOTAL_APRON_SLOTS = 10;
export const TOTAL_HANGARS = HANGAR_LIST.length;
export const TOTAL_FACILITY_SLOTS = ALL_FACILITY_SLOTS.length;

// Hangar & Apron Standard Formatter (1A - 2F, 3, 4, AP-01 - AP-10)
export const formatHangarId = (id) => {
  if (!id || id === 'Unassigned' || id === 'Pending Approval') return id || 'Unassigned';
  const str = String(id).toUpperCase().trim();
  if (str === '2D') return '2C'; // Fallback redirect removed 2D to 2C
  if (/^[12][A-F]$/.test(str)) return str;
  if (str === '3' || str === '4') return str;
  if (/^HANGAR\s*3$/i.test(str) || /^BAY\s*3$/i.test(str) || /^3[A-F]$/i.test(str)) return '3';
  if (/^HANGAR\s*4$/i.test(str) || /^BAY\s*4$/i.test(str) || /^4[A-F]$/i.test(str)) return '4';
  if (/^AP-(0[1-9]|10|[1-9])$/.test(str)) {
    const num = parseInt(str.replace('AP-', ''), 10);
    return `AP-${String(num).padStart(2, '0')}`;
  }
  if (/^APRON\s*\d+$/i.test(str)) {
    const num = parseInt(str.replace(/[^0-9]/g, ''), 10);
    if (num >= 1 && num <= 10) return `AP-${String(num).padStart(2, '0')}`;
  }
  const numMatch = str.match(/\d+/);
  if (numMatch) {
    const num = parseInt(numMatch[0], 10);
    if (num >= 1 && num <= HANGAR_LIST.length) {
      return HANGAR_LIST[num - 1];
    }
  }
  return id;
};

// Initial seed data dynamically loaded from Excel schedule dataset
export const INITIAL_BOOKINGS = excelSeedData;

export const AIRCRAFT_DATA = {
  Airbus: [
    'A320 NEO', 'A320 CEO', 'A320neo', 'A321 NEO', 'A321 CEO', 'A321neo',
    'A220', 'A318', 'A319', 'A330', 'A340', 'A350', 'A380'
  ],
  Boeing: [
    'B737-700', 'B737-800', 'B737 MAX 8', 'B737 MAX 9', 'B737 BCF', 'B747', 'B757',
    'B767', 'B777', 'B777X', 'B787-8', 'B787-9', 'B787-10'
  ],
  ATR: [
    'ATR 72-500', 'ATR 72-600', 'ATR 42-500', 'ATR 42-600'
  ]
};

export const MAINTENANCE_TYPES = [
  'C-CHECK',
  'C Check',
  'EOL',
  'A-CHECK',
  'A Check',
  'Heavy Check',
  'Engine Inspection',
  'Structural Repair',
  'Base Maintenance',
  'Routine Check',
  'Line Maintenance',
  'Cabin Modification',
  'Apron Parking',
  'Tarmac Staging',
  'Ramp Holding'
];

export const MONTH_LIST = [
  'JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE',
  'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'
];


export const MAX_SIMULTANEOUS_AIRCRAFT = 10;
export const MAX_BOEING_LIMIT = 6;
export const MAX_AIRBUS_LIMIT = 6;

// Hangar List formatted as 1A..1F and 2A..2F

// Fetch Server / MongoDB Status
export const getDbStatus = async () => {
  try {
    const res = await fetch(`${API_BASE}/status`);
    const contentType = res.headers.get('content-type');
    if (res.ok && contentType && contentType.includes('application/json')) {
      return await res.json();
    }
    throw new Error('Static Host / Offline');
  } catch (err) {
    return {
      status: 'offline',
      database: 'Local Persistence / Active',
      isMongoConnected: false,
      error: err.message
    };
  }
};

// Normalize cached bookings and provide dynamic visual fallbacks for UI components
const normalizeBookings = (list) => {
  const normalized = list.map((b, idx) => {
    const customer = b.customer || b.operator || 'Commercial Carrier';
    const ac = b.ac || b.manufacturer || 'Airbus';
    const acType = b.acType || b.aircraftType || 'A320 NEO';
    const tat = b.tat !== undefined && b.tat !== null ? Number(b.tat) : (b.tatDays !== undefined && b.tatDays !== null ? Number(b.tatDays) : null);
    const check = b.check || b.maintenanceType || 'C-CHECK';
    const month = b.month || b.monthPlanned || '';
    const cleanReg = normalizeAircraftReg(b.aircraftReg || 'VT-NEW');
    const cleanRegCode = cleanReg.replace(/[^A-Za-z0-9]/g, '').slice(-3) || String(idx + 1);
    
    // Resolve Planespotters photo info
    const photo = getAircraftPhotoSync(cleanReg);
    const rawImg = b.imageUrl;
    const hasValidCustomImg = rawImg && typeof rawImg === 'string' && !rawImg.startsWith('./assets/');
    const resolvedImageUrl = hasValidCustomImg ? rawImg : (photo?.imageUrl || null);
    const photoCredit = photo?.photographer || b.photoCredit || null;
    const photoLink = photo?.link || (cleanReg ? `https://www.planespotters.net/search?q=${encodeURIComponent(cleanReg)}` : null);

    return {
      id: b.id || (b._id ? String(b._id) : `EX-${1001 + idx}`),
      _id: b._id,
      // 10 Core Excel Fields
      aircraftReg: cleanReg,
      customer: customer,
      ac: ac,
      acType: acType,
      tat: tat,
      check: check,
      startDate: (b.startDate || '2026-07-25T08:00').replace(' ', 'T'),
      endDate: (b.endDate || '2026-07-29T18:00').replace(' ', 'T'),
      month: month,
      status: b.status || 'Reserved',
      // Dynamic UI display getters (computed in memory only, not in MongoDB)
      operator: customer,
      manufacturer: ac,
      aircraftType: acType,
      tatDays: tat,
      maintenanceType: check,
      monthPlanned: month,
      hangarId: formatHangarId(b.hangarId || HANGAR_LIST[idx % HANGAR_LIST.length]),
      flightNo: b.flightNo || `${cleanReg.slice(0, 2).toUpperCase()}-${cleanRegCode}`,
      route: b.route || 'ORIGIN ➔ HYD MRO',
      engineerName: b.engineerName || 'Eng. Technical Lead',
      imageUrl: resolvedImageUrl,
      photoCredit: photoCredit,
      photoLink: photoLink,
      photoSource: 'Planespotters.net',
      remarks: b.remarks || (tat ? `${tat} Days` : check),
      segments: Array.isArray(b.segments) ? b.segments : [],
      parentBookingId: b.parentBookingId || null,
      allocationOptionId: b.allocationOptionId || null,
      transitionPlan: b.transitionPlan || null
    };
  });

  // Background preload photos for all registrations in the list
  if (Array.isArray(list) && list.length > 0) {
    const regs = list.map(item => item.aircraftReg || item['AIRCRAFT REGN'] || item.aircraftRegn).filter(Boolean);
    preloadAircraftPhotos(regs);
  }

  return normalized;
};

// Async Fetch All Bookings from MongoDB API, Local Storage, or Initial Seed
export const fetchBookings = async () => {
  // 1. Try fetching from MongoDB API backend first
  try {
    const res = await fetch(`${API_BASE}/bookings`);
    const contentType = res.headers.get('content-type');
    if (res.ok && contentType && contentType.includes('application/json')) {
      const data = await res.json();
      if (Array.isArray(data) && data.length > 0) {
        // Merge with existing localStorage to prevent losing local/Excel items not yet in Mongo
        const local = localStorage.getItem(STORAGE_KEY);
        let merged = data;
        if (local) {
          try {
            const parsedLocal = JSON.parse(local);
            if (Array.isArray(parsedLocal) && parsedLocal.length > 0) {
              const mongoIds = new Set(data.map(d => d.id));
              const missingFromMongo = parsedLocal.filter(l => !mongoIds.has(l.id));
              if (missingFromMongo.length > 0) {
                merged = [...data, ...missingFromMongo];
                // Sync missing to MongoDB
                try {
                  fetch(`${API_BASE}/bookings/import`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ newBookings: missingFromMongo, replaceAll: false })
                  });
                } catch (e) {}
              }
            }
          } catch (e) {}
        }
        cachedBookings = normalizeBookings(merged);
        isCacheLoaded = true;
        localStorage.setItem(STORAGE_KEY, JSON.stringify(cachedBookings));
        return cachedBookings;
      }
    }
  } catch (err) {
    // Backend offline / static fallback
  }

  // 2. Check localStorage for already saved user data
  const local = localStorage.getItem(STORAGE_KEY);
  if (local) {
    try {
      const parsedLocal = JSON.parse(local);
      if (Array.isArray(parsedLocal) && parsedLocal.length > 0) {
        cachedBookings = normalizeBookings(parsedLocal);
        isCacheLoaded = true;
        // Attempt to sync localStorage to MongoDB
        try {
          fetch(`${API_BASE}/bookings/import`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ newBookings: cachedBookings, replaceAll: false })
          });
        } catch (e) {}
        return cachedBookings;
      }
    } catch (e) {
      // continue to seed
    }
  }

  // 3. Fallback to reading Excel file from public folder or INITIAL_BOOKINGS seed dataset
  try {
    const excelData = await loadExcelScheduleData();
    if (excelData && Array.isArray(excelData) && excelData.length > 0) {
      cachedBookings = normalizeBookings(excelData);
      isCacheLoaded = true;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cachedBookings));

      // Attempt to seed to MongoDB in background
      try {
        fetch(`${API_BASE}/bookings/import`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ newBookings: cachedBookings, replaceAll: false })
        });
      } catch (e) {}

      return cachedBookings;
    }
  } catch (err) {
    console.warn('Excel parse during fetchBookings:', err);
  }

  cachedBookings = INITIAL_BOOKINGS;
  isCacheLoaded = true;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(cachedBookings));
  return cachedBookings;
};

// Sync Getter from local cache
export const getBookings = () => {
  if (!isCacheLoaded || cachedBookings.length === 0) {
    const local = localStorage.getItem(STORAGE_KEY);
    if (local) {
      try {
        const parsedLocal = JSON.parse(local);
        if (Array.isArray(parsedLocal) && parsedLocal.length > 0) {
          cachedBookings = normalizeBookings(parsedLocal);
          isCacheLoaded = true;
          return cachedBookings;
        }
      } catch (e) {}
    }
    cachedBookings = INITIAL_BOOKINGS;
    isCacheLoaded = true;
  }
  return cachedBookings;
};

// Reset Database to Initial Seed Data (Excel Schedule Dataset)
export const resetToInitialData = async () => {
  try {
    const excelData = await loadExcelScheduleData();
    if (excelData && Array.isArray(excelData) && excelData.length > 0) {
      cachedBookings = normalizeBookings(excelData);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cachedBookings));

      try {
        await fetch(`${API_BASE}/bookings/import`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ newBookings: cachedBookings })
        });
      } catch (e) {}

      return cachedBookings;
    }
  } catch (e) {
    // continue
  }

  try {
    const res = await fetch(`${API_BASE}/bookings/reset`, { method: 'POST' });
    const contentType = res.headers.get('content-type');
    if (res.ok && contentType && contentType.includes('application/json')) {
      const data = await res.json();
      cachedBookings = normalizeBookings(data.bookings || INITIAL_BOOKINGS);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cachedBookings));
      return cachedBookings;
    }
    throw new Error('Static Host Reset');
  } catch (err) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(INITIAL_BOOKINGS));
    cachedBookings = INITIAL_BOOKINGS;
    return INITIAL_BOOKINGS;
  }
};

// Overlap Validator Helper (Immediate release at endDate)
export const isOverlapping = (startA, endA, startB, endB) => {
  const aStart = new Date(startA).getTime();
  const aEnd = new Date(endA).getTime();
  const bStart = new Date(startB).getTime();
  const bEnd = new Date(endB).getTime();

  return aStart < bEnd && aEnd > bStart;
};

// Calculate End Date from Start Date & TAT in Days
export const calculateEndDateFromTAT = (startStr, tatDays) => {
  if (!startStr) return '';
  const d = new Date(startStr);
  if (isNaN(d.getTime())) return '';
  const days = parseInt(tatDays, 10);
  if (isNaN(days) || days <= 0) return startStr;

  const resDate = new Date(d.getTime());
  resDate.setDate(resDate.getDate() + days);

  const yyyy = resDate.getFullYear();
  const mm = String(resDate.getMonth() + 1).padStart(2, '0');
  const dd = String(resDate.getDate()).padStart(2, '0');
  const dateStr = `${yyyy}-${mm}-${dd}`;

  if (startStr.includes('T')) {
    const timePart = startStr.split('T')[1] || '18:00';
    return `${dateStr}T${timePart}`;
  }
  return `${dateStr}T18:00`;
};

// Calculate TAT in Days between Start Date and End Date
export const calculateTATFromDates = (startStr, endStr) => {
  if (!startStr || !endStr) return 0;
  const s = new Date(startStr);
  const e = new Date(endStr);
  if (isNaN(s.getTime()) || isNaN(e.getTime())) return 0;
  const diffMs = e.getTime() - s.getTime();
  const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));
  return Math.max(1, diffDays);
};

/**
 * Intelligent Collision Detector for Booking Edits & TAT Adjustments
 * Detects:
 * 1. Physical Hangar Bay Collisions (flight overlap in the assigned bay)
 * 2. Station Capacity Limit Collisions (exceeding 6 Boeing or 6 Airbus simultaneously)
 * 3. Identifies alternative conflict-free hangar bays for seamless re-assignment
 */
export const checkBookingCollisions = ({
  bookingId = null,
  hangarId,
  startDate,
  endDate,
  manufacturer = 'Airbus',
  aircraftType = 'A320 NEO',
  tat = null
}) => {
  if (!startDate || !endDate) {
    return {
      isValid: false,
      hasCollision: false,
      message: 'Please provide arrival and departure dates.',
      bayCollisions: [],
      capacityCollision: null,
      availableAlternativeBays: []
    };
  }

  const sTime = new Date(startDate).getTime();
  const eTime = new Date(endDate).getTime();

  if (isNaN(sTime) || isNaN(eTime) || eTime <= sTime) {
    return {
      isValid: false,
      hasCollision: true,
      isDateInvalid: true,
      message: 'Departure Date must be strictly after Arrival Date.',
      bayCollisions: [],
      capacityCollision: null,
      availableAlternativeBays: []
    };
  }

  const allBookings = getBookings();
  const targetBayFormatted = formatHangarId(hangarId);

  // Active bookings overlapping with the requested interval (exclude Cancelled, Pending, and current booking)
  const overlappingActive = allBookings.filter(b => {
    if (b.status === 'Cancelled' || b.status === 'Pending Approval') return false;
    if (bookingId && (String(b.id) === String(bookingId) || String(b._id) === String(bookingId))) return false;
    return isOverlapping(startDate, endDate, b.startDate, b.endDate);
  });

  // 1. Direct Bay Collisions in the target hangar
  const bayCollisions = overlappingActive
    .filter(b => formatHangarId(b.hangarId) === targetBayFormatted)
    .map(b => {
      const bStart = new Date(b.startDate).getTime();
      const bEnd = new Date(b.endDate).getTime();
      const overlapStartMs = Math.max(sTime, bStart);
      const overlapEndMs = Math.min(eTime, bEnd);
      const overlapDays = Math.max(1, Math.round((overlapEndMs - overlapStartMs) / (1000 * 60 * 60 * 24)));

      return {
        id: b.id,
        aircraftReg: b.aircraftReg,
        operator: b.operator || b.customer || 'Commercial Airline',
        flightNo: b.flightNo || `FL-${b.aircraftReg}`,
        aircraftType: b.aircraftType || b.acType || 'A320 NEO',
        manufacturer: b.manufacturer || b.ac || 'Airbus',
        maintenanceType: b.maintenanceType || b.check || 'C-CHECK',
        hangarId: formatHangarId(b.hangarId),
        startDate: b.startDate,
        endDate: b.endDate,
        tatDays: b.tatDays || b.tat,
        overlapStart: new Date(overlapStartMs).toISOString(),
        overlapEnd: new Date(overlapEndMs).toISOString(),
        overlapDays: overlapDays
      };
    });

  // 2. Strict Station-Wide Capacity Limit Check (Max 6 Boeing / Max 6 Airbus)
  const capCheck = checkSimultaneousCapacityLimits(manufacturer, startDate, endDate, bookingId);
  let capacityCollision = null;
  if (!capCheck.allowed) {
    const mfrLower = (manufacturer || '').toLowerCase();
    const peakFlights = overlappingActive.filter(b => {
      const bMfr = (b.manufacturer || b.ac || '').toLowerCase();
      if (mfrLower.includes('boeing')) return bMfr.includes('boeing');
      if (mfrLower.includes('airbus')) return bMfr.includes('airbus');
      return false;
    });

    capacityCollision = {
      exceeded: true,
      reason: capCheck.reason,
      message: capCheck.message,
      currentOccupancy: capCheck.currentOccupancy,
      peakFlights: peakFlights
    };
  }

  // 3. Find Alternative Conflict-Free Bays during this exact interval
  const occupiedBays = new Set(
    overlappingActive.map(b => formatHangarId(b.hangarId))
  );
  const availableAlternativeBays = HANGAR_LIST.filter(hCode => !occupiedBays.has(hCode));

  // 4. Intelligent Split-Bay Hangar Transition Planner
  // e.g. if increasing TAT from 20 to 28 days causes a collision on Day 21,
  // suggest staying in current hangar for 21 days, then transferring to an available alternative bay for the remaining 7 days.
  // 4. Intelligent Split-Bay Hangar Transition Planner
  // e.g. if increasing TAT from 20 to 28 days causes a collision on Day 21,
  // suggest staying in current hangar for 21 days, then transferring to an available alternative bay for the remaining 7 days.
  let smartTransitionPlan = null;
  const hasBayCollision = bayCollisions.length > 0;

  if (hasBayCollision && bayCollisions.length > 0) {
    const sortedConflicts = [...bayCollisions].sort(
      (a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime()
    );
    const firstConflict = sortedConflicts[0];
    const firstConflictStartMs = new Date(firstConflict.startDate).getTime();

    const getOrdinal = (n) => {
      const s = ['th', 'st', 'nd', 'rd'];
      const v = n % 100;
      return n + (s[(v - 20) % 10] || s[v] || s[0]);
    };

    if (firstConflictStartMs > sTime) {
      const safeMs = firstConflictStartMs - sTime;
      const safeDays = Math.max(1, Math.floor(safeMs / (1000 * 60 * 60 * 24)));
      const remainingMs = eTime - firstConflictStartMs;
      const remainingDays = Math.max(1, Math.round(remainingMs / (1000 * 60 * 60 * 24)));

      const transitionStartISO = new Date(firstConflictStartMs).toISOString();
      const transitionEndISO = new Date(eTime).toISOString();

      const allSlots = [...HANGAR_LIST, ...APRON_LIST];
      const occupiedDuringTransition = new Set(
        allBookings
          .filter(b => {
            if (b.status === 'Cancelled' || b.status === 'Pending Approval') return false;
            if (bookingId && (String(b.id) === String(bookingId) || String(b._id) === String(bookingId))) return false;
            return isOverlapping(transitionStartISO, transitionEndISO, b.startDate, b.endDate);
          })
          .map(b => formatHangarId(b.hangarId))
      );

      let availableTransitionBays = allSlots
        .filter(s => s !== targetBayFormatted && !occupiedDuringTransition.has(formatHangarId(s)))
        .map(s => formatHangarId(s));

      if (availableTransitionBays.length === 0) {
        // Fallback to any apron parking if hangars are tight
        availableTransitionBays = APRON_LIST.map(ap => formatHangarId(ap));
      }

      const splitDate = new Date(firstConflictStartMs);
      const splitDateFormatted = splitDate.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      const recommendedBay = availableTransitionBays[0] || '1B';
      const ordStr = getOrdinal(safeDays);

      smartTransitionPlan = {
        hasPlan: true,
        planType: 'SPLIT_BAY',
        safeDays,
        safeOrdinal: ordStr,
        remainingDays,
        currentBay: targetBayFormatted,
        recommendedBay,
        availableTransitionBays,
        splitDateISO: splitDate.toISOString(),
        splitDateFormatted,
        conflictingAircraftReg: firstConflict.aircraftReg,
        conflictingOperator: firstConflict.operator,
        headline: `Increasing TAT creates a collision after Day ${safeDays} in Hangar ${targetBayFormatted}. Suggested Plan: After the ${ordStr} day (${splitDateFormatted}), you can change your hangar to ${recommendedBay.startsWith('AP-') ? `Apron ${recommendedBay}` : `Hangar ${recommendedBay}`} for remaining ${remainingDays} Days!`,
        phase1: {
          hangar: targetBayFormatted,
          days: safeDays,
          startDate: startDate,
          endDate: splitDate.toISOString(),
          label: `Phase 1 (Days 1–${safeDays}): Hangar ${targetBayFormatted}`
        },
        phase2: {
          hangar: recommendedBay,
          days: remainingDays,
          startDate: splitDate.toISOString(),
          endDate: endDate,
          label: `Phase 2 (Days ${safeDays + 1}–${safeDays + remainingDays}): Move to ${recommendedBay.startsWith('AP-') ? `Apron ${recommendedBay}` : `Hangar ${recommendedBay}`}`
        }
      };
    } else if (availableAlternativeBays.length > 0) {
      // Conflict right from Day 1 - recommend moving whole stay to conflict-free bay
      const recommendedBay = availableAlternativeBays[0];
      smartTransitionPlan = {
        hasPlan: true,
        planType: 'FULL_SWITCH',
        safeDays: 0,
        safeOrdinal: '0th',
        remainingDays: Number(tat) || 6,
        currentBay: targetBayFormatted,
        recommendedBay,
        availableTransitionBays: availableAlternativeBays,
        splitDateISO: startDate,
        splitDateFormatted: new Date(startDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }),
        conflictingAircraftReg: firstConflict.aircraftReg,
        conflictingOperator: firstConflict.operator,
        headline: `Conflict begins immediately in Hangar ${targetBayFormatted}. Suggested Plan: Switch entire stay to conflict-free ${recommendedBay.startsWith('AP-') ? `Apron ${recommendedBay}` : `Hangar ${recommendedBay}`}!`,
        phase1: null,
        phase2: {
          hangar: recommendedBay,
          days: Number(tat) || 6,
          startDate: startDate,
          endDate: endDate,
          label: `Full Stay: Move to ${recommendedBay.startsWith('AP-') ? `Apron ${recommendedBay}` : `Hangar ${recommendedBay}`}`
        }
      };
    }
  }

  const hasCapacityCollision = !!capacityCollision;
  const hasCollision = hasBayCollision || hasCapacityCollision;

  return {
    isValid: true,
    hasCollision,
    hasBayCollision,
    hasCapacityCollision,
    targetHangar: targetBayFormatted,
    bayCollisions,
    capacityCollision,
    availableAlternativeBays,
    smartTransitionPlan,
    totalOverlappingInFacility: overlappingActive.length,
    message: hasBayCollision
      ? `Schedule collision in Hangar ${targetBayFormatted}: overlaps with ${bayCollisions.length} scheduled flight(s).`
      : (hasCapacityCollision ? capacityCollision.message : `Hangar ${targetBayFormatted} is available with 0 collisions.`)
  };
};

/**
 * Strict Capacity Validator:
 * Max 6 Boeing aircraft simultaneously
 * Max 6 Airbus aircraft simultaneously
 */
export const checkSimultaneousCapacityLimits = (manufacturer, startDateStr, endDateStr, excludeBookingId = null) => {
  if (!startDateStr || !endDateStr) {
    return {
      allowed: false,
      reason: 'INVALID_DATES',
      message: 'Please provide arrival and departure dates.',
      currentOccupancy: { boeing: 0, airbus: 0, total: 0 }
    };
  }

  const newStart = new Date(startDateStr).getTime();
  const newEnd = new Date(endDateStr).getTime();

  if (isNaN(newStart) || isNaN(newEnd)) {
    return {
      allowed: false,
      reason: 'INVALID_DATES',
      message: 'Invalid arrival or departure date format.',
      currentOccupancy: { boeing: 0, airbus: 0, total: 0 }
    };
  }

  if (newEnd <= newStart) {
    return {
      allowed: false,
      reason: 'INVALID_INTERVAL',
      message: 'Departure Date must be after Arrival Date.',
      currentOccupancy: { boeing: 0, airbus: 0, total: 0 }
    };
  }

  const allBookings = getBookings();

  // Overlapping active bookings (exclude Cancelled & Pending Approval)
  const overlappingBookings = allBookings.filter(b => {
    if (b.status === 'Pending Approval' || b.status === 'Cancelled') return false;
    if (excludeBookingId && (b.id === excludeBookingId || b._id === excludeBookingId)) return false;
    return isOverlapping(startDateStr, endDateStr, b.startDate, b.endDate);
  });

  const timestamps = new Set([newStart, newEnd]);
  overlappingBookings.forEach(b => {
    const s = new Date(b.startDate).getTime();
    const e = new Date(b.endDate).getTime();
    if (s >= newStart && s < newEnd) timestamps.add(s);
    if (e > newStart && e <= newEnd) timestamps.add(e);
  });

  let peakBoeing = 0;
  let peakAirbus = 0;
  let peakTotal = 0;

  Array.from(timestamps).sort((a, b) => a - b).forEach(t => {
    const activeAtT = overlappingBookings.filter(b => {
      const s = new Date(b.startDate).getTime();
      const e = new Date(b.endDate).getTime();
      return t >= s && t < e;
    });

    const bCount = activeAtT.filter(b => (b.manufacturer === 'Boeing' || b.ac === 'Boeing')).length;
    const aCount = activeAtT.filter(b => (b.manufacturer === 'Airbus' || b.ac === 'Airbus')).length;
    const tCount = bCount + aCount;

    if (bCount > peakBoeing) peakBoeing = bCount;
    if (aCount > peakAirbus) peakAirbus = aCount;
    if (tCount > peakTotal) peakTotal = tCount;
  });

  const mfrNorm = (manufacturer || 'Airbus').toLowerCase();
  const isBoeing = mfrNorm.includes('boeing');
  const isAirbus = mfrNorm.includes('airbus');

  // STRICT REQUIREMENT: Only 6 Boeing at a time
  if (isBoeing && (peakBoeing + 1) > MAX_BOEING_LIMIT) {
    return {
      allowed: false,
      reason: 'BOEING_LIMIT_EXCEEDED',
      message: `You are handling 6 Boeing aircraft already (Strict Limit: Max 6). We cannot accept a 7th Boeing during this timeframe.`,
      currentOccupancy: { boeing: peakBoeing, airbus: peakAirbus, total: peakTotal }
    };
  }

  // STRICT REQUIREMENT: Only 6 Airbus at a time
  if (isAirbus && (peakAirbus + 1) > MAX_AIRBUS_LIMIT) {
    return {
      allowed: false,
      reason: 'AIRBUS_LIMIT_EXCEEDED',
      message: `You are handling 6 Airbus aircraft already (Strict Limit: Max 6). We cannot accept a 7th Airbus during this timeframe.`,
      currentOccupancy: { boeing: peakBoeing, airbus: peakAirbus, total: peakTotal }
    };
  }

  return {
    allowed: true,
    reason: 'SUCCESS',
    currentOccupancy: { boeing: peakBoeing, airbus: peakAirbus, total: peakTotal }
  };
};

/**
 * Intelligent Forward-Searching Earliest Availability & Alternative Suggestion Engine
 * Scans ahead day-by-day to find the first continuous window of length `tatDays`
 * where both physical hangar bay availability AND the strict fleet limit
 * (Max 6 Boeing & Max 6 Airbus simultaneous) are 100% satisfied.
 */
export const findEarliestAvailableSlot = (
  manufacturer = 'Airbus',
  aircraftType = 'A320 NEO',
  startDateStr,
  endDateStr,
  scope = 'C-CHECK',
  excludeBookingId = null,
  maxSearchDays = 365
) => {
  const allBookings = getBookings();
  const sDate = new Date(startDateStr || new Date().toISOString());
  const eDate = new Date(endDateStr || new Date(sDate.getTime() + 14 * 86400000).toISOString());

  const tatMs = !isNaN(sDate.getTime()) && !isNaN(eDate.getTime()) && eDate > sDate
    ? (eDate.getTime() - sDate.getTime())
    : 14 * 24 * 60 * 60 * 1000;

  const tatDays = Math.max(1, Math.round(tatMs / (1000 * 60 * 60 * 24)));

  const baseDate = new Date(sDate);
  if (isNaN(baseDate.getTime())) {
    baseDate.setTime(new Date().getTime());
  }
  baseDate.setHours(8, 0, 0, 0);

  let blockedUntilDate = null;
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const formatNice = (dObj) => {
    const day = String(dObj.getDate()).padStart(2, '0');
    const mon = months[dObj.getMonth()];
    const yr = dObj.getFullYear();
    return `${day} ${mon} ${yr}`;
  };

  for (let offset = 0; offset <= maxSearchDays; offset++) {
    const testStartObj = new Date(baseDate.getTime() + offset * 24 * 60 * 60 * 1000);
    const testEndObj = new Date(testStartObj.getTime() + tatDays * 24 * 60 * 60 * 1000);
    testEndObj.setHours(18, 0, 0, 0);

    const testStartISO = testStartObj.toISOString().split('T')[0] + 'T08:00';
    const testEndISO = testEndObj.toISOString().split('T')[0] + 'T18:00';

    // 1. Strict Capacity Check (Max 6 Boeing / Max 6 Airbus)
    const capCheck = checkSimultaneousCapacityLimits(manufacturer, testStartISO, testEndISO, excludeBookingId);
    if (!capCheck.allowed) {
      blockedUntilDate = testStartObj.toISOString().split('T')[0];
      continue;
    }

    // 2. Physical Hangar Bay Free Check
    const overlapping = allBookings.filter(b => {
      if (b.status === 'Pending Approval' || b.status === 'Cancelled') return false;
      if (excludeBookingId && (b.id === excludeBookingId || b._id === excludeBookingId)) return false;
      return isOverlapping(testStartISO, testEndISO, b.startDate, b.endDate);
    });

    const freeHangar = HANGAR_LIST.find(hCode => {
      const isOccupied = overlapping.some(b => formatHangarId(b.hangarId) === hCode);
      return !isOccupied;
    });

    if (!freeHangar) {
      blockedUntilDate = testStartObj.toISOString().split('T')[0];
      continue;
    }

    // Found earliest available continuous window!
    const blockedUntilFormatted = blockedUntilDate
      ? formatNice(new Date(blockedUntilDate + 'T12:00:00.000Z'))
      : null;

    // Collect additional distinct alternative slot periods (up to 3 upcoming options)
    const alternativeSlots = [{
      startDate: testStartObj.toISOString().split('T')[0],
      endDate: testEndObj.toISOString().split('T')[0],
      startISO: testStartISO,
      endISO: testEndISO,
      hangar: freeHangar,
      tatDays: tatDays,
      formattedStart: formatNice(testStartObj),
      formattedEnd: formatNice(testEndObj),
      periodText: `From ${formatNice(testStartObj)} to ${formatNice(testEndObj)}`,
      label: 'Earliest Available'
    }];

    let searchOffset = offset + Math.max(2, Math.floor(tatDays / 2));
    while (searchOffset <= maxSearchDays && alternativeSlots.length < 3) {
      const altStartObj = new Date(baseDate.getTime() + searchOffset * 24 * 60 * 60 * 1000);
      const altEndObj = new Date(altStartObj.getTime() + tatDays * 24 * 60 * 60 * 1000);
      altEndObj.setHours(18, 0, 0, 0);

      const altStartISO = altStartObj.toISOString().split('T')[0] + 'T08:00';
      const altEndISO = altEndObj.toISOString().split('T')[0] + 'T18:00';

      const altCap = checkSimultaneousCapacityLimits(manufacturer, altStartISO, altEndISO, excludeBookingId);
      if (altCap.allowed) {
        const altOverlapping = allBookings.filter(b => {
          if (b.status === 'Pending Approval' || b.status === 'Cancelled') return false;
          if (excludeBookingId && (b.id === excludeBookingId || b._id === excludeBookingId)) return false;
          return isOverlapping(altStartISO, altEndISO, b.startDate, b.endDate);
        });

        const altFreeHangar = HANGAR_LIST.find(hCode => {
          return !altOverlapping.some(b => formatHangarId(b.hangarId) === hCode);
        });

        if (altFreeHangar) {
          alternativeSlots.push({
            startDate: altStartObj.toISOString().split('T')[0],
            endDate: altEndObj.toISOString().split('T')[0],
            startISO: altStartISO,
            endISO: altEndISO,
            hangar: altFreeHangar,
            tatDays: tatDays,
            formattedStart: formatNice(altStartObj),
            formattedEnd: formatNice(altEndObj),
            periodText: `From ${formatNice(altStartObj)} to ${formatNice(altEndObj)}`,
            label: `Alternative ${alternativeSlots.length + 1}`
          });
          searchOffset += Math.max(3, Math.floor(tatDays / 2));
          continue;
        }
      }
      searchOffset++;
    }

    const availablePeriodText = `From ${formatNice(testStartObj)} to ${formatNice(testEndObj)}`;

    const mfrName = (manufacturer || 'Airbus').toLowerCase().includes('boeing') ? 'Boeing' : 'Airbus';

    return {
      found: true,
      suggestedStartDate: testStartObj.toISOString().split('T')[0],
      suggestedEndDate: testEndObj.toISOString().split('T')[0],
      suggestedStartISO: testStartISO,
      suggestedEndISO: testEndISO,
      suggestedHangar: freeHangar,
      tatDays: tatDays,
      blockedUntilDate: blockedUntilDate,
      blockedUntilFormatted: blockedUntilFormatted,
      formattedStart: formatNice(testStartObj),
      formattedEnd: formatNice(testEndObj),
      periodText: availablePeriodText,
      alternativeSlots: alternativeSlots,
      message: blockedUntilFormatted
        ? `You are already handling 6 ${mfrName} aircraft simultaneously until ${blockedUntilFormatted}. We can only accept this ${mfrName} aircraft after ${blockedUntilFormatted}. Earliest recommended period: from ${formatNice(testStartObj)} to ${formatNice(testEndObj)} in Hangar ${formatHangarId(freeHangar)} (${tatDays} Days TAT).`
        : `Available period found from ${formatNice(testStartObj)} to ${formatNice(testEndObj)} in Hangar ${formatHangarId(freeHangar)} (${tatDays} Days TAT).`
    };
  }

  return {
    found: false,
    message: 'No available hangar slot found within the next 365 days under the strict 6-Boeing / 6-Airbus constraint.'
  };
};

/**
 * Intelligent Automatic Hangar Allocation & Operational Capacity Engine
 */
export const checkAutomaticHangarAllocation = (manufacturer, aircraftType, startDateStr, endDateStr, excludeBookingId = null) => {
  const capCheck = checkSimultaneousCapacityLimits(manufacturer, startDateStr, endDateStr, excludeBookingId);
  if (!capCheck.allowed) {
    const suggestion = findEarliestAvailableSlot(manufacturer, aircraftType, startDateStr, endDateStr, 'C-CHECK', excludeBookingId);
    const enrichedMessage = suggestion && suggestion.found
      ? `${capCheck.message} Suggested available period: from ${suggestion.formattedStart} to ${suggestion.formattedEnd} in Hangar ${formatHangarId(suggestion.suggestedHangar)}.`
      : capCheck.message;

    return {
      ...capCheck,
      message: enrichedMessage,
      assignedHangar: null,
      suggestion: suggestion && suggestion.found ? suggestion : null
    };
  }

  const allBookings = getBookings();
  const overlappingBookings = allBookings.filter(b => {
    if (b.status === 'Pending Approval' || b.status === 'Cancelled') return false;
    if (excludeBookingId && (b.id === excludeBookingId || b._id === excludeBookingId)) return false;
    return isOverlapping(startDateStr, endDateStr, b.startDate, b.endDate);
  });

  // Assign first available hangar 1A..2F, 3, 4
  const assignedHangar = HANGAR_LIST.find(hCode => {
    const isHangarOccupied = overlappingBookings.some(b => formatHangarId(b.hangarId) === hCode);
    return !isHangarOccupied;
  });

  if (!assignedHangar) {
    const suggestion = findEarliestAvailableSlot(manufacturer, aircraftType, startDateStr, endDateStr, 'C-CHECK', excludeBookingId);
    const enrichedMessage = suggestion && suggestion.found
      ? `No hangar bay is available during requested interval. Suggested available period: from ${suggestion.formattedStart} to ${suggestion.formattedEnd} in Hangar ${formatHangarId(suggestion.suggestedHangar)}.`
      : 'No hangar bay is available during the requested time window.';

    return {
      allowed: false,
      reason: 'NO_HANGAR_AVAILABLE',
      message: enrichedMessage,
      assignedHangar: null,
      currentOccupancy: capCheck.currentOccupancy,
      suggestion: suggestion && suggestion.found ? suggestion : null
    };
  }

  return {
    allowed: true,
    reason: 'SUCCESS',
    assignedHangar: assignedHangar,
    message: `Hangar ${assignedHangar} has been automatically assigned.`,
    currentOccupancy: capCheck.currentOccupancy,
    suggestion: null
  };
};

// Legacy slot availability check wrapper
export const checkSlotAvailability = (hangarId, startDateStr, endDateStr, excludeBookingId = null) => {
  const result = checkAutomaticHangarAllocation('Airbus', 'A320 NEO', startDateStr, endDateStr, excludeBookingId);
  return {
    isAvailable: result.allowed,
    message: result.message,
    conflictingBooking: null,
    details: result
  };
};

// Save Booking (Supports Auto-allocation & Database Persistence)
export const saveBooking = async (bookingData, isPendingApproval = false) => {
  const manufacturer = bookingData.manufacturer || bookingData.ac || 'Airbus';
  const aircraftType = bookingData.aircraftType || bookingData.acType || 'A320 NEO';
  const cleanReg = normalizeAircraftReg(bookingData.aircraftReg || 'VT-NEW');
  const customer = (bookingData.customer || bookingData.operator || 'Commercial Carrier').trim();

  let assignedHangar = bookingData.hangarId || 'Unassigned';
  let status = isPendingApproval ? 'Pending Approval' : (bookingData.status || 'Reserved');

  // Strict enforcement: Never exceed 6 Boeing or 6 Airbus simultaneously
  if (!isPendingApproval && status !== 'Cancelled' && bookingData.startDate && bookingData.endDate) {
    const capCheck = checkSimultaneousCapacityLimits(
      manufacturer,
      bookingData.startDate,
      bookingData.endDate,
      bookingData.id
    );
    if (!capCheck.allowed) {
      throw new Error(capCheck.message);
    }
  }

  if (!isPendingApproval && (!assignedHangar || assignedHangar === 'Unassigned')) {
    const allocation = checkAutomaticHangarAllocation(
      manufacturer,
      aircraftType,
      bookingData.startDate,
      bookingData.endDate
    );

    if (!allocation.allowed) {
      throw new Error(allocation.message);
    }
    assignedHangar = allocation.assignedHangar;
  }

  const imageUrl = getAircraftImageUrl(manufacturer, aircraftType, bookingData.imageUrl, cleanReg);
  const payload = {
    id: bookingData.id || `BK-${Math.floor(1000 + Math.random() * 9000)}`,
    aircraftReg: cleanReg,
    customer: customer,
    ac: manufacturer,
    acType: aircraftType,
    tat: bookingData.tat !== undefined && bookingData.tat !== null ? Number(bookingData.tat) : (bookingData.tatDays !== undefined && bookingData.tatDays !== null ? Number(bookingData.tatDays) : null),
    check: bookingData.check || bookingData.maintenanceType || 'C-CHECK',
    startDate: (bookingData.startDate || '').replace(' ', 'T'),
    endDate: (bookingData.endDate || '').replace(' ', 'T'),
    month: bookingData.month || bookingData.monthPlanned || '',
    status: status,
    hangarId: assignedHangar,
    flightNo: bookingData.flightNo,
    route: bookingData.route,
    remarks: bookingData.remarks,
    engineerName: bookingData.engineerName,
    imageUrl: bookingData.imageUrl || imageUrl,
    photoCredit: bookingData.photoCredit,
    photoLink: bookingData.photoLink,
    segments: Array.isArray(bookingData.segments) ? bookingData.segments : [],
    parentBookingId: bookingData.parentBookingId || null,
    allocationOptionId: bookingData.allocationOptionId || null
  };

  try {
    const res = await fetch(`${API_BASE}/bookings`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (res.ok) {
      const saved = await res.json();
      const normalizedSaved = normalizeBookings([{ ...payload, ...saved }])[0];
      const idx = cachedBookings.findIndex(b => b.id === normalizedSaved.id);
      if (idx !== -1) {
        cachedBookings[idx] = normalizedSaved;
      } else {
        cachedBookings.unshift(normalizedSaved);
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(cachedBookings));
      return normalizedSaved;
    }
  } catch (err) {
    console.warn('API save fallback to local storage:', err);
  }

  const normalizedPayload = normalizeBookings([payload])[0];
  const idx = cachedBookings.findIndex(b => b.id === normalizedPayload.id);
  if (idx !== -1) {
    cachedBookings[idx] = normalizedPayload;
  } else {
    cachedBookings.unshift(normalizedPayload);
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(cachedBookings));
  return normalizedPayload;
};

/**
 * Save Multi-Hangar Combinatorial Allocation Plan
 * Atomically saves the master booking and its hangar movement segments
 */
export const saveAllocationPlan = async (aircraftData, selectedPlan) => {
  if (!selectedPlan || !selectedPlan.segments || selectedPlan.segments.length === 0) {
    throw new Error('Invalid allocation plan to save.');
  }

  const firstSeg = selectedPlan.segments[0];
  const primaryHangar = firstSeg.hangarId;
  const cleanReg = normalizeAircraftReg(aircraftData.aircraftReg || 'VT-NEW');
  const cleanRegCode = cleanReg.replace(/[^A-Za-z0-9]/g, '').slice(-3) || '001';

  const masterPayload = {
    id: `BK-${Math.floor(1000 + Math.random() * 9000)}`,
    aircraftReg: cleanReg,
    flightNo: aircraftData.flightNo || `${cleanReg.slice(0, 2).toUpperCase()}-${cleanRegCode}`,
    customer: aircraftData.customer || aircraftData.operator || 'IndiGo Airlines',
    operator: aircraftData.customer || aircraftData.operator || 'IndiGo Airlines',
    ac: aircraftData.manufacturer || aircraftData.ac || 'Airbus',
    manufacturer: aircraftData.manufacturer || aircraftData.ac || 'Airbus',
    acType: aircraftData.aircraftType || aircraftData.acType || 'A320 NEO',
    aircraftType: aircraftData.aircraftType || aircraftData.acType || 'A320 NEO',
    tat: selectedPlan.totalDaysCovered || aircraftData.tat || 60,
    tatDays: selectedPlan.totalDaysCovered || aircraftData.tat || 60,
    check: aircraftData.check || aircraftData.maintenanceType || 'C-CHECK',
    maintenanceType: aircraftData.check || aircraftData.maintenanceType || 'C-CHECK',
    startDate: (aircraftData.startDate || firstSeg.startISO).replace(' ', 'T'),
    endDate: (aircraftData.endDate || selectedPlan.segments[selectedPlan.segments.length - 1].endISO).replace(' ', 'T'),
    month: aircraftData.month || '',
    monthPlanned: aircraftData.month || '',
    status: 'Reserved',
    hangarId: formatHangarId(primaryHangar),
    route: aircraftData.route || 'ORIGIN ➔ HYD MRO',
    remarks: selectedPlan.movementsCount === 0 
      ? `Continuous in Hangar ${primaryHangar} (${selectedPlan.totalDaysCovered} Days)`
      : `Multi-Bay Plan: ${selectedPlan.segments.map(s => `Hangar ${s.hangarId} (${s.days}d)`).join(' ➔ ')}`,
    engineerName: aircraftData.engineerName || 'Eng. Shift Lead',
    imageUrl: aircraftData.imageUrl || null,
    photoCredit: aircraftData.photoCredit || null,
    photoLink: aircraftData.photoLink || null,
    segments: selectedPlan.segments.map((seg, idx) => ({
      segmentIndex: idx + 1,
      hangarId: formatHangarId(seg.hangarId),
      startDate: seg.startISO || seg.startDate,
      endDate: seg.endISO || seg.endDate,
      days: seg.days,
      movement: seg.movement,
      from: seg.from,
      to: seg.to
    })),
    allocationOptionId: selectedPlan.optionId
  };

  return await saveBooking(masterPayload);
};


// Update Booking
export const updateBooking = async (id, bookingData) => {
  const isPending = bookingData.status === 'Pending Approval';
  const isCancelled = bookingData.status === 'Cancelled';

  // Validate strict simultaneous limits (Max 6 Boeing, Max 6 Airbus)
  if (!isPending && !isCancelled && bookingData.startDate && bookingData.endDate) {
    const manufacturer = bookingData.manufacturer || bookingData.ac || 'Airbus';
    const capCheck = checkSimultaneousCapacityLimits(
      manufacturer,
      bookingData.startDate,
      bookingData.endDate,
      id
    );
    if (!capCheck.allowed) {
      throw new Error(capCheck.message);
    }
  }

  if (!isPending && (!bookingData.hangarId || bookingData.hangarId === 'Unassigned')) {
    const allocation = checkAutomaticHangarAllocation(
      bookingData.manufacturer || bookingData.ac || 'Airbus',
      bookingData.aircraftType || bookingData.acType || 'A320 NEO',
      bookingData.startDate,
      bookingData.endDate,
      id
    );
    if (!allocation.allowed) {
      throw new Error(allocation.message);
    }
    bookingData.hangarId = allocation.assignedHangar;
    if (bookingData.status === 'Pending Approval') {
      bookingData.status = 'Reserved';
    }
  }

  const cleanReg = normalizeAircraftReg(bookingData.aircraftReg || 'VT-NEW');
  const tatVal = bookingData.tat !== undefined && bookingData.tat !== null 
    ? Number(bookingData.tat) 
    : (bookingData.tatDays !== undefined && bookingData.tatDays !== null ? Number(bookingData.tatDays) : null);

  const payload = {
    ...bookingData,
    aircraftReg: cleanReg,
    hangarId: formatHangarId(bookingData.hangarId),
    tat: tatVal,
    tatDays: tatVal,
    remarks: bookingData.remarks || (tatVal ? `${tatVal} Days` : ''),
    startDate: (bookingData.startDate || '').replace(' ', 'T'),
    endDate: (bookingData.endDate || '').replace(' ', 'T')
  };

  try {
    const res = await fetch(`${API_BASE}/bookings/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!res.ok) {
      const errRes = await res.json().catch(() => ({}));
      throw new Error(errRes.message || 'Failed to update booking');
    }

    const updated = await res.json();
    const normalizedUpdated = normalizeBookings([{ ...payload, ...updated }])[0];
    const idx = cachedBookings.findIndex(b => b.id === id);
    if (idx !== -1) cachedBookings[idx] = normalizedUpdated;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cachedBookings));
    return normalizedUpdated;
  } catch (err) {
    const idx = cachedBookings.findIndex(b => b.id === id);
    if (idx === -1) throw new Error('Booking not found');
    const normalized = normalizeBookings([{ ...cachedBookings[idx], ...payload }])[0];
    cachedBookings[idx] = normalized;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cachedBookings));
    return cachedBookings[idx];
  }
};

// Update Status directly for a Booking
export const updateBookingStatus = async (id, newStatus) => {
  const bookings = getBookings();
  const booking = bookings.find(b => b.id === id);
  if (!booking) throw new Error('Booking not found');

  return await updateBooking(id, {
    ...booking,
    status: newStatus
  });
};

// Approve Pending Booking & Automatically Allocate Hangar
export const approvePendingBooking = async (id) => {
  const bookings = getBookings();
  const booking = bookings.find(b => b.id === id);
  if (!booking) throw new Error('Booking not found');

  const allocation = checkAutomaticHangarAllocation(
    booking.manufacturer,
    booking.aircraftType,
    booking.startDate,
    booking.endDate,
    id
  );

  if (!allocation.allowed) {
    throw new Error(`Cannot approve booking: ${allocation.message}`);
  }

  return await updateBooking(id, {
    ...booking,
    hangarId: allocation.assignedHangar,
    status: 'Reserved'
  });
};

// Delete Booking
export const deleteBooking = async (id) => {
  try {
    const res = await fetch(`${API_BASE}/bookings/${id}`, { method: 'DELETE' });
    if (!res.ok) {
      const errRes = await res.json().catch(() => ({}));
      throw new Error(errRes.message || 'Failed to delete booking');
    }
    cachedBookings = cachedBookings.filter(b => b.id !== id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cachedBookings));
    return true;
  } catch (err) {
    cachedBookings = cachedBookings.filter(b => b.id !== id);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cachedBookings));
    return true;
  }
};

// Dynamic Hangar Status Matrix for H01..H12 with automatic release
export const getHangarStatuses = (referenceDateISO = new Date().toISOString()) => {
  const bookings = getBookings();
  const refTime = new Date(referenceDateISO).getTime();

  return HANGAR_LIST.map((hangarCode, index) => {
    // Hangar occupied only if refTime is within [startDate, endDate)
    const activeBooking = bookings.find(b => {
      if (formatHangarId(b.hangarId) !== hangarCode) return false;
      if (b.status === 'Pending Approval' || b.status === 'Cancelled') return false;
      const start = new Date(b.startDate).getTime();
      const end = new Date(b.endDate).getTime();
      return refTime >= start && refTime < end; // Released immediately after end time
    });

    const upcomingBookings = bookings
      .filter(b => formatHangarId(b.hangarId) === hangarCode && b.status !== 'Pending Approval' && b.status !== 'Cancelled' && new Date(b.startDate).getTime() >= refTime)
      .sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime());

    const complexName = hangarCode.startsWith('1')
      ? 'Hangar 1 Complex'
      : hangarCode.startsWith('2')
      ? 'Hangar 2 Complex'
      : hangarCode === '3' || hangarCode.startsWith('3')
      ? 'Hangar 3'
      : 'Hangar 4';

    return {
      id: index + 1,
      name: hangarCode,
      complex: complexName,
      isOccupied: !!activeBooking,
      activeBooking: activeBooking || null,
      whenFree: activeBooking ? activeBooking.endDate : 'Available Now',
      upcomingBookings: upcomingBookings,
      nextBooking: upcomingBookings[0] || null
    };
  });
};

// Dynamic Apron Parking Status Matrix for AP-01..AP-10 with automatic release
export const getApronStatuses = (referenceDateISO = new Date().toISOString()) => {
  const bookings = getBookings();
  const refTime = new Date(referenceDateISO).getTime();

  return APRON_LIST.map((apronCode, index) => {
    const activeBooking = bookings.find(b => {
      if (formatHangarId(b.hangarId) !== apronCode) return false;
      if (b.status === 'Pending Approval' || b.status === 'Cancelled') return false;
      const start = new Date(b.startDate).getTime();
      const end = new Date(b.endDate).getTime();
      return refTime >= start && refTime < end;
    });

    const upcomingBookings = bookings
      .filter(b => formatHangarId(b.hangarId) === apronCode && b.status !== 'Pending Approval' && b.status !== 'Cancelled' && new Date(b.startDate).getTime() >= refTime)
      .sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime());

    return {
      id: index + 1,
      name: apronCode,
      complex: 'Apron Parking Stands',
      type: 'Tarmac Parking',
      isOccupied: !!activeBooking,
      activeBooking: activeBooking || null,
      whenFree: activeBooking ? activeBooking.endDate : 'Available Now',
      upcomingBookings: upcomingBookings,
      nextBooking: upcomingBookings[0] || null
    };
  });
};

// Dynamic Hangar Status Matrix for a Date Range Period [startDateISO, endDateISO]
export const getHangarStatusesForPeriod = (startDateISO, endDateISO) => {
  const bookings = getBookings();
  const startTime = new Date(startDateISO).getTime();
  const endTime = new Date(endDateISO).getTime();

  return HANGAR_LIST.map((hangarCode, index) => {
    // Bookings overlapping with [startTime, endTime]
    const periodBookings = bookings
      .filter(b => {
        if (formatHangarId(b.hangarId) !== hangarCode) return false;
        if (b.status === 'Cancelled') return false;
        const start = new Date(b.startDate).getTime();
        const end = new Date(b.endDate).getTime();
        return start < endTime && end > startTime;
      })
      .sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime());

    const isOccupied = periodBookings.length > 0;
    const activeBooking = periodBookings[0] || null;

    const upcomingBookings = bookings
      .filter(b => formatHangarId(b.hangarId) === hangarCode && b.status !== 'Cancelled' && new Date(b.startDate).getTime() >= endTime)
      .sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime());

    const complexName = hangarCode.startsWith('1')
      ? 'Hangar 1 Complex'
      : hangarCode.startsWith('2')
      ? 'Hangar 2 Complex'
      : hangarCode === '3' || hangarCode.startsWith('3')
      ? 'Hangar 3'
      : 'Hangar 4';

    return {
      id: index + 1,
      name: hangarCode,
      complex: complexName,
      isOccupied,
      activeBooking,
      periodBookings,
      whenFree: isOccupied ? periodBookings[periodBookings.length - 1].endDate : 'Available Throughout Period',
      upcomingBookings,
      nextBooking: periodBookings[0] || upcomingBookings[0] || null
    };
  });
};

// Dynamic Apron Status Matrix for a Date Range Period [startDateISO, endDateISO]
export const getApronStatusesForPeriod = (startDateISO, endDateISO) => {
  const bookings = getBookings();
  const startTime = new Date(startDateISO).getTime();
  const endTime = new Date(endDateISO).getTime();

  return APRON_LIST.map((apronCode, index) => {
    const periodBookings = bookings
      .filter(b => {
        if (formatHangarId(b.hangarId) !== apronCode) return false;
        if (b.status === 'Cancelled') return false;
        const start = new Date(b.startDate).getTime();
        const end = new Date(b.endDate).getTime();
        return start < endTime && end > startTime;
      })
      .sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime());

    const isOccupied = periodBookings.length > 0;
    const activeBooking = periodBookings[0] || null;

    const upcomingBookings = bookings
      .filter(b => formatHangarId(b.hangarId) === apronCode && b.status !== 'Cancelled' && new Date(b.startDate).getTime() >= endTime)
      .sort((a, b) => new Date(a.startDate).getTime() - new Date(b.startDate).getTime());

    return {
      id: index + 1,
      name: apronCode,
      complex: 'Apron Parking Stands',
      type: 'Tarmac Parking',
      isOccupied,
      activeBooking,
      periodBookings,
      whenFree: isOccupied ? periodBookings[periodBookings.length - 1].endDate : 'Available Throughout Period',
      upcomingBookings,
      nextBooking: periodBookings[0] || upcomingBookings[0] || null
    };
  });
};

// Requirement 14: Real-time Metric Counters Helper
export const getRealtimeMetrics = (referenceDateISO = new Date().toISOString()) => {
  const bookings = getBookings();
  const refTime = new Date(referenceDateISO).getTime();

  // Active aircraft currently parked in hangars & aprons
  const activeBookings = bookings.filter(b => {
    if (b.status === 'Pending Approval' || b.status === 'Cancelled') return false;
    const start = new Date(b.startDate).getTime();
    const end = new Date(b.endDate).getTime();
    return refTime >= start && refTime < end;
  });

  const airbusParked = activeBookings.filter(b => b.manufacturer === 'Airbus').length;
  const boeingParked = activeBookings.filter(b => b.manufacturer === 'Boeing').length;
  const totalAircraft = airbusParked + boeingParked;

  const activeHangarSlots = activeBookings
    .map(b => formatHangarId(b.hangarId))
    .filter(h => HANGAR_LIST.includes(h));
  const occupiedHangars = new Set(activeHangarSlots).size;
  const availableHangars = Math.max(0, TOTAL_HANGARS - occupiedHangars);

  const activeApronSlots = activeBookings
    .map(b => formatHangarId(b.hangarId))
    .filter(a => APRON_LIST.includes(a));
  const occupiedApron = new Set(activeApronSlots).size;
  const availableApron = Math.max(0, TOTAL_APRON_SLOTS - occupiedApron);

  const pendingApproval = bookings.filter(b => b.status === 'Pending Approval').length;

  return {
    availableHangars,
    occupiedHangars,
    availableApron,
    occupiedApron,
    airbusParked,
    boeingParked,
    totalAircraft,
    pendingApproval
  };
};

// Batch Import Bookings from Excel / CSV to API and localStorage
export const importBookingsFromExcel = async (newBookings, replaceAll = false) => {
  if (!newBookings || !Array.isArray(newBookings) || newBookings.length === 0) {
    throw new Error('No valid booking entries to import.');
  }

  const existing = getBookings();
  const processed = newBookings.map((b, idx) => {
    const operator = b.customer || b.operator || 'Commercial Carrier';
    const manufacturer = b.ac || b.manufacturer || 'Airbus';
    const aircraftType = b.acType || b.aircraftType || 'A320 NEO';
    const tat = b.tat !== undefined && b.tat !== null ? Number(b.tat) : (b.tatDays !== undefined && b.tatDays !== null ? Number(b.tatDays) : null);
    const check = b.check || b.maintenanceType || 'C-CHECK';
    const month = b.month || b.monthPlanned || '';
    const cleanReg = normalizeAircraftReg(b.aircraftReg || 'VT-NEW');
    const cleanRegCode = cleanReg.replace(/[^A-Za-z0-9]/g, '').slice(-3) || String(idx + 1);
    const hangar = b.hangarId && b.hangarId !== 'Unassigned' ? formatHangarId(b.hangarId) : HANGAR_LIST[idx % HANGAR_LIST.length];

    return {
      id: b.id || `EX-${1001 + idx}`,
      aircraftReg: cleanReg,
      customer: operator,
      operator: operator,
      ac: manufacturer,
      manufacturer: manufacturer,
      acType: aircraftType,
      aircraftType: aircraftType,
      tat: tat,
      tatDays: tat,
      check: check,
      maintenanceType: check,
      startDate: (b.startDate || '2026-07-25T08:00').replace(' ', 'T'),
      endDate: (b.endDate || '2026-07-29T18:00').replace(' ', 'T'),
      month: month,
      monthPlanned: month,
      status: b.status || 'Reserved',
      hangarId: hangar,
      flightNo: b.flightNo || `${cleanReg.slice(0, 2).toUpperCase()}-${cleanRegCode}`,
      route: b.route || 'ORIGIN ➔ HYD MRO',
      remarks: b.remarks || (tat ? `${tat} Days` : check),
      engineerName: b.engineerName || 'Eng. Technical Lead',
      imageUrl: b.imageUrl || null,
      photoCredit: b.photoCredit || null,
      photoLink: b.photoLink || null
    };
  });

  // If replaceAll, completely replace local dataset
  let merged;
  if (replaceAll) {
    merged = processed;
  } else {
    const existingIds = new Set(processed.map(p => p.id));
    const filteredExisting = existing.filter(e => !existingIds.has(e.id));
    merged = [...processed, ...filteredExisting];
  }

  cachedBookings = normalizeBookings(merged);
  isCacheLoaded = true;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(cachedBookings));

  // Sync to MongoDB backend API
  try {
    const res = await fetch(`${API_BASE}/bookings/import`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ newBookings: processed, replaceAll })
    });

    if (res.ok) {
      const data = await res.json();
      if (data && Array.isArray(data.bookings) && data.bookings.length > 0) {
        cachedBookings = normalizeBookings(data.bookings);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(cachedBookings));
      }
    }
  } catch (err) {
    console.warn('Backend sync failed, saved locally:', err);
  }

  return cachedBookings;
};

// Batch Import Bookings from CSV to API or localStorage
export const importBookingsFromCSV = async (newBookings) => {
  return await importBookingsFromExcel(newBookings, false);
};



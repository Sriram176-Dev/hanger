/**
 * GMR Aero Technic MRO - Smart Hangar Planning & Combinatorial Allocation Engine
 * 
 * Intelligently searches all 12 Hangar Bays (1A..1F & 2A..2F) to find all feasible
 * single-bay and multi-bay movement combinations covering 100% of the required TAT.
 */

import { HANGAR_LIST, formatHangarId, isOverlapping, findEarliestAvailableSlot } from './bookingService';
import * as XLSX from 'xlsx';

export const HANGAR_CAPABILITIES = {
  '1A': { name: '1A', complex: 'Hangar 1', types: ['Airbus', 'Boeing', 'ATR'], widebody: false, paintCapable: false, heavyCapable: true },
  '1B': { name: '1B', complex: 'Hangar 1', types: ['Airbus', 'Boeing', 'ATR'], widebody: false, paintCapable: false, heavyCapable: true },
  '1C': { name: '1C', complex: 'Hangar 1', types: ['Airbus', 'Boeing', 'ATR'], widebody: false, paintCapable: false, heavyCapable: true },
  '1D': { name: '1D', complex: 'Hangar 1', types: ['Airbus', 'Boeing', 'ATR'], widebody: false, paintCapable: false, heavyCapable: true },
  '1E': { name: '1E', complex: 'Hangar 1', types: ['Airbus', 'Boeing', 'ATR'], widebody: false, paintCapable: false, heavyCapable: true },
  '1F': { name: '1F', complex: 'Hangar 1', types: ['Airbus', 'Boeing', 'ATR'], widebody: false, paintCapable: false, heavyCapable: true },
  '2A': { name: '2A', complex: 'Hangar 2', types: ['Airbus', 'Boeing', 'ATR'], widebody: true, paintCapable: true, heavyCapable: true },
  '2B': { name: '2B', complex: 'Hangar 2', types: ['Airbus', 'Boeing', 'ATR'], widebody: true, paintCapable: true, heavyCapable: true },
  '2C': { name: '2C', complex: 'Hangar 2', types: ['Airbus', 'Boeing', 'ATR'], widebody: true, paintCapable: true, heavyCapable: true },
  '2E': { name: '2E', complex: 'Hangar 2', types: ['Airbus', 'Boeing', 'ATR'], widebody: false, paintCapable: false, heavyCapable: true },
  '2F': { name: '2F', complex: 'Hangar 2', types: ['Airbus', 'Boeing', 'ATR'], widebody: false, paintCapable: false, heavyCapable: true },
  '3': { name: '3', complex: 'Hangar 3', types: ['Airbus', 'Boeing', 'ATR'], widebody: false, paintCapable: false, heavyCapable: true },
  '4': { name: '4', complex: 'Hangar 4', types: ['Airbus', 'Boeing', 'ATR'], widebody: false, paintCapable: false, heavyCapable: true }
};

/**
 * Format date string to display format (e.g., "01-Oct-2026")
 */
export const formatDisplayDate = (isoStr) => {
  if (!isoStr) return 'N/A';
  const d = new Date(isoStr);
  if (isNaN(d.getTime())) return isoStr;
  const day = String(d.getDate()).padStart(2, '0');
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const month = months[d.getMonth()];
  const year = d.getFullYear();
  return `${day}-${month}-${year}`;
};

/**
 * Calculate difference in days between two ISO date strings (inclusive)
 */
export const getIntervalDays = (startIso, endIso) => {
  const s = new Date(startIso.split('T')[0]).getTime();
  const e = new Date(endIso.split('T')[0]).getTime();
  const diffTime = e - s;
  const days = Math.round(diffTime / (1000 * 60 * 60 * 24));
  return Math.max(1, days);
};

/**
 * Check if a specific hangar is compatible with an aircraft type/scope
 */
export const isHangarCompatible = (hangarCode, manufacturer, aircraftType, scope) => {
  const cap = HANGAR_CAPABILITIES[hangarCode];
  if (!cap) return true;

  const isWidebody = ['A350', 'A380', 'A330', 'A340', 'B777', 'B787', 'B747', 'B777X'].some(w =>
    (aircraftType || '').toUpperCase().includes(w)
  );

  if (isWidebody && !cap.widebody) {
    return false; // Widebody requires widebody-rated bays (2A..2D)
  }

  if ((scope || '').toUpperCase().includes('PAINT') && !cap.paintCapable) {
    return false;
  }

  return true;
};

/**
 * Extract active bookings that occupy a given hangar during an interval
 */
export const getHangarOccupancies = (hangarCode, allBookings, excludeBookingId = null) => {
  const code = formatHangarId(hangarCode);
  return allBookings.filter(b => {
    if (excludeBookingId && b.id === excludeBookingId) return false;
    if (b.status === 'Cancelled' || b.status === 'Pending Approval') return false;

    // Check if single booking or multi-segment booking in this hangar
    if (b.segments && Array.isArray(b.segments) && b.segments.length > 0) {
      return b.segments.some(seg => formatHangarId(seg.hangarId) === code);
    }

    return formatHangarId(b.hangarId) === code;
  });
};

/**
 * Get contiguous free availability slots for a specific hangar bay between startISO and endISO
 */
export const getHangarFreeIntervals = (hangarCode, startISO, endISO, allBookings, excludeBookingId = null) => {
  const reqStart = new Date(startISO).getTime();
  const reqEnd = new Date(endISO).getTime();
  if (reqEnd <= reqStart) return [];

  const occupancies = getHangarOccupancies(hangarCode, allBookings, excludeBookingId);

  // Collect overlapping occupancy blocks in this bay
  const busyBlocks = [];
  occupancies.forEach(b => {
    if (b.segments && Array.isArray(b.segments) && b.segments.length > 0) {
      b.segments.forEach(seg => {
        if (formatHangarId(seg.hangarId) === formatHangarId(hangarCode)) {
          const s = new Date(seg.startDate).getTime();
          const e = new Date(seg.endDate).getTime();
          if (s < reqEnd && e > reqStart) {
            busyBlocks.push({ start: Math.max(reqStart, s), end: Math.min(reqEnd, e) });
          }
        }
      });
    } else {
      const s = new Date(b.startDate).getTime();
      const e = new Date(b.endDate).getTime();
      if (s < reqEnd && e > reqStart) {
        busyBlocks.push({ start: Math.max(reqStart, s), end: Math.min(reqEnd, e) });
      }
    }
  });

  // Sort & merge busy blocks
  busyBlocks.sort((a, b) => a.start - b.start);
  const mergedBusy = [];
  busyBlocks.forEach(blk => {
    if (mergedBusy.length === 0) {
      mergedBusy.push({ ...blk });
    } else {
      const prev = mergedBusy[mergedBusy.length - 1];
      if (blk.start <= prev.end) {
        prev.end = Math.max(prev.end, blk.end);
      } else {
        mergedBusy.push({ ...blk });
      }
    }
  });

  // Invert busy blocks to get free windows
  const freeIntervals = [];
  let cursor = reqStart;

  mergedBusy.forEach(busy => {
    if (busy.start > cursor) {
      freeIntervals.push({
        hangarId: formatHangarId(hangarCode),
        start: cursor,
        end: busy.start,
        startDate: new Date(cursor).toISOString().substring(0, 16),
        endDate: new Date(busy.start).toISOString().substring(0, 16)
      });
    }
    cursor = Math.max(cursor, busy.end);
  });

  if (cursor < reqEnd) {
    freeIntervals.push({
      hangarId: formatHangarId(hangarCode),
      start: cursor,
      end: reqEnd,
      startDate: new Date(cursor).toISOString().substring(0, 16),
      endDate: new Date(reqEnd).toISOString().substring(0, 16)
    });
  }

  return freeIntervals;
};

/**
 * Intelligent Combinatorial Multi-Hangar Path Search Engine
 * 
 * Computes all possible continuous paths from Check-in to Check-out across all 12 hangars.
 * Explores:
 * 1. 0 movements (Single continuous hangar)
 * 2. 1 movement (2 hangars)
 * 3. 2 movements (3 hangars)
 * 4. Multi movements (up to maxMovements)
 */
export const generateAllAllocationPlans = (aircraftData, allBookings = [], options = {}) => {
  const {
    aircraftReg = 'VT-NEW',
    customer = 'IndiGo Airlines',
    manufacturer = 'Airbus',
    aircraftType = 'A320 NEO',
    tat = 60,
    check = 'C-CHECK',
    startDate = '2026-10-01T08:00',
    endDate = '2026-11-29T18:00',
    excludeBookingId = null
  } = aircraftData;

  const maxMovements = options.maxMovements !== undefined ? options.maxMovements : 5;
  const maxOptions = options.maxOptions || 8;

  const reqStart = new Date(startDate).getTime();
  const reqEnd = new Date(endDate).getTime();

  if (isNaN(reqStart) || isNaN(reqEnd) || reqEnd <= reqStart) {
    return {
      success: false,
      plans: [],
      error: 'Invalid start or end date specified.',
      diagnostics: null
    };
  }

  const totalTatDays = Math.max(1, Math.round((reqEnd - reqStart) / (1000 * 60 * 60 * 24)));

  // 1. Build list of compatible hangars
  const compatibleHangars = HANGAR_LIST.filter(hCode =>
    isHangarCompatible(hCode, manufacturer, aircraftType, check)
  );

  if (compatibleHangars.length === 0) {
    return {
      success: false,
      plans: [],
      error: `No compatible hangars found at GMR MRO facility for aircraft type ${aircraftType} and check ${check}.`,
      diagnostics: {
        reason: 'INCOMPATIBLE_AIRCRAFT_SPEC',
        detail: 'Widebody or special check requirement could not be matched with any hangar bay.'
      }
    };
  }

  // 2. Compute free intervals across each compatible hangar
  const hangarFreeMap = new Map();
  compatibleHangars.forEach(hCode => {
    const freeSlots = getHangarFreeIntervals(hCode, startDate, endDate, allBookings, excludeBookingId);
    hangarFreeMap.set(hCode, freeSlots);
  });

  const feasiblePlans = [];

  // 3. Search: Combinatorial Recursive Path Finder
  // Finds chains of [segment1, segment2, ...] where:
  // segment[0].start == reqStart, segment[last].end == reqEnd, and segment[i].end == segment[i+1].start
  const findChains = (currentTime, currentChain, usedHangarsSet, movesCount) => {
    if (currentTime >= reqEnd) {
      feasiblePlans.push([...currentChain]);
      return;
    }

    if (movesCount > maxMovements || feasiblePlans.length >= 200) {
      return;
    }

    // Try all compatible hangars
    for (const hCode of compatibleHangars) {
      const freeSlots = hangarFreeMap.get(hCode) || [];

      for (const slot of freeSlots) {
        // Can this slot be attached to current time?
        if (slot.start <= currentTime && slot.end > currentTime) {
          const segEnd = Math.min(reqEnd, slot.end);
          const segStart = currentTime;

          // Only accept segment if duration is at least 1 day (or full remaining)
          const segDurationDays = Math.round((segEnd - segStart) / (1000 * 60 * 60 * 24));
          if (segDurationDays < 1 && segEnd < reqEnd) continue;

          const nextMovesCount = currentChain.length === 0 ? 0 : movesCount + 1;

          const segment = {
            hangarId: hCode,
            start: segStart,
            end: segEnd,
            startDate: new Date(segStart).toISOString().substring(0, 16),
            endDate: new Date(segEnd).toISOString().substring(0, 16),
            days: Math.max(1, segDurationDays)
          };

          currentChain.push(segment);
          findChains(segEnd, currentChain, new Set([...usedHangarsSet, hCode]), nextMovesCount);
          currentChain.pop();
        }
      }
    }
  };

  findChains(reqStart, [], new Set(), 0);

  // 4. Format & Score each feasible plan
  const formattedPlans = feasiblePlans.map((rawChain, planIndex) => {
    const totalMovements = Math.max(0, rawChain.length - 1);
    const uniqueHangars = [...new Set(rawChain.map(s => s.hangarId))];

    // Format individual movement breakdown table matching user requirement
    const scheduleRows = rawChain.map((seg, segIdx) => {
      const isInitial = segIdx === 0;
      const movementLabel = isInitial ? 'Initial Docking' : `Bay Move #${segIdx}`;
      return {
        optionNumber: planIndex + 1,
        hangar: `Hangar ${formatHangarId(seg.hangarId)}`,
        hangarId: formatHangarId(seg.hangarId),
        from: formatDisplayDate(seg.startDate),
        to: formatDisplayDate(seg.endDate),
        startISO: seg.startDate,
        endISO: seg.endDate,
        days: seg.days,
        movement: movementLabel,
        isInitial: isInitial,
        complex: `Complex ${formatHangarId(seg.hangarId)[0]}`
      };
    });

    const sumDays = scheduleRows.reduce((acc, r) => acc + r.days, 0);
    const maxSingleStay = Math.max(...scheduleRows.map(r => r.days));

    // Complexity & Preference Score (Lower is better: 0 movements is best)
    let score = totalMovements * 100;

    // Favor longer single stays
    score -= (maxSingleStay / totalTatDays) * 30;

    // Favor staying in same complex (Hangar 1 or Hangar 2)
    const complexes = new Set(scheduleRows.map(r => r.complex));
    if (complexes.size > 1) score += 40;

    return {
      optionId: planIndex + 1,
      name: totalMovements === 0 ? 'Single-Bay Optimal (0 Movements)' : `Feasible Option ${planIndex + 1} (${totalMovements} Movement${totalMovements > 1 ? 's' : ''})`,
      movementsCount: totalMovements,
      totalDaysCovered: sumDays,
      requiredTatDays: totalTatDays,
      coveragePercent: Math.min(100, Math.round((sumDays / totalTatDays) * 100)),
      uniqueHangarsCount: uniqueHangars.length,
      uniqueHangarsList: uniqueHangars,
      segments: scheduleRows,
      score: score,
      isRecommended: false,
      efficiencyRating: totalMovements === 0 ? 'Optimal (100%)' : totalMovements <= 2 ? 'High Efficiency' : 'Moderate Moves',
      reasoning: totalMovements === 0
        ? `Aircraft remains docked in Hangar ${uniqueHangars[0]} for full ${totalTatDays}-day duration without repositioning.`
        : `Aircraft successfully accommodates full ${totalTatDays} days across ${uniqueHangars.length} bays (${uniqueHangars.join(' ➔ ')}).`
    };
  });

  // Sort plans by score: Fewest movements first, then longest stay
  formattedPlans.sort((a, b) => {
    if (a.movementsCount !== b.movementsCount) {
      return a.movementsCount - b.movementsCount;
    }
    return a.score - b.score;
  });

  // Re-number options 1..N and set top recommendation
  const topPlans = formattedPlans.slice(0, maxOptions).map((p, idx) => ({
    ...p,
    optionId: idx + 1,
    isRecommended: idx === 0,
    name: idx === 0 && p.movementsCount === 0 
      ? 'Option 1 • Recommended Optimal (0 Hangar Movements)'
      : `Option ${idx + 1} • Feasible (${p.movementsCount} Movement${p.movementsCount === 1 ? '' : 's'})`,
    segments: p.segments.map(seg => ({ ...seg, optionNumber: idx + 1 }))
  }));

  // 5. Diagnostics if no feasible plan found
  if (topPlans.length === 0) {
    const dailyOccupancy = [];
    const stepMs = 24 * 60 * 60 * 1000;
    const bottleneckDates = [];

    for (let t = reqStart; t < reqEnd; t += stepMs) {
      const dIso = new Date(t).toISOString().substring(0, 10);
      const freeHangarsOnDay = compatibleHangars.filter(hCode => {
        const slots = hangarFreeMap.get(hCode) || [];
        return slots.some(s => s.start <= t && s.end > t);
      });

      if (freeHangarsOnDay.length === 0) {
        bottleneckDates.push(dIso);
      }
      dailyOccupancy.push({ date: dIso, freeCount: freeHangarsOnDay.length });
    }

    const suggestion = findEarliestAvailableSlot(
      manufacturer,
      aircraftType,
      startDate,
      endDate,
      check,
      excludeBookingId
    );

    return {
      success: false,
      plans: [],
      error: 'No feasible hangar allocation found for the required period.',
      diagnostics: {
        totalDays: totalTatDays,
        bottleneckDatesCount: bottleneckDates.length,
        bottleneckDates: bottleneckDates.slice(0, 10),
        suggestion: suggestion.found ? suggestion : null,
        reason: bottleneckDates.length > 0
          ? `All ${compatibleHangars.length} compatible hangar bays are 100% occupied during ${bottleneckDates.length} days (e.g. ${bottleneckDates.slice(0, 3).map(formatDisplayDate).join(', ')}).`
          : 'High maintenance density or capacity limits prevented finding a contiguous non-overlapping path.'
      }
    };
  }

  return {
    success: true,
    aircraft: {
      reg: aircraftReg,
      operator: customer,
      manufacturer,
      aircraftType,
      tat: totalTatDays,
      check,
      checkIn: formatDisplayDate(startDate),
      checkOut: formatDisplayDate(endDate),
      startDateISO: startDate,
      endDateISO: endDate
    },
    plansCount: topPlans.length,
    plans: topPlans,
    optimalPlan: topPlans[0]
  };
};

/**
 * Export generated allocation plan to Excel workbook
 */
export const exportAllocationPlanToExcel = (aircraftInfo, plan) => {
  if (!plan || !plan.segments || plan.segments.length === 0) {
    throw new Error('No allocation segments to export.');
  }

  const exportRows = plan.segments.map(seg => ({
    'Option': seg.optionNumber,
    'Aircraft Reg': aircraftInfo.reg,
    'Operator': aircraftInfo.operator,
    'Type': aircraftInfo.aircraftType,
    'Maintenance Scope': aircraftInfo.check,
    'Hangar Bay': seg.hangar,
    'From Date': seg.from,
    'To Date': seg.to,
    'Days': seg.days,
    'Movement Status': seg.movement,
    'Complex': seg.complex
  }));

  const worksheet = XLSX.utils.json_to_sheet(exportRows);
  worksheet['!cols'] = [
    { wch: 8 }, { wch: 14 }, { wch: 20 }, { wch: 16 }, { wch: 18 },
    { wch: 14 }, { wch: 14 }, { wch: 14 }, { wch: 8 }, { wch: 18 }, { wch: 14 }
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'HangarAllocationPlan');
  const filename = `GMR_Hangar_Allocation_${aircraftInfo.reg}_${plan.optionId}.xlsx`;
  XLSX.writeFile(workbook, filename);
  return filename;
};

export default {
  generateAllAllocationPlans,
  isHangarCompatible,
  getHangarFreeIntervals,
  exportAllocationPlanToExcel,
  formatDisplayDate,
  getIntervalDays,
  HANGAR_CAPABILITIES
};

import * as XLSX from 'xlsx';
import { getAircraftImageUrl, HANGAR_LIST, formatHangarId } from './bookingService';

// Candidate paths to look for the Excel file in public folder
const EXCEL_CANDIDATE_PATHS = [
  './HANGAR PLAN - 2026 (10) - Copy.xlsx',
  '/HANGAR PLAN - 2026 (10) - Copy.xlsx',
  './HANGAR PLAN - 2026 (10) - Copy (3).xlsx',
  '/HANGAR PLAN - 2026 (10) - Copy (3).xlsx',
  'HANGAR PLAN - 2026 (10) - Copy.xlsx',
  'HANGAR PLAN - 2026 (10) - Copy (3).xlsx'
];

/**
 * Convert Excel serial date or string to ISO string (YYYY-MM-DDTHH:mm)
 */
export const excelSerialToISO = (serial, defaultHour = 8) => {
  if (!serial && serial !== 0) return null;
  
  if (typeof serial === 'string') {
    const trimmed = serial.trim();
    if (!trimmed) return null;
    
    // Handle YYYY-MM-DDTHH:mm or YYYY-MM-DD HH:mm
    if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(trimmed)) {
      return trimmed.replace(' ', 'T').substring(0, 16);
    }
    
    // Handle YYYY-MM-DD
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      const hh = String(defaultHour).padStart(2, '0');
      return `${trimmed}T${hh}:00`;
    }

    // Handle DD/MM/YYYY or DD-MM-YYYY
    const ddmmyyyy = trimmed.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
    if (ddmmyyyy) {
      const day = ddmmyyyy[1].padStart(2, '0');
      const month = ddmmyyyy[2].padStart(2, '0');
      const year = ddmmyyyy[3];
      const hour = ddmmyyyy[4] ? ddmmyyyy[4].padStart(2, '0') : String(defaultHour).padStart(2, '0');
      const min = ddmmyyyy[5] || '00';
      return `${year}-${month}-${day}T${hour}:${min}`;
    }

    const d = new Date(trimmed);
    if (!isNaN(d.getTime())) {
      const y = d.getFullYear();
      const m = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      const hh = String(defaultHour).padStart(2, '0');
      return `${y}-${m}-${day}T${hh}:00`;
    }
  }

  const num = Number(serial);
  if (isNaN(num) || num <= 0) return null;

  try {
    const parsed = XLSX.SSF.parse_date_code(num);
    if (parsed) {
      const y = parsed.y;
      const m = String(parsed.m).padStart(2, '0');
      const d = String(parsed.d).padStart(2, '0');
      const hh = String(parsed.H !== undefined && parsed.H !== 0 ? parsed.H : defaultHour).padStart(2, '0');
      const mm = String(parsed.M || 0).padStart(2, '0');
      return `${y}-${m}-${d}T${hh}:${mm}`;
    }
  } catch (err) {
    console.warn('Error parsing Excel date code:', serial, err);
  }

  return null;
};

/**
 * Map status codes from Excel (IP, C, S, T) to application status labels
 */
export const mapExcelStatus = (code) => {
  const c = code ? String(code).trim().toUpperCase() : '';
  switch (c) {
    case 'IP':
    case 'IN PROGRESS':
    case 'MAINTENANCE IN PROGRESS':
      return 'Maintenance In Progress';
    case 'C':
    case 'COMPLETED':
      return 'Completed';
    case 'S':
    case 'SCHEDULED':
    case 'RESERVED':
      return 'Reserved';
    case 'T':
    case 'TENTATIVE':
      return 'Tentative';
    case 'PENDING':
    case 'PENDING APPROVAL':
      return 'Pending Approval';
    case 'CANCELLED':
      return 'Cancelled';
    default:
      return code ? String(code).trim() : 'Reserved';
  }
};

/**
 * Map manufacturer from aircraft model & type
 */
export const mapManufacturer = (acStr, acTypeStr) => {
  const combined = `${acStr || ''} ${acTypeStr || ''}`.toUpperCase();
  if (combined.includes('A3') || combined.includes('AIRBUS') || combined.includes('CEO') || combined.includes('NEO')) {
    return 'Airbus';
  }
  if (combined.includes('B7') || combined.includes('BOEING') || combined.includes('NG') || combined.includes('MAX') || combined.includes('BCF')) {
    return 'Boeing';
  }
  if (combined.includes('ATR')) {
    return 'ATR';
  }
  return 'Airbus';
};

/**
 * Normalize aircraft type name
 */
export const mapAircraftType = (acStr, acTypeStr) => {
  const ac = (acStr || '').trim();
  const type = (acTypeStr || '').trim();
  if (ac && type && !ac.toLowerCase().includes(type.toLowerCase()) && !type.toLowerCase().includes(ac.toLowerCase())) {
    return `${ac} ${type}`;
  }
  return ac || type || 'A320neo';
};

/**
 * Parse an Excel or CSV File ArrayBuffer/Blob
 * Supports both exported format & raw Hangar Plan format
 */
export const parseUploadedExcelFile = async (file) => {
  const arrayBuffer = await file.arrayBuffer();
  const workbook = XLSX.read(arrayBuffer, { type: 'array', cellDates: false });
  
  // Pick the best sheet
  const sheetName = workbook.SheetNames.includes('HangarPlan') 
    ? 'HangarPlan' 
    : (workbook.SheetNames.includes('Sheet1') ? 'Sheet1' : workbook.SheetNames[0]);
  
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) {
    throw new Error(`Sheet "${sheetName}" not found in uploaded file.`);
  }

  const rawRows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
  if (!rawRows || rawRows.length < 2) {
    throw new Error('Uploaded file is empty or missing data rows.');
  }

  // Find the header row
  let headerIdx = -1;
  for (let i = 0; i < Math.min(10, rawRows.length); i++) {
    const row = rawRows[i];
    if (!Array.isArray(row)) continue;
    const rowStr = row.map(c => String(c).trim().toUpperCase()).join(' | ');
    if (
      rowStr.includes('AIRCRAFT') || 
      rowStr.includes('REG') || 
      rowStr.includes('OPERATOR') || 
      rowStr.includes('CUSTOMER') || 
      rowStr.includes('BOOKING ID')
    ) {
      headerIdx = i;
      break;
    }
  }

  if (headerIdx === -1) {
    headerIdx = 0; // fallback to first row as header
  }

  const headerRow = rawRows[headerIdx].map(c => String(c).trim().toUpperCase());
  
  // Helper to find column index by keywords
  const findCol = (keywords) => {
    return headerRow.findIndex(h => keywords.some(k => h === k || h.includes(k)));
  };

  const idCol = findCol(['BOOKING ID', 'BOOKING_ID', 'ID']);
  const regCol = findCol(['AIRCRAFT REG', 'AIRCRAFT REGN', 'REGISTRATION', 'REGN', 'REG', 'AIRCRAFT']);
  const flightCol = findCol(['FLIGHT NO', 'FLIGHT NUMBER', 'FLIGHT', 'FLIGHT_NO']);
  const operatorCol = findCol(['OPERATOR', 'CUSTOMER', 'AIRLINE', 'CLIENT']);
  const mfrCol = findCol(['MANUFACTURER', 'MAKE', 'AC']);
  const typeCol = findCol(['AIRCRAFT TYPE', 'AC TYPE', 'TYPE', 'MODEL']);
  const hangarCol = findCol(['HANGAR BAY', 'ASSIGNED HANGAR', 'HANGAR', 'BAY', 'HANGAR ID']);
  const scopeCol = findCol(['MAINTENANCE SCOPE', 'MAINTENANCE TYPE', 'SCOPE', 'CHECK', 'WORK SCOPE']);
  const engineerCol = findCol(['LEAD ENGINEER', 'ENGINEER NAME', 'ENGINEER']);
  const startCol = findCol(['START DATE', 'ARRIVAL', 'START', 'START_DATE', 'IN DATE']);
  const endCol = findCol(['END DATE', 'DEPARTURE', 'END', 'END_DATE', 'OUT DATE']);
  const statusCol = findCol(['STATUS', 'STATE']);
  const tatCol = findCol(['TAT DAYS', 'TAT', 'TAT_DAYS']);
  const remarksCol = findCol(['REMARKS', 'NOTES', 'COMMENT', 'COMMENTS']);
  const monthCol = findCol(['MONTH', 'MONTH PLANNED']);

  const parsedBookings = [];
  const hangarsCount = HANGAR_LIST.length;

  for (let i = headerIdx + 1; i < rawRows.length; i++) {
    const row = rawRows[i];
    if (!row || !Array.isArray(row) || row.every(cell => !cell && cell !== 0)) continue;

    // Get registration
    const reg = (regCol !== -1 && row[regCol] !== undefined) 
      ? String(row[regCol]).trim() 
      : (row[0] ? String(row[0]).trim() : '');

    if (!reg || reg.length < 2) continue;

    const operator = (operatorCol !== -1 && row[operatorCol]) ? String(row[operatorCol]).trim() : 'GMR Partner Airline';
    const mfrRaw = (mfrCol !== -1 && row[mfrCol]) ? String(row[mfrCol]).trim() : '';
    const typeRaw = (typeCol !== -1 && row[typeCol]) ? String(row[typeCol]).trim() : '';
    const manufacturer = mapManufacturer(mfrRaw, typeRaw);
    const aircraftType = mapAircraftType(mfrRaw, typeRaw);

    const tatRaw = (tatCol !== -1 && row[tatCol] !== '') ? row[tatCol] : null;
    const tatDays = tatRaw !== null && !isNaN(Number(tatRaw)) ? Number(tatRaw) : null;

    const maintenanceType = (scopeCol !== -1 && row[scopeCol]) ? String(row[scopeCol]).trim() : 'Routine Check';
    const engineerName = (engineerCol !== -1 && row[engineerCol]) ? String(row[engineerCol]).trim() : 'Eng. Technical Lead';

    const startDateRaw = (startCol !== -1) ? row[startCol] : null;
    const endDateRaw = (endCol !== -1) ? row[endCol] : null;

    const startDate = excelSerialToISO(startDateRaw, 8) || '2026-07-25T08:00';
    const endDate = excelSerialToISO(endDateRaw, 18) || '2026-07-30T18:00';

    const statusRaw = (statusCol !== -1 && row[statusCol]) ? row[statusCol] : 'Reserved';
    const status = mapExcelStatus(statusRaw);

    const bookingIndex = parsedBookings.length + 1;
    const cleanRegCode = reg.replace(/[^A-Za-z0-9]/g, '').slice(-3) || String(bookingIndex);

    let hangarId = (hangarCol !== -1 && row[hangarCol]) ? formatHangarId(row[hangarCol]) : null;
    if (!hangarId || hangarId === 'Unassigned') {
      hangarId = HANGAR_LIST[parsedBookings.length % hangarsCount];
    }

    const flightNo = (flightCol !== -1 && row[flightCol]) 
      ? String(row[flightCol]).trim() 
      : `${reg.slice(0, 2).toUpperCase()}-${cleanRegCode}`;

    const id = (idCol !== -1 && row[idCol]) 
      ? String(row[idCol]).trim() 
      : `EX-${1000 + bookingIndex}`;

    const monthPlanned = (monthCol !== -1 && row[monthCol]) ? String(row[monthCol]).trim() : '';
    const remarks = (remarksCol !== -1 && row[remarksCol]) 
      ? String(row[remarksCol]).trim() 
      : (tatDays ? `${tatDays} Days` : 'Imported via Excel Schedule');

    const imageUrl = getAircraftImageUrl(manufacturer, aircraftType, null, reg);

    parsedBookings.push({
      id,
      aircraftReg: reg,
      customer: operator,
      operator: operator,
      ac: mfrRaw || manufacturer,
      manufacturer: manufacturer,
      acType: typeRaw || aircraftType,
      aircraftType: aircraftType,
      tat: tatDays,
      tatDays: tatDays,
      check: maintenanceType,
      maintenanceType: maintenanceType,
      startDate,
      endDate,
      month: monthPlanned,
      monthPlanned: monthPlanned,
      status,
      hangarId: formatHangarId(hangarId),
      flightNo,
      route: 'ORIGIN ➔ HYD MRO',
      remarks,
      engineerName,
      imageUrl
    });
  }

  return parsedBookings;
};


/**
 * Export Bookings to Excel Format (.xlsx)
 * Guaranteed exact round-trip format compatibility
 */
export const exportBookingsToExcel = (bookings, filename = null) => {
  if (!bookings || !Array.isArray(bookings) || bookings.length === 0) {
    throw new Error('No bookings data available to export.');
  }

  const exportData = bookings.map((b) => ({
    'AIRCRAFT REGN': b.aircraftReg || '',
    'CUSTOMER': b.customer || b.operator || '',
    'A/C': b.ac || b.manufacturer || 'Airbus',
    'A/C TYPE': b.acType || b.aircraftType || '',
    'TAT': b.tat !== undefined && b.tat !== null ? b.tat : (b.tatDays !== undefined && b.tatDays !== null ? b.tatDays : ''),
    'CHECK': b.check || b.maintenanceType || 'C-CHECK',
    'START DATE': b.startDate ? b.startDate.replace('T', ' ') : '',
    'END DATE': b.endDate ? b.endDate.replace('T', ' ') : '',
    'MONTH': b.month || b.monthPlanned || '',
    'STATUS': b.status || 'Reserved'
  }));

  const worksheet = XLSX.utils.json_to_sheet(exportData);

  // Set nice column widths for neat Excel spreadsheet
  worksheet['!cols'] = [
    { wch: 16 }, // AIRCRAFT REGN
    { wch: 20 }, // CUSTOMER
    { wch: 14 }, // A/C
    { wch: 16 }, // A/C TYPE
    { wch: 10 }, // TAT
    { wch: 18 }, // CHECK
    { wch: 20 }, // START DATE
    { wch: 20 }, // END DATE
    { wch: 14 }, // MONTH
    { wch: 16 }  // STATUS
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'HangarPlan');

  const now = new Date();
  const dateStr = now.toISOString().split('T')[0];
  const finalFilename = filename || `GMR_Hangar_Schedule_Export_${dateStr}.xlsx`;

  XLSX.writeFile(workbook, finalFilename);
  return finalFilename;
};

/**
 * Download a formatted Sample Excel Template file
 */
export const downloadSampleExcelTemplate = () => {
  const sampleData = [
    {
      'AIRCRAFT REGN': 'VT-IZL',
      'CUSTOMER': 'INDIGO',
      'A/C': 'Airbus',
      'A/C TYPE': 'A320 NEO',
      'TAT': 6,
      'CHECK': 'C-CHECK',
      'START DATE': '2026-07-22 08:00',
      'END DATE': '2026-07-28 18:00',
      'MONTH': 'JULY',
      'STATUS': 'Reserved'
    },
    {
      'AIRCRAFT REGN': 'VT-EXF',
      'CUSTOMER': 'AIR INDIA',
      'A/C': 'Airbus',
      'A/C TYPE': 'A320 CEO',
      'TAT': 7,
      'CHECK': 'HEAVY CHECK',
      'START DATE': '2026-07-24 06:00',
      'END DATE': '2026-07-31 18:00',
      'MONTH': 'JULY',
      'STATUS': 'Maintenance In Progress'
    },
    {
      'AIRCRAFT REGN': 'VT-SGK',
      'CUSTOMER': 'SPICEJET',
      'A/C': 'Boeing',
      'A/C TYPE': 'B737-800',
      'TAT': 5,
      'CHECK': 'PHASE CHECK',
      'START DATE': '2026-08-01 08:00',
      'END DATE': '2026-08-06 18:00',
      'MONTH': 'AUG',
      'STATUS': 'Tentative'
    }
  ];

  const worksheet = XLSX.utils.json_to_sheet(sampleData);
  worksheet['!cols'] = [
    { wch: 16 }, { wch: 20 }, { wch: 14 }, { wch: 16 },
    { wch: 10 }, { wch: 18 }, { wch: 20 }, { wch: 20 },
    { wch: 14 }, { wch: 16 }
  ];

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'HangarPlan');
  XLSX.writeFile(workbook, 'Sample_GMR_Hangar_Schedule_Template.xlsx');
};

/**
 * Fetch and parse default Excel file from frontend/public
 * Returns array of normalized booking objects
 */
export const loadExcelScheduleData = async () => {
  let arrayBuffer = null;
  let successPath = null;

  for (const path of EXCEL_CANDIDATE_PATHS) {
    try {
      const encodedUrl = encodeURI(path);
      const res = await fetch(encodedUrl);
      if (res.ok) {
        const buffer = await res.arrayBuffer();
        if (buffer && buffer.byteLength > 1000) {
          arrayBuffer = buffer;
          successPath = path;
          break;
        }
      }
    } catch (err) {
      // Continue trying next candidate path
    }
  }

  if (!arrayBuffer) {
    console.warn('Could not locate Excel file in candidate public paths:', EXCEL_CANDIDATE_PATHS);
    return null;
  }

  try {
    const fakeFile = { arrayBuffer: async () => arrayBuffer };
    const parsed = await parseUploadedExcelFile(fakeFile);
    console.info(`[Excel Service] Successfully parsed ${parsed.length} aircraft schedules from ${successPath}`);
    return parsed;
  } catch (err) {
    console.error('[Excel Service] Error parsing default Excel workbook:', err);
    return null;
  }
};


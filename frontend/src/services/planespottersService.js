/**
 * GMR Aero Technic - Planespotters.net Live Aircraft Photo Service
 * Fetches original, high-resolution aircraft photos from Planespotters.net API based on registration.
 */

const STORAGE_CACHE_KEY = 'gmr_planespotters_photo_cache_v1';
const MEMORY_CACHE = new Map();
const IN_FLIGHT_REQUESTS = new Map();

// Load cache from localStorage
const loadLocalCache = () => {
  try {
    const raw = localStorage.getItem(STORAGE_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      Object.entries(parsed).forEach(([reg, data]) => {
        MEMORY_CACHE.set(reg, data);
      });
    }
  } catch (err) {
    console.warn('Could not read Planespotters cache from localStorage', err);
  }
};

// Save cache to localStorage (debounced)
let saveTimeout = null;
const persistCache = () => {
  if (saveTimeout) clearTimeout(saveTimeout);
  saveTimeout = setTimeout(() => {
    try {
      const obj = {};
      MEMORY_CACHE.forEach((val, key) => {
        obj[key] = val;
      });
      localStorage.setItem(STORAGE_CACHE_KEY, JSON.stringify(obj));
    } catch (err) {
      console.warn('Could not persist Planespotters cache to localStorage', err);
    }
  }, 1000);
};

// Initialize cache
loadLocalCache();

/**
 * Clean & normalize aircraft registration code (e.g. "vt exj" -> "VT-EXJ", "a6-ego" -> "A6-EGO")
 */
export const normalizeAircraftReg = (reg) => {
  if (!reg || typeof reg !== 'string') return '';
  return reg
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
};

/**
 * Synchronous cache lookup for instantaneous rendering
 */
export const getAircraftPhotoSync = (reg) => {
  const cleanReg = normalizeAircraftReg(reg);
  if (!cleanReg) return null;
  return MEMORY_CACHE.get(cleanReg) || null;
};

/**
 * Fetch aircraft photo metadata from Planespotters.net by registration
 * @param {string} reg - Aircraft registration code (e.g. "VT-EXJ")
 * @returns {Promise<{ found: boolean, imageUrl: string|null, thumbnailUrl: string|null, link: string|null, photographer: string|null, source: string }>}
 */
export const fetchAircraftPhoto = async (reg) => {
  const cleanReg = normalizeAircraftReg(reg);
  if (!cleanReg) {
    return { found: false, imageUrl: null, link: null, photographer: null, source: 'Planespotters.net' };
  }

  // 1. Check in-memory cache
  if (MEMORY_CACHE.has(cleanReg)) {
    return MEMORY_CACHE.get(cleanReg);
  }

  // 2. Avoid duplicate concurrent requests for the same registration
  if (IN_FLIGHT_REQUESTS.has(cleanReg)) {
    return IN_FLIGHT_REQUESTS.get(cleanReg);
  }

  const fetchPromise = (async () => {
    let photoData = null;

    // Try backend proxy endpoint first (/api/planespotters/:reg)
    try {
      const backendRes = await fetch(`/api/planespotters/${encodeURIComponent(cleanReg)}`);
      if (backendRes.ok) {
        const json = await backendRes.json();
        if (json && (json.found || json.imageUrl)) {
          photoData = {
            found: true,
            registration: cleanReg,
            imageUrl: json.imageUrl,
            thumbnailUrl: json.thumbnailUrl || json.imageUrl,
            link: json.link || `https://www.planespotters.net/search?q=${encodeURIComponent(cleanReg)}`,
            photographer: json.photographer || 'Planespotters Contributor',
            source: 'Planespotters.net'
          };
        }
      }
    } catch (backendErr) {
      // Backend not running / offline - fallback to direct public endpoint
    }

    // Direct fetch from Planespotters.net public API
    if (!photoData) {
      try {
        const directUrl = `https://api.planespotters.net/pub/photos/reg/${encodeURIComponent(cleanReg)}`;
        const directRes = await fetch(directUrl);
        if (directRes.ok) {
          const directJson = await directRes.json();
          const photos = directJson && Array.isArray(directJson.photos) ? directJson.photos : [];
          if (photos.length > 0) {
            const top = photos[0];
            photoData = {
              found: true,
              registration: cleanReg,
              imageUrl: top.thumbnail_large?.src || top.thumbnail?.src || null,
              thumbnailUrl: top.thumbnail?.src || top.thumbnail_large?.src || null,
              link: top.link || `https://www.planespotters.net/search?q=${encodeURIComponent(cleanReg)}`,
              photographer: top.photographer || 'Planespotters Contributor',
              source: 'Planespotters.net'
            };
          }
        }
      } catch (directErr) {
        console.warn(`Planespotters direct lookup failed for ${cleanReg}:`, directErr.message);
      }
    }

    // If still no photo found
    if (!photoData) {
      photoData = {
        found: false,
        registration: cleanReg,
        imageUrl: null,
        thumbnailUrl: null,
        link: `https://www.planespotters.net/search?q=${encodeURIComponent(cleanReg)}`,
        photographer: null,
        source: 'Planespotters.net'
      };
    }

    MEMORY_CACHE.set(cleanReg, photoData);
    persistCache();
    IN_FLIGHT_REQUESTS.delete(cleanReg);
    return photoData;
  })();

  IN_FLIGHT_REQUESTS.set(cleanReg, fetchPromise);
  return fetchPromise;
};

/**
 * Preload photos in background for an array of aircraft registrations
 */
export const preloadAircraftPhotos = async (registrations = [], onUpdate) => {
  const uniqueRegs = [...new Set(registrations.map(normalizeAircraftReg).filter(Boolean))];
  const pending = uniqueRegs.filter(reg => !MEMORY_CACHE.has(reg));

  // Process in batches of 4 to be polite to the API
  const batchSize = 4;
  for (let i = 0; i < pending.length; i += batchSize) {
    const batch = pending.slice(i, i + batchSize);
    await Promise.allSettled(batch.map(reg => fetchAircraftPhoto(reg)));
    if (onUpdate && typeof onUpdate === 'function') {
      onUpdate();
    }
  }
};

/**
 * Get an SVG / CSS based placeholder when no photo exists on Planespotters
 */
export const getAircraftPlaceholder = (registration, manufacturer = 'Airbus', aircraftType = 'A320') => {
  const isAirbus = (manufacturer || '').toLowerCase().includes('airbus') || (aircraftType || '').startsWith('A');
  const bgGradient = isAirbus ? 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)' : 'linear-gradient(135deg, #4f46e5 0%, #3730a3 100%)';
  return {
    isPlaceholder: true,
    bgGradient,
    registration: registration || 'N/A',
    aircraftType: `${manufacturer || ''} ${aircraftType || ''}`.trim()
  };
};

export default {
  normalizeAircraftReg,
  getAircraftPhotoSync,
  fetchAircraftPhoto,
  preloadAircraftPhotos,
  getAircraftPlaceholder
};

import express from 'express';

const router = express.Router();

// In-memory cache for Planespotters API responses
const photoCache = new Map();
const CACHE_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours

// Helper to normalize aircraft registration string
export const normalizeReg = (rawReg) => {
  if (!rawReg || typeof rawReg !== 'string') return '';
  return rawReg
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-');
};

/**
 * GET /api/planespotters/:reg
 * Fetch aircraft photo from Planespotters.net by registration
 */
router.get('/:reg', async (req, res) => {
  try {
    const rawReg = req.params.reg;
    const cleanReg = normalizeReg(rawReg);

    if (!cleanReg) {
      return res.status(400).json({ error: 'Aircraft registration is required', found: false });
    }

    // Check memory cache
    const cached = photoCache.get(cleanReg);
    if (cached && (Date.now() - cached.timestamp < CACHE_TTL_MS)) {
      return res.json(cached.data);
    }

    // Fetch from Planespotters.net public API
    const planespottersUrl = `https://api.planespotters.net/pub/photos/reg/${encodeURIComponent(cleanReg)}`;
    const response = await fetch(planespottersUrl, {
      headers: {
        'User-Agent': 'GMRAeroTechnic-MRO/1.0 (https://gmraerotech.com; info@gmraerotech.com)'
      }
    });

    if (!response.ok) {
      const errorResult = {
        found: false,
        registration: cleanReg,
        imageUrl: null,
        message: `Planespotters returned HTTP ${response.status}`
      };
      // Cache negative response for 10 minutes to prevent spamming
      photoCache.set(cleanReg, { data: errorResult, timestamp: Date.now() - (CACHE_TTL_MS - 10 * 60 * 1000) });
      return res.json(errorResult);
    }

    const data = await response.json();
    const photos = data && Array.isArray(data.photos) ? data.photos : [];

    if (photos.length > 0) {
      const topPhoto = photos[0];
      const result = {
        found: true,
        registration: cleanReg,
        imageUrl: topPhoto.thumbnail_large?.src || topPhoto.thumbnail?.src || null,
        thumbnailUrl: topPhoto.thumbnail?.src || topPhoto.thumbnail_large?.src || null,
        link: topPhoto.link || `https://www.planespotters.net/search?q=${encodeURIComponent(cleanReg)}`,
        photographer: topPhoto.photographer || 'Planespotters Contributor',
        source: 'Planespotters.net'
      };

      // Store in cache
      photoCache.set(cleanReg, { data: result, timestamp: Date.now() });
      return res.json(result);
    }

    // No photo found for this registration
    const notFoundResult = {
      found: false,
      registration: cleanReg,
      imageUrl: null,
      message: 'No photo found on Planespotters.net for this registration'
    };

    photoCache.set(cleanReg, { data: notFoundResult, timestamp: Date.now() });
    return res.json(notFoundResult);

  } catch (error) {
    console.error(`Planespotters lookup error for ${req.params.reg}:`, error.message);
    return res.status(500).json({
      found: false,
      registration: req.params.reg,
      imageUrl: null,
      error: error.message
    });
  }
});

export default router;

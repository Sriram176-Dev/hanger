import express from 'express';
import Booking from '../models/Booking.js';
import User from '../models/User.js';
import { seedDatabaseIfEmpty } from '../config/db.js';

const router = express.Router();

const isOverlapping = (startA, endA, startB, endB) => {
  const aStart = new Date(startA).getTime();
  const aEnd = new Date(endA).getTime();
  const bStart = new Date(startB).getTime();
  const bEnd = new Date(endB).getTime();
  return aStart < bEnd && aEnd > bStart;
};

// Strict Capacity Validator: Max 6 Boeing & Max 6 Airbus simultaneously
const checkSimultaneousCapacity = async (manufacturer, startDateStr, endDateStr, excludeId = null) => {
  if (!startDateStr || !endDateStr) return { allowed: true };
  const newStart = new Date(startDateStr).getTime();
  const newEnd = new Date(endDateStr).getTime();
  if (isNaN(newStart) || isNaN(newEnd) || newEnd <= newStart) return { allowed: true };

  const allBookings = await Booking.find({});
  const overlapping = allBookings.filter(b => {
    if (b.status === 'Pending Approval' || b.status === 'Cancelled') return false;
    if (excludeId && (b.id === excludeId || String(b._id) === String(excludeId))) return false;
    return isOverlapping(startDateStr, endDateStr, b.startDate, b.endDate);
  });

  const timestamps = new Set([newStart, newEnd]);
  overlapping.forEach(b => {
    const s = new Date(b.startDate).getTime();
    const e = new Date(b.endDate).getTime();
    if (s >= newStart && s < newEnd) timestamps.add(s);
    if (e > newStart && e <= newEnd) timestamps.add(e);
  });

  let peakBoeing = 0;
  let peakAirbus = 0;

  Array.from(timestamps).sort((a, b) => a - b).forEach(t => {
    const activeAtT = overlapping.filter(b => {
      const s = new Date(b.startDate).getTime();
      const e = new Date(b.endDate).getTime();
      return t >= s && t < e;
    });
    const bCount = activeAtT.filter(b => (b.manufacturer === 'Boeing' || b.ac === 'Boeing')).length;
    const aCount = activeAtT.filter(b => (b.manufacturer === 'Airbus' || b.ac === 'Airbus')).length;
    if (bCount > peakBoeing) peakBoeing = bCount;
    if (aCount > peakAirbus) peakAirbus = aCount;
  });

  const mfr = (manufacturer || 'Airbus').toLowerCase();
  if (mfr.includes('boeing') && (peakBoeing + 1) > 6) {
    return {
      allowed: false,
      reason: 'BOEING_LIMIT_EXCEEDED',
      message: `You are handling 6 Boeing aircraft already (Strict Limit: Max 6). We cannot accept a 7th Boeing during this timeframe.`
    };
  }
  if (mfr.includes('airbus') && (peakAirbus + 1) > 6) {
    return {
      allowed: false,
      reason: 'AIRBUS_LIMIT_EXCEEDED',
      message: `You are handling 6 Airbus aircraft already (Strict Limit: Max 6). We cannot accept a 7th Airbus during this timeframe.`
    };
  }
  return { allowed: true };
};

// 1. GET /api/bookings
router.get('/', async (req, res) => {
  try {
    const bookings = await Booking.find({}).sort({ createdAt: -1 });
    return res.json(bookings);
  } catch (err) {
    console.error('Fetch Bookings Error:', err);
    return res.status(500).json({ error: 'Database Error', message: err.message });
  }
});

// 2. POST /api/bookings/clear-all
router.post('/clear-all', async (req, res) => {
  try {
    const result = await Booking.deleteMany({});
    return res.json({
      message: 'All bookings cleared successfully from MongoDB',
      deletedCount: result.deletedCount
    });
  } catch (err) {
    console.error('Clear All Bookings Error:', err);
    return res.status(500).json({ error: 'Database Error', message: err.message });
  }
});

// 2b. POST /api/bookings/reset
router.post('/reset', async (req, res) => {
  try {
    await Booking.deleteMany({});
    const bookings = await Booking.find({}).sort({ createdAt: -1 });
    return res.json({
      message: 'MongoDB database bookings cleared',
      count: bookings.length,
      bookings: bookings
    });
  } catch (err) {
    console.error('Reset Bookings Error:', err);
    return res.status(500).json({ error: 'Database Error', message: err.message });
  }
});

// 3. POST /api/bookings/import
router.post('/import', async (req, res) => {
  try {
    const { newBookings, replaceAll } = req.body;
    if (!Array.isArray(newBookings) || newBookings.length === 0) {
      return res.status(400).json({ error: 'Invalid Payload', message: 'newBookings array required' });
    }

    if (replaceAll) {
      await Booking.deleteMany({});
    }

    const docsToInsert = newBookings.map((b, idx) => ({
      id: b.id || `EX-${1001 + idx}`,
      aircraftReg: b.aircraftReg || 'VT-NEW',
      customer: b.customer || b.operator || '',
      operator: b.operator || b.customer || '',
      ac: b.ac || b.manufacturer || 'Airbus',
      manufacturer: b.manufacturer || b.ac || 'Airbus',
      acType: b.acType || b.aircraftType || 'A320 NEO',
      aircraftType: b.aircraftType || b.acType || 'A320 NEO',
      tat: b.tat !== undefined && b.tat !== null ? Number(b.tat) : (b.tatDays !== undefined && b.tatDays !== null ? Number(b.tatDays) : null),
      tatDays: b.tatDays !== undefined && b.tatDays !== null ? Number(b.tatDays) : (b.tat !== undefined && b.tat !== null ? Number(b.tat) : null),
      check: b.check || b.maintenanceType || 'C-CHECK',
      maintenanceType: b.maintenanceType || b.check || 'C-CHECK',
      startDate: (b.startDate || '2026-07-25T08:00').replace(' ', 'T'),
      endDate: (b.endDate || '2026-07-29T18:00').replace(' ', 'T'),
      month: b.month || b.monthPlanned || '',
      monthPlanned: b.monthPlanned || b.month || '',
      status: b.status || 'Reserved',
      hangarId: b.hangarId || 'Unassigned',
      flightNo: b.flightNo || '',
      route: b.route || '',
      remarks: b.remarks || '',
      engineerName: b.engineerName || 'Eng. Technical Lead',
      imageUrl: b.imageUrl || null,
      photoCredit: b.photoCredit || null,
      photoLink: b.photoLink || null
    }));

    for (const doc of docsToInsert) {
      await Booking.findOneAndUpdate(
        { id: doc.id },
        { $set: doc },
        { upsert: true, new: true }
      );
    }

    const bookings = await Booking.find({}).lean();

    return res.json({
      message: `Successfully saved ${newBookings.length} bookings into MongoDB`,
      count: bookings.length,
      bookings: bookings
    });
  } catch (err) {
    console.error('Import Bookings Error:', err);
    return res.status(500).json({ error: 'Database Error', message: err.message });
  }
});


// 4. POST /api/bookings (Create)
router.post('/', async (req, res) => {
  try {
    const b = req.body;
    const newId = b.id || `BK-${Math.floor(1000 + Math.random() * 9000)}`;

    const isPending = b.status === 'Pending Approval';
    const isCancelled = b.status === 'Cancelled';

    // Strict Capacity Validation: Max 6 Boeing & Max 6 Airbus
    if (!isPending && !isCancelled && b.startDate && b.endDate) {
      const capCheck = await checkSimultaneousCapacity(
        b.manufacturer || b.ac || 'Airbus',
        (b.startDate || '').replace(' ', 'T'),
        (b.endDate || '').replace(' ', 'T'),
        newId
      );
      if (!capCheck.allowed) {
        return res.status(400).json({ error: 'Capacity Exceeded', message: capCheck.message, reason: capCheck.reason });
      }
    }

    const newBookingData = {
      id: newId,
      aircraftReg: b.aircraftReg || 'VT-NEW',
      customer: b.customer || b.operator || '',
      operator: b.operator || b.customer || '',
      ac: b.ac || b.manufacturer || 'Airbus',
      manufacturer: b.manufacturer || b.ac || 'Airbus',
      acType: b.acType || b.aircraftType || 'A320 NEO',
      aircraftType: b.aircraftType || b.acType || 'A320 NEO',
      tat: b.tat !== undefined && b.tat !== null ? Number(b.tat) : (b.tatDays !== undefined && b.tatDays !== null ? Number(b.tatDays) : null),
      tatDays: b.tatDays !== undefined && b.tatDays !== null ? Number(b.tatDays) : (b.tat !== undefined && b.tat !== null ? Number(b.tat) : null),
      check: b.check || b.maintenanceType || 'C-CHECK',
      maintenanceType: b.maintenanceType || b.check || 'C-CHECK',
      startDate: (b.startDate || '').replace(' ', 'T'),
      endDate: (b.endDate || '').replace(' ', 'T'),
      month: b.month || b.monthPlanned || '',
      monthPlanned: b.monthPlanned || b.month || '',
      status: b.status || 'Reserved',
      hangarId: b.hangarId || 'Unassigned',
      flightNo: b.flightNo || '',
      route: b.route || '',
      remarks: b.remarks || '',
      engineerName: b.engineerName || 'Eng. Technical Lead',
      imageUrl: b.imageUrl || null,
      photoCredit: b.photoCredit || null,
      photoLink: b.photoLink || null,
      segments: Array.isArray(b.segments) ? b.segments : [],
      parentBookingId: b.parentBookingId || null,
      allocationOptionId: b.allocationOptionId || null
    };

    const newBooking = await Booking.findOneAndUpdate(
      { id: newId },
      { $set: newBookingData },
      { upsert: true, new: true }
    );

    return res.status(201).json(newBooking);
  } catch (err) {
    console.error('Create Booking Error:', err);
    return res.status(500).json({ error: 'Database Error', message: err.message });
  }
});

// 5. PUT /api/bookings/:id (Update)
router.put('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const updateData = req.body;

    const isPending = updateData.status === 'Pending Approval';
    const isCancelled = updateData.status === 'Cancelled';

    if (updateData.startDate) {
      updateData.startDate = updateData.startDate.replace(' ', 'T');
    }
    if (updateData.endDate) {
      updateData.endDate = updateData.endDate.replace(' ', 'T');
    }

    if (updateData.tat !== undefined && updateData.tat !== null) {
      updateData.tat = Number(updateData.tat);
      if (updateData.tatDays === undefined || updateData.tatDays === null) {
        updateData.tatDays = updateData.tat;
      }
    } else if (updateData.tatDays !== undefined && updateData.tatDays !== null) {
      updateData.tatDays = Number(updateData.tatDays);
      updateData.tat = updateData.tatDays;
    }

    if (!isPending && !isCancelled && updateData.startDate && updateData.endDate) {
      const capCheck = await checkSimultaneousCapacity(
        updateData.manufacturer || updateData.ac || 'Airbus',
        updateData.startDate,
        updateData.endDate,
        id
      );
      if (!capCheck.allowed) {
        return res.status(400).json({ error: 'Capacity Exceeded', message: capCheck.message, reason: capCheck.reason });
      }
    }

    const updatedBooking = await Booking.findOneAndUpdate(
      { id: id },
      { $set: updateData },
      { new: true, upsert: true }
    );

    return res.json(updatedBooking);
  } catch (err) {
    console.error('Update Booking Error:', err);
    return res.status(500).json({ error: 'Database Error', message: err.message });
  }
});


// 6. DELETE /api/bookings/:id (Delete)
router.delete('/:id', async (req, res) => {
  try {
    const { id } = req.params;
    const deleted = await Booking.findOneAndDelete({ id: id });

    if (!deleted) {
      return res.status(404).json({ error: 'Not Found', message: 'Booking not found' });
    }

    return res.json({ message: 'Booking deleted successfully from MongoDB', id });
  } catch (err) {
    console.error('Delete Booking Error:', err);
    return res.status(500).json({ error: 'Database Error', message: err.message });
  }
});

export default router;

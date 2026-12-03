import express from 'express';
import mongoose from 'mongoose';
import Booking from '../models/Booking.js';

const router = express.Router();

router.get('/', async (req, res) => {
  try {
    const isMongoConnected = mongoose.connection.readyState === 1;
    let totalBookings = 0;

    if (isMongoConnected) {
      totalBookings = await Booking.countDocuments();
    }

    return res.json({
      status: 'ok',
      database: isMongoConnected ? 'MongoDB Atlas (gmr_hangar_db)' : 'Offline',
      isMongoConnected: isMongoConnected,
      isDbConnected: isMongoConnected,
      totalBookings: totalBookings,
      timestamp: new Date().toISOString()
    });
  } catch (err) {
    return res.json({
      status: 'ok',
      database: 'Offline',
      isMongoConnected: false,
      isDbConnected: false,
      totalBookings: 0,
      timestamp: new Date().toISOString(),
      error: err.message
    });
  }
});

export default router;

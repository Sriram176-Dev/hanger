import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import connectDB from '../config/db.js';
import User from '../models/User.js';
import Booking from '../models/Booking.js';
import authRoutes from '../routes/authRoutes.js';
import bookingRoutes from '../routes/bookingRoutes.js';
import statusRoutes from '../routes/statusRoutes.js';
import planespottersRoutes from '../routes/planespottersRoutes.js';

dotenv.config();

const app = express();

app.use(cors());
app.use(express.json());

// Ensure MongoDB is connected before handling serverless requests
app.use(async (req, res, next) => {
  await connectDB(User, Booking);
  next();
});

app.use('/api/status', statusRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/planespotters', planespottersRoutes);

app.get('/api', (req, res) => {
  res.json({
    name: 'GMR Aero Technic Node.js Express API (Vercel Serverless)',
    status: 'online',
    version: '1.0.0'
  });
});

export default app;

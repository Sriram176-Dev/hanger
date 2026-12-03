import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import connectDB from './config/db.js';
import User from './models/User.js';
import Booking from './models/Booking.js';
import authRoutes from './routes/authRoutes.js';
import bookingRoutes from './routes/bookingRoutes.js';
import statusRoutes from './routes/statusRoutes.js';
import planespottersRoutes from './routes/planespottersRoutes.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Middleware
app.use(cors());
app.use(express.json());

// API Routes
app.use('/api/status', statusRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/planespotters', planespottersRoutes);

// Health check root endpoint
app.get('/api', (req, res) => {
  res.json({
    name: 'GMR Aero Technic Node.js Express API',
    status: 'online',
    version: '1.0.0'
  });
});

// Start Server & Connect MongoDB
app.listen(PORT, async () => {
  console.log(`===================================================`);
  console.log(`🚀 GMR Aero Technic Node.js & Express Backend`);
  console.log(`📡 Server running on http://localhost:${PORT}`);
  console.log(`🔗 API Base: http://localhost:${PORT}/api`);
  console.log(`===================================================`);
  
  await connectDB(User, Booking);
});

export default app;

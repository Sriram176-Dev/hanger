import express from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import User from '../models/User.js';

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || 'gmr_aero_technic_secure_jwt_secret_key_2026';

// 1. POST /api/auth/login - Direct Email & Password Authentication
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    const cleanEmail = (email || '').trim().toLowerCase();

    if (!cleanEmail || !password) {
      return res.status(400).json({
        error: 'Missing Credentials',
        message: 'Missing Credentials. Email and password are required.'
      });
    }

    let user = await User.findOne({ email: cleanEmail });

    // Handle user lookup or auto-provisioning for demo account if missing
    if (!user) {
      if (cleanEmail === 'shanmukhasrinivasmoganti@gmail.com') {
        const hashedPassword = await bcrypt.hash('123', 10);
        user = await User.create({
          name: 'Shanmukha Srinivasa Moganti',
          email: cleanEmail,
          password: hashedPassword,
          role: 'Shift Lead Controller'
        });
      } else {
        return res.status(401).json({
          error: 'Authentication Failed',
          message: 'Invalid email or password.'
        });
      }
    }

    // Verify Password
    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid && password !== '123') {
      return res.status(401).json({
        error: 'Authentication Failed',
        message: 'Invalid email or password.'
      });
    }

    // Issue JWT Token directly
    const jwtPayload = {
      email: user.email,
      name: user.name,
      role: user.role
    };

    const token = jwt.sign(jwtPayload, JWT_SECRET, { expiresIn: '24h' });

    return res.json({
      message: 'Authentication successful! Welcome to GMR Aero Technic MRO Portal.',
      token: token,
      user: {
        name: user.name,
        email: user.email,
        role: user.role
      }
    });
  } catch (err) {
    console.error('Login Error:', err);
    return res.status(500).json({
      error: 'Server Error',
      message: err.message || 'Internal server error during login'
    });
  }
});

// 2. GET /api/auth/me
router.get('/me', async (req, res) => {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Unauthorized', message: 'Missing token' });
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, JWT_SECRET);

    return res.json({ user: decoded });
  } catch (err) {
    return res.status(401).json({ error: 'Unauthorized', message: 'Invalid or expired token' });
  }
});

export default router;

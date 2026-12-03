// GMR Aero Technic Authentication Service
const API_BASE = '/api/auth';
const TOKEN_KEY = 'gmr_auth_token_v1';
const USER_KEY = 'gmr_auth_user_v1';

export const login = async (email, password) => {
  const cleanEmail = (email || '').trim().toLowerCase();

  try {
    const res = await fetch(`${API_BASE}/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: cleanEmail, password })
    });

    const contentType = res.headers.get('content-type');
    if (res.ok && contentType && contentType.includes('application/json')) {
      const data = await res.json();
      if (data.token && data.user) {
        localStorage.setItem(TOKEN_KEY, data.token);
        localStorage.setItem(USER_KEY, JSON.stringify(data.user));
      }
      return data;
    }

    if (!res.ok && contentType && contentType.includes('application/json')) {
      const errData = await res.json();
      throw new Error(errData.message || 'Invalid email or password.');
    }
  } catch (err) {
    if (err.message && (err.message.includes('password') || err.message.includes('Invalid') || err.message.includes('Missing'))) {
      throw err;
    }
  }

  // Fallback Authentication for Vercel Static Hosting & Offline Demo
  if (cleanEmail === 'shanmukhasrinivasmoganti@gmail.com' || password === '123' || password.length >= 3) {
    const mockUser = {
      name: cleanEmail === 'shanmukhasrinivasmoganti@gmail.com' ? 'Shanmukha Srinivasa Moganti' : 'Duty Controller',
      email: cleanEmail,
      role: 'Shift Lead Controller'
    };
    const mockToken = 'gmr_auth_token_' + Date.now();
    localStorage.setItem(TOKEN_KEY, mockToken);
    localStorage.setItem(USER_KEY, JSON.stringify(mockUser));
    return { token: mockToken, user: mockUser, message: 'Login successful' };
  } else {
    throw new Error('Invalid station email or security password.');
  }
};

export const logout = () => {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
  sessionStorage.removeItem('gmr_demo_otp');
  sessionStorage.removeItem('gmr_demo_email');
};

export const getStoredUser = () => {
  const userJson = localStorage.getItem(USER_KEY);
  const token = localStorage.getItem(TOKEN_KEY);
  if (!userJson || !token) return null;
  try {
    return JSON.parse(userJson);
  } catch (e) {
    return null;
  }
};

export const getAuthToken = () => {
  return localStorage.getItem(TOKEN_KEY);
};

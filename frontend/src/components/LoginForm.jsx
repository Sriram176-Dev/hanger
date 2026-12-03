import React, { useState } from 'react';
import { Lock, Mail, ArrowRight, Eye, EyeOff, RefreshCw, AlertCircle, ShieldCheck } from 'lucide-react';
import { login } from '../services/authService';

const LoginForm = ({ onLoginSuccess, showToast }) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Handle Direct Login Submit
  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    if (!email || !password) {
      setErrorMsg('Please enter both Email and Password.');
      return;
    }

    setErrorMsg('');
    setLoading(true);

    try {
      const res = await login(email, password);
      setLoading(false);
      if (showToast) showToast('Access Granted! Welcome to GMR Aero Technic.', 'success');
      if (onLoginSuccess) onLoginSuccess(res.user);
    } catch (err) {
      setLoading(false);
      setErrorMsg(err.message || 'Invalid email or password.');
    }
  };

  return (
    <div 
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        backgroundImage: "url('/gmr_hangar_bg.png'), url('/gmr_rgia_mro_bg.png')",
        backgroundRepeat: 'no-repeat',
        backgroundPosition: 'center center',
        backgroundSize: 'cover',
        padding: '1.5rem',
        position: 'relative',
        overflow: 'hidden'
      }}
    >
      {/* Soft Backdrop Overlay */}
      <div 
        style={{
          position: 'absolute',
          top: 0,
          left: 0,
          right: 0,
          bottom: 0,
          backgroundColor: 'rgba(8, 27, 51, 0.45)',
          backdropFilter: 'blur(4px)',
          WebkitBackdropFilter: 'blur(4px)',
          zIndex: 1
        }}
      />

      {/* Main Authentication Block */}
      <div 
        style={{
          width: '100%',
          maxWidth: '460px',
          backgroundColor: '#ffffff',
          border: '2.5px solid #0284c7',
          borderRadius: '14px',
          padding: '2.75rem 2.25rem',
          boxShadow: '0 25px 60px rgba(0, 32, 74, 0.45), 0 0 35px rgba(2, 132, 199, 0.3)',
          color: '#0f172a',
          zIndex: 10,
          position: 'relative'
        }}
      >
        {/* Generated GMR Corporate Logo Header */}
        <div style={{ textAlign: 'center', marginBottom: '1.75rem', display: 'flex', justifyContent: 'center' }}>
          <img 
            src="/gmr_generated_logo.png" 
            alt="GMR Logo" 
            style={{ height: '75px', width: 'auto', maxWidth: '100%', objectFit: 'contain' }}
          />
        </div>

        <div style={{ textAlign: 'center', marginBottom: '1.75rem' }}>
          <h2 style={{ fontFamily: 'var(--font-display)', fontSize: '1.45rem', fontWeight: 900, color: '#0f172a', margin: '0 0 0.4rem 0' }}>
            Operations & Hangar Portal
          </h2>
          <p style={{ margin: 0, fontSize: '0.875rem', color: '#64748b', fontWeight: 500 }}>
            Sign in with your station email and password
          </p>
        </div>

        {/* Error Alert Banner */}
        {errorMsg && (
          <div 
            style={{
              padding: '0.75rem 1rem',
              backgroundColor: '#fef2f2',
              border: '1.5px solid #ef4444',
              borderRadius: '8px',
              color: '#dc2626',
              fontSize: '0.85rem',
              fontWeight: 600,
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              marginBottom: '1.5rem'
            }}
          >
            <AlertCircle size={18} style={{ flexShrink: 0 }} />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* EMAIL & PASSWORD LOGIN FORM */}
        <form onSubmit={handleLoginSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
          {/* Email Input */}
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" style={{ color: '#1e293b', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.4rem', fontSize: '0.875rem' }}>
              <Mail size={16} style={{ color: '#0284c7' }} />
              <span>Station Email Address</span>
            </label>
            <input
              type="email"
              placeholder="e.g. shanmukhasrinivasmoganti@gmail.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              style={{
                width: '100%',
                backgroundColor: '#f8fafc',
                border: '1.5px solid #cbd5e1',
                borderRadius: '8px',
                color: '#0f172a',
                padding: '0.8rem 1rem',
                fontSize: '0.95rem',
                fontWeight: 600,
                outline: 'none',
                transition: 'all 0.2s ease',
                boxSizing: 'border-box'
              }}
              onFocus={(e) => {
                e.target.style.borderColor = '#0284c7';
                e.target.style.backgroundColor = '#ffffff';
                e.target.style.boxShadow = '0 0 0 3px rgba(2, 132, 199, 0.15)';
              }}
              onBlur={(e) => {
                e.target.style.borderColor = '#cbd5e1';
                e.target.style.backgroundColor = '#f8fafc';
                e.target.style.boxShadow = 'none';
              }}
              required
            />
          </div>

          {/* Password Input with Show/Hide Toggle */}
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label className="form-label" style={{ color: '#1e293b', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.4rem', marginBottom: '0.4rem', fontSize: '0.875rem' }}>
              <Lock size={16} style={{ color: '#0284c7' }} />
              <span>Security Password</span>
            </label>
            <div style={{ position: 'relative' }}>
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="Enter password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                style={{
                  width: '100%',
                  backgroundColor: '#f8fafc',
                  border: '1.5px solid #cbd5e1',
                  borderRadius: '8px',
                  color: '#0f172a',
                  padding: '0.8rem 2.75rem 0.8rem 1rem',
                  fontSize: '0.95rem',
                  fontWeight: 600,
                  outline: 'none',
                  transition: 'all 0.2s ease',
                  boxSizing: 'border-box'
                }}
                onFocus={(e) => {
                  e.target.style.borderColor = '#0284c7';
                  e.target.style.backgroundColor = '#ffffff';
                  e.target.style.boxShadow = '0 0 0 3px rgba(2, 132, 199, 0.15)';
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = '#cbd5e1';
                  e.target.style.backgroundColor = '#f8fafc';
                  e.target.style.boxShadow = 'none';
                }}
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                style={{
                  position: 'absolute',
                  right: '12px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  color: '#64748b',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center'
                }}
              >
                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
              </button>
            </div>
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            style={{
              width: '100%',
              padding: '0.9rem',
              fontSize: '1.05rem',
              fontWeight: 800,
              color: '#ffffff',
              background: 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)',
              border: 'none',
              borderRadius: '8px',
              marginTop: '0.5rem',
              boxShadow: '0 6px 18px rgba(2, 132, 199, 0.35)',
              cursor: loading ? 'not-allowed' : 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '0.6rem',
              transition: 'all 0.2s ease'
            }}
            onMouseEnter={(e) => {
              if (!loading) {
                e.target.style.background = 'linear-gradient(135deg, #0369a1 0%, #075985 100%)';
                e.target.style.transform = 'translateY(-1px)';
              }
            }}
            onMouseLeave={(e) => {
              if (!loading) {
                e.target.style.background = 'linear-gradient(135deg, #0284c7 0%, #0369a1 100%)';
                e.target.style.transform = 'none';
              }
            }}
          >
            {loading ? (
              <>
                <RefreshCw size={18} className="spin" />
                <span>Authenticating...</span>
              </>
            ) : (
              <>
                <ShieldCheck size={18} />
                <span>Sign In to Portal</span>
                <ArrowRight size={18} />
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};

export default LoginForm;

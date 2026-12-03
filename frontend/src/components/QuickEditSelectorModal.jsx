import React, { useState } from 'react';
import { Search, X, Edit3, Plane, Building2, Calendar, Clock, Wrench } from 'lucide-react';
import { formatHangarId } from '../services/bookingService';

const QuickEditSelectorModal = ({ isOpen, onClose, onSelectBooking, bookings = [] }) => {
  if (!isOpen) return null;

  const [searchTerm, setSearchTerm] = useState('');

  const filtered = bookings.filter(b => {
    if (!searchTerm.trim()) return true;
    const q = searchTerm.toLowerCase();
    const reg = (b.aircraftReg || '').toLowerCase();
    const op = (b.operator || b.customer || '').toLowerCase();
    const hangar = formatHangarId(b.hangarId).toLowerCase();
    const flight = (b.flightNo || '').toLowerCase();
    const check = (b.maintenanceType || b.check || '').toLowerCase();
    return reg.includes(q) || op.includes(q) || hangar.includes(q) || flight.includes(q) || check.includes(q);
  });

  return (
    <div className="modal-overlay" onClick={onClose} style={{ zIndex: 1100 }}>
      <div
        className="modal-content"
        style={{ maxWidth: '680px', maxHeight: '85vh', display: 'flex', flexDirection: 'column' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-header" style={{ backgroundColor: '#081b33', color: '#ffffff' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            <div style={{ backgroundColor: '#0284c7', padding: '0.4rem', borderRadius: '8px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Edit3 size={18} style={{ color: '#ffffff' }} />
            </div>
            <div>
              <h3 className="modal-title" style={{ color: '#ffffff', fontSize: '1.15rem', fontWeight: 800 }}>
                Select Aircraft Booking to Edit TAT
              </h3>
              <div style={{ fontSize: '0.75rem', color: '#93c5fd' }}>
                Modify Turnaround Time (e.g. 20 Days C-Check) & Test Bay Schedule Collisions
              </div>
            </div>
          </div>
          <button className="close-btn" onClick={onClose} style={{ color: '#ffffff' }}>
            <X size={18} />
          </button>
        </div>

        {/* Search Input Box */}
        <div style={{ padding: '1rem 1.25rem', borderBottom: '1px solid var(--color-slate-200)', backgroundColor: '#f8fafc' }}>
          <div style={{ position: 'relative' }}>
            <Search size={16} style={{ position: 'absolute', left: '0.85rem', top: '50%', transform: 'translateY(-50%)', color: '#64748b' }} />
            <input
              type="text"
              autoFocus
              placeholder="Search by Aircraft Reg (VT-ISB), Operator (IndiGo), Hangar (1A), Scope..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="form-input"
              style={{ paddingLeft: '2.4rem', fontSize: '0.9rem', fontWeight: 600 }}
            />
            {searchTerm && (
              <button
                onClick={() => setSearchTerm('')}
                style={{ position: 'absolute', right: '0.75rem', top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8' }}
              >
                <X size={14} />
              </button>
            )}
          </div>
        </div>

        {/* Bookings List */}
        <div style={{ flex: 1, overflowY: 'auto', padding: '1rem 1.25rem', display: 'flex', flexDirection: 'column', gap: '0.65rem' }}>
          {filtered.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '2.5rem 1rem', color: '#64748b' }}>
              <Plane size={36} style={{ opacity: 0.3, marginBottom: '0.5rem' }} />
              <div style={{ fontWeight: 700, fontSize: '0.95rem' }}>No aircraft bookings found matching "{searchTerm}"</div>
              <div style={{ fontSize: '0.8rem', marginTop: '0.25rem' }}>Try clearing the search or adding a new booking.</div>
            </div>
          ) : (
            filtered.map((b) => {
              const hTag = formatHangarId(b.hangarId);
              const tatDisplay = b.tatDays || b.tat || 6;
              const isBoeing = (b.manufacturer || b.ac || '').toLowerCase().includes('boeing');

              return (
                <div
                  key={b.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '0.85rem 1rem',
                    borderRadius: 'var(--radius-md)',
                    border: '1.5px solid var(--color-slate-200)',
                    backgroundColor: '#ffffff',
                    boxShadow: '0 1px 3px rgba(0,0,0,0.04)',
                    transition: 'all 0.15s ease',
                    gap: '1rem',
                    flexWrap: 'wrap'
                  }}
                  onMouseEnter={(e) => e.currentTarget.style.borderColor = '#0284c7'}
                  onMouseLeave={(e) => e.currentTarget.style.borderColor = 'var(--color-slate-200)'}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.85rem' }}>
                    <div
                      style={{
                        padding: '0.35rem 0.65rem',
                        borderRadius: 'var(--radius-sm)',
                        backgroundColor: '#081b33',
                        color: '#38bdf8',
                        fontFamily: 'var(--font-mono)',
                        fontWeight: 900,
                        fontSize: '0.9rem'
                      }}
                    >
                      {b.aircraftReg}
                    </div>

                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <span style={{ fontWeight: 800, color: 'var(--color-navy)', fontSize: '0.925rem' }}>
                          {b.operator || b.customer}
                        </span>
                        <span className={`type-chip ${isBoeing ? 'boeing' : 'airbus'}`} style={{ fontSize: '0.65rem', padding: '0.05rem 0.35rem' }}>
                          {b.manufacturer || b.ac} {b.aircraftType || b.acType}
                        </span>
                        <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#0369a1', backgroundColor: '#e0f2fe', padding: '0.1rem 0.4rem', borderRadius: '4px' }}>
                          Bay {hTag}
                        </span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', fontSize: '0.75rem', color: '#64748b', marginTop: '0.2rem' }}>
                        <span style={{ fontWeight: 700, color: '#059669' }}>
                          Scope: {b.maintenanceType || b.check}
                        </span>
                        <span>•</span>
                        <span className="font-mono">
                          {b.startDate ? b.startDate.split('T')[0] : ''} ➔ {b.endDate ? b.endDate.split('T')[0] : ''}
                        </span>
                        <span>•</span>
                        <span style={{ fontWeight: 800, color: '#d97706' }}>
                          TAT: {tatDisplay} Days
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    className="btn btn-primary btn-sm"
                    onClick={() => {
                      onSelectBooking(b);
                      onClose();
                    }}
                    style={{
                      fontWeight: 800,
                      backgroundColor: '#0284c7',
                      color: '#ffffff',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '0.35rem',
                      padding: '0.45rem 0.9rem',
                      boxShadow: '0 2px 6px rgba(2, 132, 199, 0.25)',
                      cursor: 'pointer'
                    }}
                  >
                    <Edit3 size={14} />
                    <span>Edit TAT</span>
                  </button>
                </div>
              );
            })
          )}
        </div>

        <div className="modal-footer" style={{ backgroundColor: '#f8fafc', borderTop: '1px solid var(--color-slate-200)', justifyContent: 'space-between' }}>
          <div style={{ fontSize: '0.775rem', color: '#64748b' }}>
            Showing <strong>{filtered.length}</strong> flight booking records
          </div>
          <button className="btn btn-secondary btn-sm" onClick={onClose}>
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
};

export default QuickEditSelectorModal;

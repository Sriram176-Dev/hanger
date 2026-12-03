import React, { useState } from 'react';
import {
  Search,
  Download,
  Edit3,
  Trash2,
  Eye,
  ArrowUpDown,
  Plane,
  Check,
  X
} from 'lucide-react';
import {
  getBookings,
  deleteBooking,
  updateBooking,
  approvePendingBooking,
  HANGAR_LIST,
  MAINTENANCE_TYPES,
  formatHangarId
} from '../services/bookingService';
import { exportBookingsToExcel } from '../services/excelService';
import EditBookingModal from './EditBookingModal';

const BookingHistory = ({ onViewDetail, onEditBooking, showToast, refreshTrigger }) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [hangarFilter, setHangarFilter] = useState('ALL');
  const [mfrFilter, setMfrFilter] = useState('ALL');
  const [sortField, setSortField] = useState('startDate');
  const [sortDirection, setSortDirection] = useState('desc');

  const [editingBooking, setEditingBooking] = useState(null);
  const [deletingBookingId, setDeletingBookingId] = useState(null);

  const bookings = getBookings();

  // Filter & Search Logic
  const filteredBookings = bookings.filter(b => {
    const searchLower = searchTerm.toLowerCase();
    const hFormatted = formatHangarId(b.hangarId).toLowerCase();
    const matchesSearch = (
      b.aircraftReg.toLowerCase().includes(searchLower) ||
      b.operator.toLowerCase().includes(searchLower) ||
      b.manufacturer.toLowerCase().includes(searchLower) ||
      b.aircraftType.toLowerCase().includes(searchLower) ||
      hFormatted.includes(searchLower) ||
      b.maintenanceType.toLowerCase().includes(searchLower) ||
      b.engineerName.toLowerCase().includes(searchLower) ||
      (b.status || '').toLowerCase().includes(searchLower) ||
      b.startDate.includes(searchTerm) ||
      b.endDate.includes(searchTerm)
    );

    const matchesHangar = hangarFilter === 'ALL' || formatHangarId(b.hangarId) === hangarFilter;
    const matchesMfr = mfrFilter === 'ALL' || b.manufacturer === mfrFilter;

    return matchesSearch && matchesHangar && matchesMfr;
  });

  // Sorting Logic
  const sortedBookings = [...filteredBookings].sort((a, b) => {
    let valA = a[sortField] || '';
    let valB = b[sortField] || '';

    if (sortField === 'startDate' || sortField === 'endDate') {
      valA = new Date(valA).getTime();
      valB = new Date(valB).getTime();
    }

    if (valA < valB) return sortDirection === 'asc' ? -1 : 1;
    if (valA > valB) return sortDirection === 'asc' ? 1 : -1;
    return 0;
  });

  const handleSort = (field) => {
    if (sortField === field) {
      setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('asc');
    }
  };

  const confirmDelete = async () => {
    if (!deletingBookingId) return;
    try {
      await deleteBooking(deletingBookingId);
      showToast('Booking deleted successfully.', 'success');
      setDeletingBookingId(null);
    } catch (e) {
      showToast('Failed to delete booking.', 'error');
    }
  };

  const handleApprove = async (id) => {
    try {
      const approved = await approvePendingBooking(id);
      showToast(`Booking approved! Assigned Hangar ${formatHangarId(approved.hangarId)}.`, 'success');
    } catch (err) {
      showToast(err.message || 'Failed to approve booking.', 'error');
    }
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    try {
      await updateBooking(editingBooking.id, editingBooking);
      showToast('Booking updated successfully.', 'success');
      setEditingBooking(null);
    } catch (err) {
      showToast(err.message || 'Failed to update booking.', 'error');
    }
  };

  const exportExcel = () => {
    try {
      if (sortedBookings.length === 0) {
        showToast('No booking logs found to export.', 'warning');
        return;
      }
      const filename = exportBookingsToExcel(sortedBookings);
      showToast(`Exported ${sortedBookings.length} bookings to ${filename}`, 'success');
    } catch (err) {
      showToast(err.message || 'Failed to export Excel file.', 'error');
    }
  };

  const exportCSV = () => {
    const headers = ['Booking ID', 'Aircraft Reg', 'Operator', 'Manufacturer', 'Type', 'Assigned Hangar', 'Maintenance Scope', 'Engineer', 'Start Date', 'End Date', 'Status', 'Remarks'];
    const rows = sortedBookings.map(b => [
      b.id,
      b.aircraftReg,
      b.operator,
      b.manufacturer,
      b.aircraftType,
      formatHangarId(b.hangarId),
      b.maintenanceType,
      b.engineerName,
      b.startDate,
      b.endDate,
      b.status || 'Reserved',
      `"${(b.remarks || '').replace(/"/g, '""')}"`
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `GMR_Hangar_Bookings_${new Date().toISOString().slice(0, 10)}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showToast('Exported booking logs to CSV.', 'success');
  };

  const formatDate = (isoStr) => {
    if (!isoStr) return 'N/A';
    const date = new Date(isoStr);
    return date.toLocaleDateString('en-GB', {
      day: '2-digit',
      month: 'short',
      year: 'numeric'
    }) + ' ' + date.toLocaleTimeString('en-GB', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  // Requirement 15: Color Coding Helper
  const getStatusBadgeStyle = (status) => {
    switch (status) {
      case 'Available':
        return { backgroundColor: '#ecfdf5', color: '#059669', borderColor: '#a7f3d0' }; // Green
      case 'Pending Approval':
        return { backgroundColor: '#fffbeb', color: '#d97706', borderColor: '#fde68a' }; // Orange
      case 'Capacity Exceeded':
        return { backgroundColor: '#fef2f2', color: '#dc2626', borderColor: '#fecaca' }; // Red
      case 'Maintenance':
      case 'Maintenance In Progress':
        return { backgroundColor: '#f1f5f9', color: '#475569', borderColor: '#cbd5e1' }; // Gray
      case 'Reserved':
      case 'Docked in Hangar':
      default:
        return { backgroundColor: '#e0f2fe', color: '#0284c7', borderColor: '#bae6fd' }; // Blue
    }
  };

  return (
    <div className="history-container">
      <div className="table-container">
        {/* Toolbar */}
        <div className="table-toolbar">
          <div className="search-box">
            <Search size={16} className="text-muted" />
            <input
              type="text"
              placeholder="Search reg, operator, hangar H01-H12, status..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
            {searchTerm && (
              <button className="close-btn" onClick={() => setSearchTerm('')}>
                <X size={14} />
              </button>
            )}
          </div>

          <div className="filters-group">
            <select
              value={hangarFilter}
              onChange={(e) => setHangarFilter(e.target.value)}
              className="form-select"
              style={{ width: '150px' }}
            >
              <option value="ALL">All Hangars</option>
              {HANGAR_LIST.map(h => (
                <option key={h} value={h}>Hangar {h}</option>
              ))}
            </select>

            <select
              value={mfrFilter}
              onChange={(e) => setMfrFilter(e.target.value)}
              className="form-select"
              style={{ width: '140px' }}
            >
              <option value="ALL">All Mfrs</option>
              <option value="Airbus">Airbus</option>
              <option value="Boeing">Boeing</option>
            </select>

            <button className="btn btn-primary btn-sm" onClick={exportExcel} style={{ display: 'flex', alignItems: 'center', gap: '0.35rem', fontWeight: 700 }}>
              <Download size={15} />
              <span>Export Excel</span>
            </button>

            <button className="btn btn-secondary btn-sm" onClick={exportCSV} style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
              <Download size={15} />
              <span>CSV</span>
            </button>
          </div>
        </div>

        {/* Fleet Count Summary Bar */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '0.5rem',
          padding: '0.65rem 1rem',
          backgroundColor: 'var(--bg-card)',
          borderBottom: '1px solid var(--color-slate-100)',
          flexWrap: 'wrap'
        }}>
          <Plane size={15} style={{ color: '#64748b' }} />
          <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase' }}>Fleet Summary:</span>

          <button
            className={`view-tab ${mfrFilter === 'ALL' ? 'active' : ''}`}
            onClick={() => setMfrFilter('ALL')}
            style={{ padding: '0.2rem 0.6rem', fontSize: '0.75rem', borderRadius: '12px' }}
          >
            All Aircraft ({bookings.length})
          </button>

          <button
            className={`view-tab ${mfrFilter === 'Airbus' ? 'active' : ''}`}
            onClick={() => setMfrFilter('Airbus')}
            style={{ padding: '0.2rem 0.6rem', fontSize: '0.75rem', borderRadius: '12px' }}
          >
            Airbus ({bookings.filter(b => b.manufacturer === 'Airbus').length})
          </button>

          <button
            className={`view-tab ${mfrFilter === 'Boeing' ? 'active' : ''}`}
            onClick={() => setMfrFilter('Boeing')}
            style={{ padding: '0.2rem 0.6rem', fontSize: '0.75rem', borderRadius: '12px' }}
          >
            Boeing ({bookings.filter(b => b.manufacturer === 'Boeing').length})
          </button>

          <span style={{ marginLeft: 'auto', fontSize: '0.775rem', fontWeight: 600, color: '#475569' }}>
            Showing {sortedBookings.length} of {bookings.length} record{bookings.length !== 1 ? 's' : ''}
          </span>
        </div>

        {/* Table */}
        <table className="data-table">
          <thead>
            <tr>
              <th onClick={() => handleSort('aircraftReg')} style={{ cursor: 'pointer' }}>
                Aircraft Reg <ArrowUpDown size={12} />
              </th>
              <th onClick={() => handleSort('operator')} style={{ cursor: 'pointer' }}>
                Operator / Airline <ArrowUpDown size={12} />
              </th>
              <th onClick={() => handleSort('manufacturer')} style={{ cursor: 'pointer' }}>
                Model <ArrowUpDown size={12} />
              </th>
              <th onClick={() => handleSort('hangarId')} style={{ cursor: 'pointer' }}>
                Assigned Hangar <ArrowUpDown size={12} />
              </th>
              <th onClick={() => handleSort('status')} style={{ cursor: 'pointer' }}>
                Status <ArrowUpDown size={12} />
              </th>
              <th onClick={() => handleSort('startDate')} style={{ cursor: 'pointer' }}>
                Schedule Window <ArrowUpDown size={12} />
              </th>
              <th>Engineer</th>
              <th style={{ textAlign: 'right' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {sortedBookings.length === 0 ? (
              <tr>
                <td colSpan={8} style={{ textAlign: 'center', padding: '2rem', color: 'var(--color-slate-500)' }}>
                  No booking records match your filter criteria.
                </td>
              </tr>
            ) : (
              sortedBookings.map((b) => {
                const badgeStyle = getStatusBadgeStyle(b.status);
                const hCode = formatHangarId(b.hangarId);

                return (
                  <tr key={b.id}>
                    <td>
                      <span className="reg-tag">{b.aircraftReg}</span>
                    </td>
                    <td style={{ fontWeight: 600, color: 'var(--color-navy)' }}>
                      {b.operator}
                    </td>
                    <td>
                      <span className={`type-chip ${b.manufacturer.toLowerCase()}`}>
                        {b.manufacturer} {b.aircraftType}
                      </span>
                    </td>
                    <td>
                      <span style={{ fontWeight: 800, color: hCode === 'Unassigned' ? '#d97706' : '#0369a1' }}>
                        {hCode === 'Unassigned' ? 'Unassigned' : `Hangar ${hCode}`}
                      </span>
                    </td>
                    <td>
                      <span className="status-badge" style={{ ...badgeStyle, fontWeight: 700, padding: '0.2rem 0.6rem' }}>
                        {b.status || 'Reserved'}
                      </span>
                    </td>
                    <td className="font-mono text-sm">
                      {formatDate(b.startDate)} → <br />
                      {formatDate(b.endDate)}
                    </td>
                    <td>{b.engineerName}</td>
                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'flex', gap: '0.35rem', justifyContent: 'flex-end' }}>
                        {b.status === 'Pending Approval' && (
                          <button
                            className="btn btn-sm"
                            style={{ backgroundColor: '#059669', color: '#ffffff', padding: '0.3rem 0.5rem' }}
                            onClick={() => handleApprove(b.id)}
                            title="Approve Booking & Allocate Hangar"
                          >
                            <Check size={14} />
                          </button>
                        )}
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => onViewDetail(b)}
                          title="View Details"
                        >
                          <Eye size={14} />
                        </button>
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => (onEditBooking ? onEditBooking(b) : setEditingBooking(b))}
                          title="Edit Booking"
                        >
                          <Edit3 size={14} />
                        </button>
                        <button
                          className="btn btn-secondary btn-sm"
                          style={{ color: 'var(--color-danger)' }}
                          onClick={() => setDeletingBookingId(b.id)}
                          title="Delete Booking"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Edit Booking Modal */}
      {editingBooking && (
        <EditBookingModal
          booking={editingBooking}
          onClose={() => setEditingBooking(null)}
          onSaveSuccess={() => {
            setEditingBooking(null);
            if (refreshTrigger) refreshTrigger();
          }}
          showToast={showToast}
        />
      )}

      {/* Delete Confirmation Modal */}
      {deletingBookingId && (
        <div className="modal-overlay">
          <div className="modal-content" style={{ maxWidth: '450px' }}>
            <div className="modal-header">
              <h3 className="modal-title" style={{ color: 'var(--color-danger)' }}>Confirm Deletion</h3>
              <button className="close-btn" onClick={() => setDeletingBookingId(null)}>✕</button>
            </div>
            <div className="modal-body">
              <p style={{ color: 'var(--color-slate-700)', fontSize: '0.95rem' }}>
                Are you sure you want to delete booking <strong>{deletingBookingId}</strong>?
              </p>
            </div>
            <div className="modal-footer">
              <button className="btn btn-secondary" onClick={() => setDeletingBookingId(null)}>
                Cancel
              </button>
              <button className="btn btn-danger" onClick={confirmDelete}>
                Delete Booking
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default BookingHistory;

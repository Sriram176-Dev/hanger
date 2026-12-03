import React, { useState, useRef } from 'react';
import {
  Upload,
  FileSpreadsheet,
  CheckCircle2,
  AlertCircle,
  X,
  Download,
  Plane,
  Building2,
  Calendar,
  Layers,
  ArrowRight
} from 'lucide-react';
import { parseUploadedExcelFile, downloadSampleExcelTemplate } from '../services/excelService';
import { importBookingsFromExcel, formatHangarId } from '../services/bookingService';

const ExcelUploadModal = ({ isOpen, onClose, onImportSuccess, showToast }) => {
  const [file, setFile] = useState(null);
  const [parsedRows, setParsedRows] = useState([]);
  const [errorMsg, setErrorMsg] = useState('');
  const [isImporting, setIsImporting] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [replaceAll, setReplaceAll] = useState(false);
  const fileInputRef = useRef(null);

  if (!isOpen) return null;

  // Process selected or dropped file
  const processFile = async (selectedFile) => {
    if (!selectedFile) return;

    const fileName = selectedFile.name.toLowerCase();
    if (!fileName.endsWith('.xlsx') && !fileName.endsWith('.xls') && !fileName.endsWith('.csv')) {
      setErrorMsg('Please select a valid Excel (.xlsx, .xls) or CSV (.csv) file.');
      return;
    }

    setFile(selectedFile);
    setErrorMsg('');

    try {
      const rows = await parseUploadedExcelFile(selectedFile);
      if (!rows || rows.length === 0) {
        setErrorMsg('No valid aircraft schedule rows could be detected in this file.');
        setParsedRows([]);
      } else {
        setParsedRows(rows);
      }
    } catch (err) {
      console.error('File parse error:', err);
      setErrorMsg(err.message || 'Failed to parse Excel file format. Please check file columns.');
      setParsedRows([]);
    }
  };

  const handleFileChange = (e) => {
    const selectedFile = e.target.files && e.target.files[0];
    if (selectedFile) processFile(selectedFile);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => {
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const droppedFile = e.dataTransfer.files && e.dataTransfer.files[0];
    if (droppedFile) processFile(droppedFile);
  };

  // Execute Import into Database
  const handleConfirmImport = async () => {
    if (parsedRows.length === 0) return;
    setIsImporting(true);
    try {
      await importBookingsFromExcel(parsedRows, replaceAll);
      if (showToast) {
        showToast(
          `Successfully saved ${parsedRows.length} flights into database! Now displayed on Dashboard.`,
          'success'
        );
      }
      if (onImportSuccess) onImportSuccess();
      onClose();
    } catch (err) {
      console.error('Save import error:', err);
      setErrorMsg('Failed to save imported Excel schedule records into database.');
    } finally {
      setIsImporting(false);
    }
  };

  const formatDateDisplay = (isoStr) => {
    if (!isoStr) return '';
    const date = new Date(isoStr);
    return (
      date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) +
      ' ' +
      date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })
    );
  };

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div
        className="modal-content"
        style={{ maxWidth: '820px', maxHeight: '90vh', display: 'flex', flexDirection: 'column' }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div className="sidebar-logo-icon" style={{ width: 38, height: 38, background: 'linear-gradient(135deg, #059669, #047857)' }}>
              <FileSpreadsheet size={20} />
            </div>
            <div>
              <h2 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                Upload & Save Excel Schedule
                <span className="type-chip" style={{ fontSize: '0.65rem', backgroundColor: '#ecfdf5', color: '#059669', borderColor: '#a7f3d0' }}>
                  .XLSX / .XLS / .CSV
                </span>
              </h2>
              <div style={{ fontSize: '0.75rem', color: 'var(--color-slate-500)' }}>
                Import external hangar maintenance spreadsheets into active database & view in Dashboard
              </div>
            </div>
          </div>
          <button className="close-btn" onClick={onClose} title="Close">
            <X size={20} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', overflowY: 'auto', flex: 1 }}>
          
          {/* Sample Template Callout */}
          <div
            style={{
              padding: '0.85rem 1.15rem',
              backgroundColor: '#f0fdf4',
              borderRadius: 'var(--radius-md)',
              border: '1px solid #bbf7d0',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              flexWrap: 'wrap',
              gap: '0.75rem'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontSize: '0.85rem', color: '#14532d', fontWeight: 600 }}>
              <FileSpreadsheet size={20} style={{ color: '#059669' }} />
              <div>
                <div>Need the standard Excel template format?</div>
                <div style={{ fontSize: '0.725rem', fontWeight: 400, color: '#166534' }}>
                  Download the pre-formatted Excel template matching the export/import schema
                </div>
              </div>
            </div>
            <button
              className="btn btn-outline btn-sm"
              onClick={downloadSampleExcelTemplate}
              style={{
                fontSize: '0.775rem',
                borderColor: '#86efac',
                color: '#15803d',
                backgroundColor: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                gap: '0.35rem',
                fontWeight: 700
              }}
            >
              <Download size={14} />
              <span>Download Excel Template (.xlsx)</span>
            </button>
          </div>

          {/* File Drag and Drop Zone */}
          <div
            style={{
              border: `2px dashed ${isDragging ? '#059669' : 'var(--color-primary)'}`,
              borderRadius: 'var(--radius-lg)',
              padding: '1.75rem 1.5rem',
              textAlign: 'center',
              backgroundColor: isDragging ? '#ecfdf5' : '#f0f9ff',
              cursor: 'pointer',
              transition: 'var(--transition)'
            }}
            onDragOver={handleDragOver}
            onDragLeave={handleDragLeave}
            onDrop={handleDrop}
            onClick={() => fileInputRef.current && fileInputRef.current.click()}
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".xlsx, .xls, .csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel, text/csv"
              style={{ display: 'none' }}
              onChange={handleFileChange}
            />
            <div style={{ display: 'flex', justifyContent: 'center', gap: '0.5rem', marginBottom: '0.5rem' }}>
              <FileSpreadsheet size={36} style={{ color: 'var(--color-primary)' }} />
              <Upload size={36} style={{ color: '#059669' }} />
            </div>
            <div style={{ fontWeight: 800, color: 'var(--color-navy)', fontSize: '1.05rem' }}>
              {file ? file.name : 'Click to Browse or Drag & Drop Excel / CSV File Here'}
            </div>
            <div style={{ fontSize: '0.8rem', color: 'var(--color-slate-500)', marginTop: '0.3rem' }}>
              Supports Excel (.xlsx, .xls) and CSV (.csv) containing Aircraft Reg, Operator, Hangar, Scope & Dates
            </div>
            {file && (
              <div style={{ marginTop: '0.5rem', display: 'inline-flex', alignItems: 'center', gap: '0.4rem', padding: '0.25rem 0.75rem', backgroundColor: '#e0f2fe', borderRadius: 'var(--radius-sm)', fontSize: '0.75rem', color: '#0284c7', fontWeight: 700 }}>
                <span>File Size: {(file.size / 1024).toFixed(1)} KB</span>
              </div>
            )}
          </div>

          {/* Error Message */}
          {errorMsg && (
            <div
              style={{
                padding: '0.75rem 1rem',
                backgroundColor: '#fef2f2',
                border: '1px solid #fecaca',
                borderRadius: 'var(--radius-md)',
                color: '#ef4444',
                fontSize: '0.85rem',
                fontWeight: 600,
                display: 'flex',
                alignItems: 'center',
                gap: '0.5rem'
              }}
            >
              <AlertCircle size={18} />
              <span>{errorMsg}</span>
            </div>
          )}

          {/* Parsed Live Preview Table */}
          {parsedRows.length > 0 && (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
                <span className="detail-label" style={{ fontWeight: 800, color: 'var(--color-navy)', fontSize: '0.9rem', display: 'flex', alignItems: 'center', gap: '0.4rem' }}>
                  <Plane size={16} style={{ color: 'var(--color-primary)' }} />
                  <span>Excel Schedule Preview — {parsedRows.length} Aircraft Records Detected:</span>
                </span>
                <span style={{ fontSize: '0.8rem', color: '#059669', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                  <CheckCircle2 size={16} /> Ready to Save into Database
                </span>
              </div>

              {/* Data Table */}
              <div style={{ maxHeight: '220px', overflowY: 'auto', border: '1px solid var(--color-slate-200)', borderRadius: 'var(--radius-md)', boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.05)' }}>
                <table className="data-table" style={{ fontSize: '0.775rem', width: '100%' }}>
                  <thead>
                    <tr style={{ backgroundColor: '#f8fafc', position: 'sticky', top: 0, zIndex: 1, boxShadow: '0 1px 2px rgba(0,0,0,0.06)' }}>
                      <th style={{ padding: '0.5rem 0.75rem' }}>Reg</th>
                      <th style={{ padding: '0.5rem 0.75rem' }}>Operator / Airline</th>
                      <th style={{ padding: '0.5rem 0.75rem' }}>Model</th>
                      <th style={{ padding: '0.5rem 0.75rem' }}>Hangar</th>
                      <th style={{ padding: '0.5rem 0.75rem' }}>Maintenance Scope</th>
                      <th style={{ padding: '0.5rem 0.75rem' }}>Start Date</th>
                      <th style={{ padding: '0.5rem 0.75rem' }}>End Date</th>
                      <th style={{ padding: '0.5rem 0.75rem' }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {parsedRows.map((r, idx) => (
                      <tr key={idx} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '0.45rem 0.75rem', fontWeight: 800 }}>
                          <span className="reg-tag" style={{ fontSize: '0.725rem' }}>{r.aircraftReg}</span>
                        </td>
                        <td style={{ padding: '0.45rem 0.75rem', fontWeight: 600, color: 'var(--color-navy)' }}>{r.operator}</td>
                        <td style={{ padding: '0.45rem 0.75rem' }}>
                          <span className={`type-chip ${r.manufacturer ? r.manufacturer.toLowerCase() : 'airbus'}`} style={{ fontSize: '0.65rem' }}>
                            {r.aircraftType}
                          </span>
                        </td>
                        <td style={{ padding: '0.45rem 0.75rem', fontWeight: 800, color: '#0284c7' }}>
                          Hangar {formatHangarId(r.hangarId)}
                        </td>
                        <td style={{ padding: '0.45rem 0.75rem', fontWeight: 600 }}>{r.maintenanceType}</td>
                        <td style={{ padding: '0.45rem 0.75rem' }} className="font-mono">{formatDateDisplay(r.startDate)}</td>
                        <td style={{ padding: '0.45rem 0.75rem' }} className="font-mono">{formatDateDisplay(r.endDate)}</td>
                        <td style={{ padding: '0.45rem 0.75rem' }}>
                          <span className="status-badge" style={{ fontSize: '0.65rem', padding: '0.15rem 0.4rem' }}>
                            {r.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Import Options */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', paddingTop: '0.5rem', fontSize: '0.8rem' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer', color: 'var(--color-navy)', fontWeight: 600 }}>
                  <input
                    type="checkbox"
                    checked={replaceAll}
                    onChange={(e) => setReplaceAll(e.target.checked)}
                    style={{ width: '16px', height: '16px', accentColor: 'var(--color-primary)' }}
                  />
                  <span>Replace entire schedule dataset (otherwise merges & adds to existing bookings)</span>
                </label>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="modal-footer" style={{ borderTop: '1px solid var(--color-slate-200)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <button className="btn btn-secondary" onClick={onClose} disabled={isImporting}>
            Cancel
          </button>
          
          <button
            className="btn btn-primary"
            disabled={parsedRows.length === 0 || isImporting}
            onClick={handleConfirmImport}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '0.5rem',
              fontWeight: 800,
              backgroundColor: '#059669',
              borderColor: '#047857'
            }}
          >
            <CheckCircle2 size={16} />
            <span>{isImporting ? 'Saving to Database...' : `Save & Display in Dashboard (${parsedRows.length} Flights)`}</span>
            <ArrowRight size={14} />
          </button>
        </div>
      </div>
    </div>
  );
};

export default ExcelUploadModal;

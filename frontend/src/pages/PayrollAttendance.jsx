import React, { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { apiFetch } from '../api';
import { Receipt, UserCheck, ShieldCheck, Clock, Plus, LogIn } from 'lucide-react';

export default function PayrollAttendance({ type = 'payroll' }) {
  const { user } = useAuth();
  const canIssuePayroll = ['Admin', 'HR', 'Director'].includes(user?.role);

  const [payrollData, setPayrollData] = useState([]);
  const [attendanceData, setAttendanceData] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [clocking, setClocking] = useState(false);

  const [payModalOpen, setPayModalOpen] = useState(false);
  const [payForm, setPayForm] = useState({
    user_id: '',
    base_salary: 95000,
    allowances: 12500,
    deductions: 8200,
    pay_period: 'December 2026',
  });

  const loadData = async () => {
    setLoading(true);
    try {
      if (type === 'payroll') {
        const [res, emps] = await Promise.all([
          apiFetch('/payroll'),
          canIssuePayroll ? apiFetch('/employees') : Promise.resolve([]),
        ]);
        setPayrollData(res || []);
        setEmployees(emps || []);
        if (emps?.length && !payForm.user_id) {
          setPayForm((p) => ({ ...p, user_id: String(emps[0].id) }));
        }
      } else {
        const res = await apiFetch('/attendance');
        setAttendanceData(res || []);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, [type]);

  const handleClockIn = async () => {
    setClocking(true);
    try {
      await apiFetch('/attendance/clock-in', { method: 'POST' });
      loadData();
    } catch (err) {
      alert(`Clock in failed: ${err.message}`);
    } finally {
      setClocking(false);
    }
  };

  const handleClockOut = async () => {
    setClocking(true);
    try {
      await apiFetch('/attendance/clock-out', { method: 'POST' });
      loadData();
    } catch (err) {
      alert(`Clock out failed: ${err.message}`);
    } finally {
      setClocking(false);
    }
  };

  const handleIssuePayroll = async (e) => {
    e.preventDefault();
    try {
      await apiFetch('/payroll', {
        method: 'POST',
        body: JSON.stringify({
          user_id: Number(payForm.user_id),
          base_salary: Number(payForm.base_salary),
          allowances: Number(payForm.allowances),
          deductions: Number(payForm.deductions),
          pay_period: payForm.pay_period,
        }),
      });
      setPayModalOpen(false);
      loadData();
    } catch (err) {
      alert(err.message);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '22px' }}>
      <div className="card" style={{ backgroundColor: 'var(--color-primary-tint)', borderColor: 'rgba(59, 130, 246, 0.25)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <ShieldCheck size={24} color="var(--color-primary)" />
          <div>
            <div style={{ fontWeight: 600, fontSize: '0.95rem', color: 'var(--color-heading)' }}>
              Private & Protected Records
            </div>
            <div style={{ fontSize: '0.84rem', color: 'var(--color-secondary-text)' }}>
              {user.role === 'Employee'
                ? 'For privacy, you can only see your own salary and attendance records.'
                : `You are signed in as ${user.role} and can view team records.`}
            </div>
          </div>
        </div>
      </div>

      {type === 'payroll' ? (
        <div className="card">
          <div className="card-header-row">
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <Receipt size={18} color="var(--color-primary)" />
              <span>Monthly Salary & Payslips</span>
            </h3>
            {canIssuePayroll && (
              <button className="btn btn-primary" onClick={() => setPayModalOpen(true)}>
                <Plus size={16} />
                <span>Add Payslip</span>
              </button>
            )}
          </div>

          <div className="table-container">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Month</th>
                  <th>Base Salary</th>
                  <th>Extra Pay</th>
                  <th>Deductions</th>
                  <th>Total Pay</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={6} style={{ textAlign: 'center', padding: '24px' }}>Loading payroll...</td></tr>
                ) : payrollData.length === 0 ? (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', padding: '24px', color: 'var(--color-secondary-text)' }}>
                      No payroll records available.
                    </td>
                  </tr>
                ) : (
                  payrollData.map((p) => (
                    <tr key={p.id}>
                      <td><strong style={{ color: 'var(--color-heading)' }}>{p.user_name}</strong></td>
                      <td>{p.pay_period}</td>
                      <td>₹{p.base_salary.toLocaleString('en-IN')}</td>
                      <td style={{ color: 'var(--color-success)' }}>+₹{p.allowances.toLocaleString('en-IN')}</td>
                      <td style={{ color: 'var(--color-error)' }}>-₹{p.deductions.toLocaleString('en-IN')}</td>
                      <td><strong style={{ color: 'var(--color-primary)', fontSize: '0.95rem' }}>₹{p.net_pay.toLocaleString('en-IN')}</strong></td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="card">
          <div className="card-header-row">
            <h3 className="card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <UserCheck size={18} color="var(--color-primary)" />
              <span>Daily Check-In & Check-Out</span>
            </h3>
            <div className="d-flex gap-2">
              <button className="btn btn-primary" disabled={clocking} onClick={handleClockIn}>
                <LogIn size={16} />
                <span>Check In</span>
              </button>
              <button className="btn btn-secondary" disabled={clocking} onClick={handleClockOut}>
                <Clock size={16} />
                <span>{clocking ? 'Saving...' : 'Check Out'}</span>
              </button>
            </div>
          </div>

          <div className="table-container">
            <table className="custom-table">
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Employee</th>
                  <th>Check-In Time</th>
                  <th>Check-Out Time</th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr><td colSpan={4} style={{ textAlign: 'center', padding: '24px' }}>Loading attendance...</td></tr>
                ) : attendanceData.length === 0 ? (
                  <tr>
                    <td colSpan={4} style={{ textAlign: 'center', padding: '24px', color: 'var(--color-secondary-text)' }}>
                      No attendance logs available.
                    </td>
                  </tr>
                ) : (
                  attendanceData.map((a) => (
                    <tr key={a.id}>
                      <td style={{ fontWeight: 600 }}>{a.date}</td>
                      <td>{a.user_name}</td>
                      <td>{a.login_time ? new Date(a.login_time).toLocaleTimeString() : '—'}</td>
                      <td>{a.logout_time ? new Date(a.logout_time).toLocaleTimeString() : <span className="tag-chip tag-success">Checked In</span>}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {payModalOpen && (
        <div className="modal-overlay">
          <div className="modal-card">
            <h4 className="mb-3" style={{ fontWeight: 700 }}>Issue Employee Payslip</h4>
            <form onSubmit={handleIssuePayroll}>
              <div className="form-group">
                <label>Employee</label>
                <select className="form-select" required value={payForm.user_id} onChange={(e) => setPayForm({ ...payForm, user_id: e.target.value })}>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>{emp.name} ({emp.role})</option>
                  ))}
                </select>
              </div>
              <div className="form-group">
                <label>Pay Period</label>
                <input className="form-input" required value={payForm.pay_period} onChange={(e) => setPayForm({ ...payForm, pay_period: e.target.value })} />
              </div>
              <div className="row g-2">
                <div className="col-4 form-group">
                  <label>Base (₹)</label>
                  <input type="number" className="form-input" required value={payForm.base_salary} onChange={(e) => setPayForm({ ...payForm, base_salary: e.target.value })} />
                </div>
                <div className="col-4 form-group">
                  <label>Allowances (₹)</label>
                  <input type="number" className="form-input" required value={payForm.allowances} onChange={(e) => setPayForm({ ...payForm, allowances: e.target.value })} />
                </div>
                <div className="col-4 form-group">
                  <label>Deductions (₹)</label>
                  <input type="number" className="form-input" required value={payForm.deductions} onChange={(e) => setPayForm({ ...payForm, deductions: e.target.value })} />
                </div>
              </div>
              <div className="d-flex justify-content-end gap-2">
                <button type="button" className="btn btn-secondary" onClick={() => setPayModalOpen(false)}>Cancel</button>
                <button type="submit" className="btn btn-primary">Generate Payslip</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

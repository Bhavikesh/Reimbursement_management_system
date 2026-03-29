import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { getExpenses, getExpense, forceApproveExpense, forceRejectExpense } from '../api';
import ApprovalStepper from '../components/ApprovalStepper';
import AuditTrail from '../components/AuditTrail';
import RiskMeter from '../components/RiskMeter';
import toast from 'react-hot-toast';

export default function MyExpenses() {
  const { company, user } = useAuth();
  const [expenses, setExpenses] = useState([]);
  const [selected, setSelected] = useState(null);
  const [detail, setDetail] = useState(null);
  const [filter, setFilter] = useState('all');
  const [processing, setProcessing] = useState(false);

  useEffect(() => { loadExpenses(); }, []);

  const loadExpenses = async () => {
    try {
      const res = await getExpenses();
      setExpenses(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const loadDetail = async (id) => {
    setSelected(id);
    try {
      const res = await getExpense(id);
      setDetail(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const handleForceAction = async (action) => {
    if (!detail) return;
    if (!window.confirm(`Are you sure you want to FORCE ${action.toUpperCase()} this expense? This bypasses all standard approvals.`)) return;

    setProcessing(true);
    try {
      if (action === 'approve') {
        await forceApproveExpense(detail.id);
        toast.success('Expense force approved!');
      } else {
        await forceRejectExpense(detail.id);
        toast.success('Expense force rejected!');
      }
      loadExpenses();
      loadDetail(detail.id);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Action failed');
    } finally {
      setProcessing(false);
    }
  };

  const formatCurrency = (amt, cur) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency', currency: cur || company?.default_currency || 'USD',
    }).format(amt);
  };

  const filtered = filter === 'all' ? expenses : expenses.filter(e => e.status === filter);

  return (
    <div className="page expenses-page">
      <div className="page-header">
        <h1>My Expenses</h1>
        <div className="filter-tabs">
          {['all', 'pending', 'approved', 'rejected'].map(f => (
            <button key={f} className={`filter-tab ${filter === f ? 'active' : ''}`}
              onClick={() => setFilter(f)}>
              {f.charAt(0).toUpperCase() + f.slice(1)}
            </button>
          ))}
        </div>
      </div>

      <div className="expenses-layout">
        <div className="table-container">
          <table className="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Category</th>
                <th>Description</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Risk</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(exp => (
                <tr key={exp.id} className={selected === exp.id ? 'selected' : ''}
                    onClick={() => loadDetail(exp.id)}>
                  <td>{new Date(exp.date).toLocaleDateString()}</td>
                  <td>{exp.category}</td>
                  <td className="td-desc">{exp.description}</td>
                  <td className="mono">
                    {formatCurrency(exp.amount, exp.currency)}
                    {exp.currency !== company?.default_currency && (
                      <span className="converted-small"> ({formatCurrency(exp.amount_in_base_currency, company?.default_currency)})</span>
                    )}
                  </td>
                  <td><span className={`status-badge status-${exp.status}`}>{exp.status}</span></td>
                  <td><RiskMeter score={exp.risk_score} /></td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr><td colSpan={6} className="empty-row">No expenses found</td></tr>
              )}
            </tbody>
          </table>
        </div>

        {detail && (
          <div className="detail-panel">
            <div className="detail-header">
              <h3>Expense Details</h3>
              <button className="btn-close" onClick={() => { setSelected(null); setDetail(null); }}>✕</button>
            </div>
            <div className="detail-body">
              <div className="detail-row">
                <span className="text-muted">Amount</span>
                <span className="mono">{formatCurrency(detail.amount, detail.currency)}</span>
              </div>
              {detail.currency !== company?.default_currency && (
                <div className="detail-row">
                  <span className="text-muted">In {company?.default_currency}</span>
                  <span className="mono">{formatCurrency(detail.amount_in_base_currency, company?.default_currency)}</span>
                </div>
              )}
              <div className="detail-row">
                <span className="text-muted">Category</span>
                <span>{detail.category}</span>
              </div>
              <div className="detail-row">
                <span className="text-muted">Date</span>
                <span>{new Date(detail.date).toLocaleDateString()}</span>
              </div>
              <div className="detail-row">
                <span className="text-muted">Description</span>
                <span>{detail.description}</span>
              </div>
              <div className="detail-row">
                <span className="text-muted">Status</span>
                <span className={`status-badge status-${detail.status}`}>{detail.status}</span>
              </div>
              <RiskMeter score={detail.risk_score} />

              {detail.approval_trail && detail.approval_trail.length > 0 && (
                <>
                  <h4 style={{marginTop: '1.5rem'}}>Approval Chain</h4>
                  <ApprovalStepper steps={detail.approval_trail} />
                </>
              )}

              {detail.audit_logs && detail.audit_logs.length > 0 && (
                <AuditTrail logs={detail.audit_logs} />
              )}

              {user?.role === 'admin' && detail.status === 'pending' && (
                <div className="admin-override-section" style={{marginTop: '2rem', paddingTop: '1.5rem', borderTop: '1px dashed #ffffff22'}}>
                  <h4 style={{marginBottom: '1rem', color: '#ff6b6b'}}>Admin Override</h4>
                  <p className="text-muted" style={{fontSize: '0.85rem', marginBottom: '1.5rem'}}>
                    As an Admin, you can bypass the standard approval chain for this expense.
                  </p>
                  <div style={{display: 'flex', gap: '1rem'}}>
                    <button 
                      className="btn-primary" 
                      style={{flex: 1, backgroundColor: '#2ecc8a'}}
                      onClick={() => handleForceAction('approve')}
                      disabled={processing}
                    >
                      {processing ? 'Processing...' : 'Force Approve'}
                    </button>
                    <button 
                      className="btn-reject" 
                      style={{flex: 1}}
                      onClick={() => handleForceAction('reject')}
                      disabled={processing}
                    >
                      {processing ? 'Processing...' : 'Force Reject'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

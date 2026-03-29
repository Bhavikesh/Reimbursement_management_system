import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { getPendingApprovals, approveExpense, rejectExpense, getExpense } from '../api';
import ApprovalStepper from '../components/ApprovalStepper';
import AuditTrail from '../components/AuditTrail';
import RiskMeter from '../components/RiskMeter';
import toast from 'react-hot-toast';

export default function Approvals() {
  const { company } = useAuth();
  const [pending, setPending] = useState([]);
  const [reviewItem, setReviewItem] = useState(null);
  const [detail, setDetail] = useState(null);
  const [comment, setComment] = useState('');
  const [acting, setActing] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => { loadPending(); }, []);

  const loadPending = async () => {
    try {
      const res = await getPendingApprovals();
      setPending(res.data);
    } catch (err) {
      console.error(err);
      toast.error('Failed to load approvals');
    }
    setLoading(false);
  };

  const openReview = async (item) => {
    setReviewItem(item);
    setComment('');
    try {
      const res = await getExpense(item.expense_id);
      setDetail(res.data);
    } catch (err) {
      console.error(err);
    }
  };

  const closeReview = () => {
    setReviewItem(null);
    setDetail(null);
    setComment('');
  };

  const handleApprove = async () => {
    if (!reviewItem) return;
    setActing(true);
    try {
      await approveExpense(reviewItem.id, comment);
      toast.success('Expense approved ✓');
      closeReview();
      loadPending();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Approval failed');
    }
    setActing(false);
  };

  const handleReject = async () => {
    if (!reviewItem) return;
    if (!comment.trim()) {
      toast.error('Comment is required for rejection');
      return;
    }
    setActing(true);
    try {
      await rejectExpense(reviewItem.id, comment);
      toast.success('Expense rejected');
      closeReview();
      loadPending();
    } catch (err) {
      toast.error(err.response?.data?.error || 'Rejection failed');
    }
    setActing(false);
  };

  const formatCurrency = (amt, cur) => {
    try {
      return new Intl.NumberFormat('en-IN', {
        style: 'currency', currency: cur || company?.default_currency || 'INR',
      }).format(amt);
    } catch {
      return `${cur || ''} ${parseFloat(amt).toFixed(2)}`;
    }
  };

  const getRiskColor = (score) => {
    if (score >= 70) return '#e8533a';
    if (score >= 40) return '#f5a623';
    return '#2ecc8a';
  };

  const getRiskLabel = (score) => {
    if (score >= 70) return 'High';
    if (score >= 40) return 'Medium';
    return 'Low';
  };

  return (
    <div className="page approvals-page">
      <div className="page-header">
        <div>
          <h1>Pending Approvals</h1>
          <p className="text-muted">{pending.length} expense{pending.length !== 1 ? 's' : ''} waiting for your review</p>
        </div>
      </div>

      {loading ? (
        <div style={{textAlign: 'center', padding: '60px 0', color: 'var(--text-muted)'}}>
          Loading approvals...
        </div>
      ) : pending.length === 0 ? (
        <div className="empty-state">
          <div style={{fontSize: '48px', marginBottom: '16px'}}>🎉</div>
          <h3>All caught up!</h3>
          <p className="text-muted">No pending approvals at the moment.</p>
        </div>
      ) : (
        <div className="approval-cards">
          {pending.map(item => (
            <div key={item.id} className="approval-card" onClick={() => openReview(item)}>
              <div className="approval-card-top">
                <div className="approval-card-employee">
                  <div className="employee-avatar">{item.employee_name?.charAt(0).toUpperCase()}</div>
                  <div>
                    <div className="employee-name">{item.employee_name}</div>
                    <div className="expense-category">{item.category}</div>
                  </div>
                </div>
                <div className="approval-card-amount">
                  <div className="mono" style={{fontSize: '18px', fontWeight: 500}}>
                    {formatCurrency(item.amount_in_base_currency, company?.default_currency)}
                  </div>
                  {item.amount != item.amount_in_base_currency && (
                    <div style={{fontSize: '11px', color: 'var(--text-muted)'}}>
                      Original: {formatCurrency(item.amount, item.currency)}
                    </div>
                  )}
                </div>
              </div>

              <div className="approval-card-desc">{item.description}</div>

              <div className="approval-card-bottom">
                <div className="approval-card-meta">
                  <span>{new Date(item.date).toLocaleDateString('en-IN', {day: 'numeric', month: 'short', year: 'numeric'})}</span>
                  <span className="risk-chip" style={{color: getRiskColor(item.risk_score)}}>
                    ● Risk: {item.risk_score} ({getRiskLabel(item.risk_score)})
                  </span>
                </div>
                <div className="approval-card-actions">
                  <button className="btn-approve" onClick={(e) => { e.stopPropagation(); openReview(item); }}>
                    Review & Approve
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── Review Modal ── */}
      {reviewItem && (
        <div className="modal-overlay" onClick={closeReview}>
          <div className="modal modal-lg" onClick={e => e.stopPropagation()} style={{maxWidth: '600px'}}>
            <div className="modal-header">
              <h3>Review Expense</h3>
              <button className="btn-close" onClick={closeReview}>✕</button>
            </div>
            <div className="modal-form">
              {/* Expense Details */}
              <div className="review-details">
                <div className="review-row">
                  <span className="review-label">Employee</span>
                  <span className="review-value">{reviewItem.employee_name}</span>
                </div>
                <div className="review-row">
                  <span className="review-label">Category</span>
                  <span className="review-value">{reviewItem.category}</span>
                </div>
                <div className="review-row">
                  <span className="review-label">Amount</span>
                  <span className="review-value mono" style={{fontSize: '16px', fontWeight: 500}}>
                    {formatCurrency(reviewItem.amount_in_base_currency, company?.default_currency)}
                  </span>
                </div>
                {reviewItem.amount != reviewItem.amount_in_base_currency && (
                  <div className="review-row">
                    <span className="review-label">Original Amount</span>
                    <span className="review-value mono">
                      {formatCurrency(reviewItem.amount, reviewItem.currency)}
                    </span>
                  </div>
                )}
                <div className="review-row">
                  <span className="review-label">Date</span>
                  <span className="review-value">
                    {new Date(reviewItem.date).toLocaleDateString('en-IN', {day: 'numeric', month: 'long', year: 'numeric'})}
                  </span>
                </div>
                <div className="review-row" style={{alignItems: 'flex-start'}}>
                  <span className="review-label">Description</span>
                  <span className="review-value" style={{textAlign: 'right', maxWidth: '300px'}}>
                    {reviewItem.description}
                  </span>
                </div>
              </div>

              {/* Risk Score */}
              <div style={{margin: '16px 0'}}>
                <RiskMeter score={reviewItem.risk_score} />
              </div>

              {/* Receipt */}
              {detail?.receipt_url && (
                <div className="review-row" style={{marginBottom: '12px'}}>
                  <span className="review-label">Receipt</span>
                  <a href={`http://localhost:5001${detail.receipt_url}`} target="_blank" rel="noopener noreferrer"
                     className="receipt-link">📎 View Receipt</a>
                </div>
              )}

              {/* Approval Chain */}
              {detail?.approval_trail && detail.approval_trail.length > 0 && (
                <div style={{marginBottom: '16px'}}>
                  <h4 style={{fontSize: '14px', marginBottom: '8px'}}>Approval Chain</h4>
                  <ApprovalStepper steps={detail.approval_trail} />
                </div>
              )}

              {/* Comment + Actions */}
              <div className="approval-action-box">
                <label style={{display: 'block', fontSize: '13px', color: 'var(--text-muted)', marginBottom: '6px'}}>
                  Comment {' '}<span style={{fontSize: '11px'}}>(required for rejection)</span>
                </label>
                <textarea
                  value={comment}
                  onChange={e => setComment(e.target.value)}
                  placeholder="Add your review comment..."
                  rows={3}
                />
                <div className="action-buttons">
                  <button className="btn-approve" onClick={handleApprove} disabled={acting}
                          style={{flex: 1, padding: '12px'}}>
                    {acting ? 'Processing...' : '✓ Approve'}
                  </button>
                  <button className="btn-reject" onClick={handleReject} disabled={acting}
                          style={{flex: 1, padding: '12px'}}>
                    {acting ? 'Processing...' : '✗ Reject'}
                  </button>
                </div>
              </div>

              {/* Audit Logs */}
              {detail?.audit_logs && detail.audit_logs.length > 0 && (
                <AuditTrail logs={detail.audit_logs} />
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

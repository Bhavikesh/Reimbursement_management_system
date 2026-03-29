const pool = require('../db/connection');
const { processApprovalAction } = require('../services/approvalEngine');
const { writeLog } = require('../services/auditService');

exports.pending = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT ar.*, e.amount, e.currency, e.amount_in_base_currency, e.category, 
              e.description, e.date, e.risk_score, e.status as expense_status,
              u.name as employee_name, e.receipt_url,
              c.default_currency
       FROM approval_requests ar
       JOIN expenses e ON ar.expense_id = e.id
       JOIN users u ON e.employee_id = u.id
       JOIN companies c ON e.company_id = c.id
       WHERE ar.approver_id = $1 AND ar.status = 'pending' AND e.status = 'pending'
       ORDER BY ar.id DESC`,
      [req.user.id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Pending approvals error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

exports.approve = async (req, res) => {
  try {
    const { id } = req.params;
    const { comment } = req.body;

    // Get the approval request + verify it belongs to this approver
    const arResult = await pool.query(
      `SELECT ar.*, e.company_id, e.employee_id, e.status as expense_status 
       FROM approval_requests ar 
       JOIN expenses e ON ar.expense_id = e.id 
       WHERE ar.id = $1 AND ar.approver_id = $2`,
      [id, req.user.id]
    );

    if (arResult.rows.length === 0) {
      return res.status(404).json({ error: 'Approval request not found' });
    }

    const ar = arResult.rows[0];
    if (ar.status !== 'pending') {
      return res.status(400).json({ error: 'Already acted on this request' });
    }
    if (ar.expense_status !== 'pending') {
      return res.status(400).json({ error: 'This expense has already been resolved' });
    }

    // Update approval request
    await pool.query(
      "UPDATE approval_requests SET status = 'approved', comment = $1, acted_at = NOW() WHERE id = $2",
      [comment || null, id]
    );

    // Process workflow — advance to next step or resolve
    await processApprovalAction(ar.expense_id, req.user.id, 'approved', ar.company_id, ar.employee_id);

    // Audit log
    await writeLog(ar.company_id, req.user.id, 'expense_approved', 'expense', ar.expense_id, {
      step_order: ar.step_order, comment
    });

    res.json({ message: 'Approved successfully' });
  } catch (err) {
    console.error('Approve error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

exports.reject = async (req, res) => {
  try {
    const { id } = req.params;
    const { comment } = req.body;

    if (!comment || !comment.trim()) {
      return res.status(400).json({ error: 'Comment is required for rejection' });
    }

    const arResult = await pool.query(
      `SELECT ar.*, e.company_id, e.employee_id, e.status as expense_status 
       FROM approval_requests ar 
       JOIN expenses e ON ar.expense_id = e.id 
       WHERE ar.id = $1 AND ar.approver_id = $2`,
      [id, req.user.id]
    );

    if (arResult.rows.length === 0) {
      return res.status(404).json({ error: 'Approval request not found' });
    }

    const ar = arResult.rows[0];
    if (ar.status !== 'pending') {
      return res.status(400).json({ error: 'Already acted on this request' });
    }
    if (ar.expense_status !== 'pending') {
      return res.status(400).json({ error: 'This expense has already been resolved' });
    }

    await pool.query(
      "UPDATE approval_requests SET status = 'rejected', comment = $1, acted_at = NOW() WHERE id = $2",
      [comment, id]
    );

    await processApprovalAction(ar.expense_id, req.user.id, 'rejected', ar.company_id, ar.employee_id);

    await writeLog(ar.company_id, req.user.id, 'expense_rejected', 'expense', ar.expense_id, {
      step_order: ar.step_order, comment
    });

    res.json({ message: 'Rejected' });
  } catch (err) {
    console.error('Reject error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

exports.forceApprove = async (req, res) => {
  try {
    const { id } = req.params; // expense ID
    
    // Make sure user is admin
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });

    const expResult = await pool.query('SELECT * FROM expenses WHERE id = $1 AND company_id = $2', [id, req.user.company_id]);
    if (expResult.rows.length === 0) return res.status(404).json({ error: 'Expense not found' });
    const expense = expResult.rows[0];

    if (expense.status !== 'pending') return res.status(400).json({ error: 'Expense is not pending' });

    // Mark expense as approved
    await pool.query("UPDATE expenses SET status = 'approved' WHERE id = $1", [id]);
    
    // Cancel all pending approval requests
    await pool.query(
      "UPDATE approval_requests SET status = 'approved', comment = 'Admin Override', acted_at = NOW() WHERE expense_id = $1 AND status = 'pending'",
      [id]
    );

    // Audit log
    await writeLog(req.user.company_id, req.user.id, 'expense_force_approved', 'expense', id, {
      reason: 'Admin bypassed hierarchy to force approve'
    });

    res.json({ message: 'Expense force approved!' });
  } catch (err) {
    console.error('Force approve error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

exports.forceReject = async (req, res) => {
  try {
    const { id } = req.params; // expense ID
    
    // Make sure user is admin
    if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });

    const expResult = await pool.query('SELECT * FROM expenses WHERE id = $1 AND company_id = $2', [id, req.user.company_id]);
    if (expResult.rows.length === 0) return res.status(404).json({ error: 'Expense not found' });
    const expense = expResult.rows[0];

    if (expense.status !== 'pending') return res.status(400).json({ error: 'Expense is not pending' });

    // Mark expense as rejected
    await pool.query("UPDATE expenses SET status = 'rejected' WHERE id = $1", [id]);
    
    // Cancel all pending approval requests
    await pool.query(
      "UPDATE approval_requests SET status = 'rejected', comment = 'Admin Override Rejection', acted_at = NOW() WHERE expense_id = $1 AND status = 'pending'",
      [id]
    );

    // Audit log
    await writeLog(req.user.company_id, req.user.id, 'expense_force_rejected', 'expense', id, {
      reason: 'Admin bypassed hierarchy to force reject'
    });

    res.json({ message: 'Expense force rejected!' });
  } catch (err) {
    console.error('Force reject error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

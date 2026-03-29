const pool = require('../db/connection');

exports.stats = async (req, res) => {
  try {
    const companyId = req.user.company_id;
    const userId = req.user.id;
    const role = req.user.role;

    let whereClause = 'WHERE e.company_id = $1';
    let params = [companyId];

    // Managers see only their team's expenses
    if (role === 'manager') {
      whereClause += ` AND (e.employee_id IN (SELECT id FROM users WHERE manager_id = $2) OR e.employee_id = $2)`;
      params.push(userId);
    } else if (role === 'employee') {
      whereClause += ' AND e.employee_id = $2';
      params.push(userId);
    }
    // Admin sees all

    const totalResult = await pool.query(
      `SELECT COUNT(*) as count FROM expenses e ${whereClause}`, params
    );
    const pendingResult = await pool.query(
      `SELECT COUNT(*) as count FROM expenses e ${whereClause} AND e.status = 'pending'`, params
    );
    const approvedResult = await pool.query(
      `SELECT COUNT(*) as count FROM expenses e ${whereClause} AND e.status = 'approved'`, params
    );
    const rejectedResult = await pool.query(
      `SELECT COUNT(*) as count FROM expenses e ${whereClause} AND e.status = 'rejected'`, params
    );
    const flaggedResult = await pool.query(
      `SELECT COUNT(*) as count FROM expenses e ${whereClause} AND e.risk_score >= 60`, params
    );
    const totalAmountResult = await pool.query(
      `SELECT COALESCE(SUM(e.amount_in_base_currency), 0) as total FROM expenses e ${whereClause} AND e.status = 'approved'`, params
    );

    res.json({
      total: parseInt(totalResult.rows[0].count),
      pending: parseInt(pendingResult.rows[0].count),
      approved: parseInt(approvedResult.rows[0].count),
      rejected: parseInt(rejectedResult.rows[0].count),
      flagged: parseInt(flaggedResult.rows[0].count),
      total_approved_amount: parseFloat(totalAmountResult.rows[0].total),
    });
  } catch (err) {
    console.error('Stats error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

exports.riskAlerts = async (req, res) => {
  try {
    const companyId = req.user.company_id;
    const userId = req.user.id;
    const role = req.user.role;

    let roleFilter = '';
    let params = [companyId];

    if (role === 'manager') {
      roleFilter = ' AND (e.employee_id IN (SELECT id FROM users WHERE manager_id = $2) OR e.employee_id = $2)';
      params.push(userId);
    }

    const result = await pool.query(
      `SELECT e.*, u.name as employee_name
       FROM expenses e
       JOIN users u ON e.employee_id = u.id
       WHERE e.company_id = $1 AND e.risk_score >= 60${roleFilter}
       ORDER BY e.risk_score DESC
       LIMIT 20`,
      params
    );
    res.json(result.rows);
  } catch (err) {
    console.error('Risk alerts error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

exports.byCategory = async (req, res) => {
  try {
    const companyId = req.user.company_id;
    const userId = req.user.id;
    const role = req.user.role;

    let roleFilter = '';
    let params = [companyId];

    if (role === 'manager') {
      roleFilter = ' AND (e.employee_id IN (SELECT id FROM users WHERE manager_id = $2) OR e.employee_id = $2)';
      params.push(userId);
    } else if (role === 'employee') {
      roleFilter = ' AND e.employee_id = $2';
      params.push(userId);
    }

    const result = await pool.query(
      `SELECT e.category, COUNT(*) as count, 
              COALESCE(SUM(e.amount_in_base_currency), 0) as total_amount
       FROM expenses e
       WHERE e.company_id = $1${roleFilter}
       GROUP BY e.category
       ORDER BY total_amount DESC`,
      params
    );
    res.json(result.rows);
  } catch (err) {
    console.error('By category error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

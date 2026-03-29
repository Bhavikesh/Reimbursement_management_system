const pool = require('../db/connection');
const Joi = require('joi');
const { convertToBase } = require('../services/currencyService');
const { calculateAndStore } = require('../services/riskScoring');
const { initiateApproval } = require('../services/approvalEngine');
const { writeLog } = require('../services/auditService');

const expenseSchema = Joi.object({
  amount: Joi.number().positive().required(),
  currency: Joi.string().max(10).required(),
  category: Joi.string().required(),
  description: Joi.string().min(5).required(),
  date: Joi.date().max('now').required(),
  receipt_url: Joi.string().allow('', null).optional(),
});

exports.create = async (req, res) => {
  try {
    const { error } = expenseSchema.validate(req.body);
    if (error) return res.status(400).json({ error: error.details[0].message });

    const { amount, currency, category, description, date, receipt_url } = req.body;

    // Get company's base currency
    const companyResult = await pool.query(
      'SELECT default_currency FROM companies WHERE id = $1',
      [req.user.company_id]
    );
    const baseCurrency = companyResult.rows[0].default_currency;

    // Convert
    const { convertedAmount, rate } = await convertToBase(amount, currency, baseCurrency);

    // Insert expense
    const result = await pool.query(
      `INSERT INTO expenses (company_id, employee_id, amount, currency, amount_in_base_currency, exchange_rate, category, description, date, receipt_url, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, 'pending')
       RETURNING *`,
      [req.user.company_id, req.user.id, amount, currency, convertedAmount, rate, category, description, date, receipt_url || null]
    );
    const expense = result.rows[0];

    // Calculate risk score
    const riskScore = await calculateAndStore(expense.id, req.user.id, convertedAmount, category, new Date());
    expense.risk_score = riskScore;

    // Initiate approval workflow
    await initiateApproval(expense.id, req.user.id, req.user.company_id);

    // Audit log
    await writeLog(req.user.company_id, req.user.id, 'expense_submitted', 'expense', expense.id, {
      amount, currency, category, convertedAmount, riskScore
    });

    res.status(201).json(expense);
  } catch (err) {
    console.error('Create expense error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

exports.list = async (req, res) => {
  try {
    let query;
    let params;

    if (req.user.role === 'admin') {
      // Admin sees all expenses
      query = `SELECT e.*, u.name as employee_name
               FROM expenses e
               JOIN users u ON e.employee_id = u.id
               WHERE e.company_id = $1
               ORDER BY e.created_at DESC`;
      params = [req.user.company_id];
    } else if (req.user.role === 'manager') {
      // Manager sees team expenses (employees who report to them) + own
      query = `SELECT e.*, u.name as employee_name
               FROM expenses e
               JOIN users u ON e.employee_id = u.id
               WHERE e.company_id = $1
                 AND (u.manager_id = $2 OR e.employee_id = $2)
               ORDER BY e.created_at DESC`;
      params = [req.user.company_id, req.user.id];
    } else {
      // Employee sees only own
      query = `SELECT e.*, u.name as employee_name
               FROM expenses e
               JOIN users u ON e.employee_id = u.id
               WHERE e.employee_id = $1
               ORDER BY e.created_at DESC`;
      params = [req.user.id];
    }

    const result = await pool.query(query, params);
    res.json(result.rows);
  } catch (err) {
    console.error('List expenses error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

exports.getById = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      `SELECT e.*, u.name as employee_name
       FROM expenses e
       JOIN users u ON e.employee_id = u.id
       WHERE e.id = $1 AND e.company_id = $2`,
      [id, req.user.company_id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Expense not found' });
    }

    // Get approval trail
    const approvals = await pool.query(
      `SELECT ar.*, u.name as approver_name
       FROM approval_requests ar
       JOIN users u ON ar.approver_id = u.id
       WHERE ar.expense_id = $1
       ORDER BY ar.step_order ASC`,
      [id]
    );

    // Get audit logs
    const logs = await pool.query(
      `SELECT al.*, u.name as actor_name
       FROM audit_logs al
       LEFT JOIN users u ON al.actor_id = u.id
       WHERE al.entity_type = 'expense' AND al.entity_id = $1
       ORDER BY al.created_at ASC`,
      [id]
    );

    res.json({
      ...result.rows[0],
      approval_trail: approvals.rows,
      audit_logs: logs.rows,
    });
  } catch (err) {
    console.error('Get expense error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

exports.update = async (req, res) => {
  try {
    const { id } = req.params;
    const expense = await pool.query(
      "SELECT * FROM expenses WHERE id = $1 AND employee_id = $2 AND status = 'pending'",
      [id, req.user.id]
    );

    if (expense.rows.length === 0) {
      return res.status(404).json({ error: 'Expense not found or cannot be edited' });
    }

    const { amount, currency, category, description, date, receipt_url } = req.body;

    const companyResult = await pool.query(
      'SELECT default_currency FROM companies WHERE id = $1',
      [req.user.company_id]
    );
    const baseCurrency = companyResult.rows[0].default_currency;
    const { convertedAmount, rate } = await convertToBase(
      amount || expense.rows[0].amount,
      currency || expense.rows[0].currency,
      baseCurrency
    );

    const result = await pool.query(
      `UPDATE expenses SET
        amount = COALESCE($1, amount),
        currency = COALESCE($2, currency),
        amount_in_base_currency = $3,
        exchange_rate = $4,
        category = COALESCE($5, category),
        description = COALESCE($6, description),
        date = COALESCE($7, date),
        receipt_url = COALESCE($8, receipt_url)
       WHERE id = $9 RETURNING *`,
      [amount, currency, convertedAmount, rate, category, description, date, receipt_url, id]
    );

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Update expense error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

exports.remove = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      "DELETE FROM expenses WHERE id = $1 AND employee_id = $2 AND status = 'pending' RETURNING id",
      [id, req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Expense not found or cannot be deleted' });
    }
    res.json({ message: 'Expense deleted' });
  } catch (err) {
    console.error('Delete expense error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

// File upload for receipt
exports.uploadReceipt = async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file uploaded' });
    }
    res.json({ url: `/uploads/${req.file.filename}` });
  } catch (err) {
    console.error('Upload error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

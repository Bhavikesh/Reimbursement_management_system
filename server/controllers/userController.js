const pool = require('../db/connection');
const bcrypt = require('bcryptjs');
const Joi = require('joi');

const createUserSchema = Joi.object({
  name: Joi.string().required(),
  email: Joi.string().email().required(),
  password: Joi.string().min(6).required(),
  role: Joi.string().valid('employee', 'manager').required(),
  manager_id: Joi.number().integer().allow(null).optional(),
  is_manager_approver: Joi.boolean().optional(),
});

const updateUserSchema = Joi.object({
  name: Joi.string().optional(),
  role: Joi.string().valid('employee', 'manager').optional(),
  manager_id: Joi.number().integer().allow(null).optional(),
  is_manager_approver: Joi.boolean().optional(),
});

exports.list = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT u.id, u.name, u.email, u.role, u.manager_id, u.is_manager_approver, u.created_at,
              m.name as manager_name
       FROM users u
       LEFT JOIN users m ON u.manager_id = m.id
       WHERE u.company_id = $1
       ORDER BY u.created_at DESC`,
      [req.user.company_id]
    );
    res.json(result.rows);
  } catch (err) {
    console.error('List users error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

exports.create = async (req, res) => {
  try {
    const { error } = createUserSchema.validate(req.body);
    if (error) return res.status(400).json({ error: error.details[0].message });

    const { name, email, password, role, manager_id, is_manager_approver } = req.body;

    // Check email uniqueness
    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows.length > 0) {
      return res.status(400).json({ error: 'Email already in use' });
    }

    // If manager_id provided, verify they exist in same company
    if (manager_id) {
      const mgr = await pool.query(
        'SELECT id FROM users WHERE id = $1 AND company_id = $2 AND role IN ($3, $4)',
        [manager_id, req.user.company_id, 'manager', 'admin']
      );
      if (mgr.rows.length === 0) {
        return res.status(400).json({ error: 'Invalid manager' });
      }
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const result = await pool.query(
      `INSERT INTO users (company_id, name, email, password_hash, role, manager_id, is_manager_approver)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id, name, email, role, manager_id, is_manager_approver, created_at`,
      [req.user.company_id, name, email, passwordHash, role, manager_id || null, is_manager_approver || false]
    );

    res.status(201).json(result.rows[0]);
  } catch (err) {
    console.error('Create user error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

exports.update = async (req, res) => {
  try {
    const { error } = updateUserSchema.validate(req.body);
    if (error) return res.status(400).json({ error: error.details[0].message });

    const { id } = req.params;
    const { name, role, manager_id, is_manager_approver } = req.body;

    // Verify user belongs to same company
    const userCheck = await pool.query(
      'SELECT id FROM users WHERE id = $1 AND company_id = $2',
      [id, req.user.company_id]
    );
    if (userCheck.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const fields = [];
    const values = [];
    let paramCount = 0;

    if (name !== undefined) { paramCount++; fields.push(`name = $${paramCount}`); values.push(name); }
    if (role !== undefined) { paramCount++; fields.push(`role = $${paramCount}`); values.push(role); }
    if (manager_id !== undefined) { paramCount++; fields.push(`manager_id = $${paramCount}`); values.push(manager_id); }
    if (is_manager_approver !== undefined) { paramCount++; fields.push(`is_manager_approver = $${paramCount}`); values.push(is_manager_approver); }

    if (fields.length === 0) {
      return res.status(400).json({ error: 'No fields to update' });
    }

    paramCount++;
    values.push(id);

    const result = await pool.query(
      `UPDATE users SET ${fields.join(', ')} WHERE id = $${paramCount}
       RETURNING id, name, email, role, manager_id, is_manager_approver`,
      values
    );

    res.json(result.rows[0]);
  } catch (err) {
    console.error('Update user error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

exports.remove = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      'DELETE FROM users WHERE id = $1 AND company_id = $2 AND id != $3 RETURNING id',
      [id, req.user.company_id, req.user.id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found or cannot delete yourself' });
    }
    res.json({ message: 'User deleted' });
  } catch (err) {
    console.error('Delete user error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

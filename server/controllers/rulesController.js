const pool = require('../db/connection');
const Joi = require('joi');

const ruleSchema = Joi.object({
  name: Joi.string().required(),
  description: Joi.string().allow('', null).optional(),
  rule_type: Joi.string().valid('sequential', 'conditional', 'hybrid').required(),
  percentage_threshold: Joi.number().integer().min(1).max(100).allow(null).optional(),
  specific_approver_id: Joi.number().integer().allow(null).optional(),
  steps: Joi.array().items(
    Joi.object({
      approver_id: Joi.number().integer().required(),
      step_order: Joi.number().integer().min(1).required(),
    })
  ).min(1).required(),
});

exports.list = async (req, res) => {
  try {
    const rules = await pool.query(
      `SELECT ar.*, u.name as specific_approver_name
       FROM approval_rules ar
       LEFT JOIN users u ON ar.specific_approver_id = u.id
       WHERE ar.company_id = $1
       ORDER BY ar.created_at DESC`,
      [req.user.company_id]
    );

    // For each rule, get steps
    const result = [];
    for (const rule of rules.rows) {
      const steps = await pool.query(
        `SELECT ars.*, u.name as approver_name
         FROM approval_rule_steps ars
         JOIN users u ON ars.approver_id = u.id
         WHERE ars.rule_id = $1
         ORDER BY ars.step_order ASC`,
        [rule.id]
      );
      result.push({ ...rule, steps: steps.rows });
    }

    res.json(result);
  } catch (err) {
    console.error('List rules error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

exports.create = async (req, res) => {
  try {
    const { error } = ruleSchema.validate(req.body);
    if (error) return res.status(400).json({ error: error.details[0].message });

    const { name, description, rule_type, percentage_threshold, specific_approver_id, steps } = req.body;

    const ruleResult = await pool.query(
      `INSERT INTO approval_rules (company_id, name, description, rule_type, percentage_threshold, specific_approver_id)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [req.user.company_id, name, description || null, rule_type, percentage_threshold || null, specific_approver_id || null]
    );
    const rule = ruleResult.rows[0];

    // Insert steps
    for (const step of steps) {
      await pool.query(
        'INSERT INTO approval_rule_steps (rule_id, approver_id, step_order) VALUES ($1, $2, $3)',
        [rule.id, step.approver_id, step.step_order]
      );
    }

    // Return with steps
    const stepsResult = await pool.query(
      `SELECT ars.*, u.name as approver_name
       FROM approval_rule_steps ars
       JOIN users u ON ars.approver_id = u.id
       WHERE ars.rule_id = $1
       ORDER BY ars.step_order ASC`,
      [rule.id]
    );

    res.status(201).json({ ...rule, steps: stepsResult.rows });
  } catch (err) {
    console.error('Create rule error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

exports.update = async (req, res) => {
  try {
    const { id } = req.params;
    const { name, description, rule_type, percentage_threshold, specific_approver_id, steps } = req.body;

    // Verify rule belongs to company
    const ruleCheck = await pool.query(
      'SELECT id FROM approval_rules WHERE id = $1 AND company_id = $2',
      [id, req.user.company_id]
    );
    if (ruleCheck.rows.length === 0) {
      return res.status(404).json({ error: 'Rule not found' });
    }

    await pool.query(
      `UPDATE approval_rules SET name = COALESCE($1, name), description = COALESCE($2, description),
       rule_type = COALESCE($3, rule_type), percentage_threshold = $4, specific_approver_id = $5
       WHERE id = $6`,
      [name, description, rule_type, percentage_threshold || null, specific_approver_id || null, id]
    );

    // Replace steps
    if (steps && steps.length > 0) {
      await pool.query('DELETE FROM approval_rule_steps WHERE rule_id = $1', [id]);
      for (const step of steps) {
        await pool.query(
          'INSERT INTO approval_rule_steps (rule_id, approver_id, step_order) VALUES ($1, $2, $3)',
          [id, step.approver_id, step.step_order]
        );
      }
    }

    // Return updated
    const ruleResult = await pool.query('SELECT * FROM approval_rules WHERE id = $1', [id]);
    const stepsResult = await pool.query(
      `SELECT ars.*, u.name as approver_name
       FROM approval_rule_steps ars
       JOIN users u ON ars.approver_id = u.id
       WHERE ars.rule_id = $1
       ORDER BY ars.step_order ASC`,
      [id]
    );

    res.json({ ...ruleResult.rows[0], steps: stepsResult.rows });
  } catch (err) {
    console.error('Update rule error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

exports.remove = async (req, res) => {
  try {
    const { id } = req.params;
    const result = await pool.query(
      'DELETE FROM approval_rules WHERE id = $1 AND company_id = $2 RETURNING id',
      [id, req.user.company_id]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'Rule not found' });
    }
    res.json({ message: 'Rule deleted' });
  } catch (err) {
    console.error('Delete rule error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

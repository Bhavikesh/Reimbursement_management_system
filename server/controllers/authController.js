const pool = require('../db/connection');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const Joi = require('joi');

const signupSchema = Joi.object({
  companyName: Joi.string().required(),
  name: Joi.string().required(),
  email: Joi.string().email().required(),
  password: Joi.string().min(6).required(),
  country: Joi.string().required(),
  currency: Joi.string().max(10).required(),
});

const loginSchema = Joi.object({
  email: Joi.string().email().required(),
  password: Joi.string().required(),
});

function generateToken(user) {
  return jwt.sign(
    { id: user.id, company_id: user.company_id, role: user.role, email: user.email, name: user.name },
    process.env.JWT_SECRET,
    { expiresIn: '24h' }
  );
}

exports.signup = async (req, res) => {
  try {
    const { error } = signupSchema.validate(req.body);
    if (error) return res.status(400).json({ error: error.details[0].message });

    const { companyName, name, email, password, country, currency } = req.body;

    // Check if email already exists
    const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
    if (existing.rows.length > 0) {
      return res.status(400).json({ error: 'Email already registered' });
    }

    // Create company
    const companyResult = await pool.query(
      'INSERT INTO companies (name, country, default_currency) VALUES ($1, $2, $3) RETURNING *',
      [companyName, country, currency]
    );
    const company = companyResult.rows[0];

    // Hash password and create admin user
    const passwordHash = await bcrypt.hash(password, 10);
    const userResult = await pool.query(
      'INSERT INTO users (company_id, name, email, password_hash, role) VALUES ($1, $2, $3, $4, $5) RETURNING *',
      [company.id, name, email, passwordHash, 'admin']
    );
    const user = userResult.rows[0];

    const token = generateToken(user);

    res.status(201).json({
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role, company_id: user.company_id },
      company: { id: company.id, name: company.name, country: company.country, default_currency: company.default_currency }
    });
  } catch (err) {
    console.error('Signup error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

exports.login = async (req, res) => {
  try {
    const { error } = loginSchema.validate(req.body);
    if (error) return res.status(400).json({ error: error.details[0].message });

    const { email, password } = req.body;

    const result = await pool.query(
      `SELECT u.*, c.name as company_name, c.default_currency, c.country 
       FROM users u JOIN companies c ON u.company_id = c.id 
       WHERE u.email = $1`,
      [email]
    );

    if (result.rows.length === 0) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const user = result.rows[0];
    const validPassword = await bcrypt.compare(password, user.password_hash);
    if (!validPassword) {
      return res.status(401).json({ error: 'Invalid email or password' });
    }

    const token = generateToken(user);

    res.json({
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role, company_id: user.company_id },
      company: { id: user.company_id, name: user.company_name, default_currency: user.default_currency, country: user.country }
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

exports.me = async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT u.id, u.name, u.email, u.role, u.company_id, u.manager_id, u.is_manager_approver,
              c.name as company_name, c.default_currency, c.country
       FROM users u JOIN companies c ON u.company_id = c.id
       WHERE u.id = $1`,
      [req.user.id]
    );

    if (result.rows.length === 0) {
      return res.status(404).json({ error: 'User not found' });
    }

    const user = result.rows[0];
    res.json({
      user: {
        id: user.id, name: user.name, email: user.email, role: user.role,
        company_id: user.company_id, manager_id: user.manager_id,
        is_manager_approver: user.is_manager_approver
      },
      company: {
        id: user.company_id, name: user.company_name,
        default_currency: user.default_currency, country: user.country
      }
    });
  } catch (err) {
    console.error('Me error:', err);
    res.status(500).json({ error: 'Internal server error' });
  }
};

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  company_id INT REFERENCES companies(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  email VARCHAR(255) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role VARCHAR(20) CHECK (role IN ('admin','manager','employee')) NOT NULL,
  manager_id INT REFERENCES users(id) ON DELETE SET NULL,
  is_manager_approver BOOLEAN DEFAULT false,
  created_at TIMESTAMP DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS expenses (
  id SERIAL PRIMARY KEY,
  company_id INT REFERENCES companies(id) ON DELETE CASCADE,
  employee_id INT REFERENCES users(id) ON DELETE CASCADE,
  amount NUMERIC(12,2) NOT NULL,
  currency VARCHAR(10) NOT NULL,
  amount_in_base_currency NUMERIC(12,2),
  exchange_rate NUMERIC(12,6),
  category VARCHAR(100),
  description TEXT,
  date DATE NOT NULL,
  receipt_url TEXT,
  status VARCHAR(20) DEFAULT 'pending'
    CHECK (status IN ('pending','approved','rejected')),
  risk_score INT DEFAULT 0,
  created_at TIMESTAMP DEFAULT NOW()
);

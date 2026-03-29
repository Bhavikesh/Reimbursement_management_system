CREATE TABLE IF NOT EXISTS approval_rules (
  id SERIAL PRIMARY KEY,
  company_id INT REFERENCES companies(id) ON DELETE CASCADE,
  name VARCHAR(255),
  description TEXT,
  rule_type VARCHAR(20)
    CHECK (rule_type IN ('sequential','conditional','hybrid')) NOT NULL,
  percentage_threshold INT,
  specific_approver_id INT REFERENCES users(id) ON DELETE SET NULL,
  created_at TIMESTAMP DEFAULT NOW()
);

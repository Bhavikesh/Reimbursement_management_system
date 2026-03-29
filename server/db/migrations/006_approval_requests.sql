CREATE TABLE IF NOT EXISTS approval_requests (
  id SERIAL PRIMARY KEY,
  expense_id INT REFERENCES expenses(id) ON DELETE CASCADE,
  approver_id INT REFERENCES users(id) ON DELETE CASCADE,
  step_order INT,
  status VARCHAR(20) DEFAULT 'pending'
    CHECK (status IN ('pending','approved','rejected')),
  comment TEXT,
  acted_at TIMESTAMP
);

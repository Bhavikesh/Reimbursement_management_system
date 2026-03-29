CREATE TABLE IF NOT EXISTS approval_rule_steps (
  id SERIAL PRIMARY KEY,
  rule_id INT REFERENCES approval_rules(id) ON DELETE CASCADE,
  approver_id INT REFERENCES users(id) ON DELETE CASCADE,
  step_order INT NOT NULL
);

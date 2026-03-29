const pool = require('../db/connection');

function calcRiskScore(amountBase, category, submittedAt, employeeHistory) {
  let score = 10;

  // Category risk weights
  const highRiskCategories = ['Miscellaneous', 'Other', 'Meals', 'Entertainment'];
  if (highRiskCategories.includes(category)) score += 15;
  if (category === 'Travel') score += 5;

  // Amount thresholds
  if (amountBase > 20000) score += 40;
  else if (amountBase > 5000) score += 20;
  else if (amountBase > 1000) score += 10;

  // Odd submission time
  const hour = new Date(submittedAt).getHours();
  if (hour < 7 || hour > 22) score += 15;

  // Duplicate detection (same amount + category within 7 days)
  if (employeeHistory && employeeHistory.length > 0) {
    const isDuplicate = employeeHistory.some(e =>
      parseFloat(e.amount_in_base_currency) === amountBase &&
      e.category === category &&
      Math.abs(new Date(e.date) - new Date(submittedAt)) <= 7 * 86400000
    );
    if (isDuplicate) score += 25;
  }

  return Math.min(score, 100);
}

function getRiskLabel(score) {
  if (score >= 70) return { label: 'High', color: '#e8533a' };
  if (score >= 40) return { label: 'Medium', color: '#f5a623' };
  return { label: 'Low', color: '#2ecc8a' };
}

async function calculateAndStore(expenseId, employeeId, amountBase, category, submittedAt) {
  // Fetch employee history for duplicate check
  const historyResult = await pool.query(
    `SELECT amount_in_base_currency, category, date FROM expenses
     WHERE employee_id = $1 AND id != $2
     ORDER BY date DESC LIMIT 20`,
    [employeeId, expenseId]
  );

  const score = calcRiskScore(amountBase, category, submittedAt, historyResult.rows);

  await pool.query('UPDATE expenses SET risk_score = $1 WHERE id = $2', [score, expenseId]);

  return score;
}

module.exports = { calcRiskScore, getRiskLabel, calculateAndStore };

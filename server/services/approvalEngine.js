const pool = require('../db/connection');
const { writeLog } = require('./auditService');

/**
 * Get the active approval rule for a company.
 */
async function getRuleForCompany(companyId) {
  const result = await pool.query(
    'SELECT * FROM approval_rules WHERE company_id = $1 ORDER BY created_at DESC LIMIT 1',
    [companyId]
  );
  return result.rows[0] || null;
}

/**
 * Get ordered steps for a rule.
 */
async function getStepsForRule(ruleId) {
  const result = await pool.query(
    `SELECT ars.*, u.name as approver_name, u.email as approver_email
     FROM approval_rule_steps ars
     JOIN users u ON ars.approver_id = u.id
     WHERE ars.rule_id = $1 ORDER BY ars.step_order ASC`,
    [ruleId]
  );
  return result.rows;
}

/**
 * Get approval requests for an expense.
 */
async function getApprovalRequests(expenseId) {
  const result = await pool.query(
    `SELECT ar.*, u.name as approver_name
     FROM approval_requests ar
     JOIN users u ON ar.approver_id = u.id
     WHERE ar.expense_id = $1 ORDER BY ar.step_order ASC`,
    [expenseId]
  );
  return result.rows;
}

/**
 * Create an approval request for a specific approver and step.
 */
async function createApprovalRequest(expenseId, approverId, stepOrder) {
  await pool.query(
    'INSERT INTO approval_requests (expense_id, approver_id, step_order, status) VALUES ($1, $2, $3, $4)',
    [expenseId, approverId, stepOrder, 'pending']
  );
}

/**
 * Initiate the approval workflow for a newly submitted expense.
 * 
 * FLOW:
 * 1. If is_manager_approver is TRUE and manager exists → manager is step 0 (first approver)
 *    - Only creates step 0. Subsequent steps are created after manager approves.
 * 2. If is_manager_approver is FALSE → skip manager, start directly with rule steps
 * 3. If no rule exists → auto-approve
 * 4. Sequential rule → create only step 1
 * 5. Conditional rule → create ALL steps in parallel
 * 6. Hybrid rule → create step 1 (evaluates conditions after each action)
 */
async function initiateApproval(expenseId, employeeId, companyId) {
  const empResult = await pool.query(
    'SELECT manager_id, is_manager_approver FROM users WHERE id = $1',
    [employeeId]
  );
  const employee = empResult.rows[0];

  // CASE 1: Manager is first approver
  if (employee.is_manager_approver && employee.manager_id) {
    // Manager gets step_order = 0 (before rule steps which start at 1)
    await createApprovalRequest(expenseId, employee.manager_id, 0);
    // Don't create further steps yet — they're created when manager approves
    return;
  }

  // CASE 2: No manager-first — go straight to company rule
  const rule = await getRuleForCompany(companyId);
  if (!rule) {
    // No rule defined → auto-approve
    await pool.query("UPDATE expenses SET status = 'approved' WHERE id = $1", [expenseId]);
    await writeLog(companyId, null, 'expense_auto_approved', 'expense', expenseId, {
      reason: 'No approval rule configured'
    });
    return;
  }

  const steps = await getStepsForRule(rule.id);
  if (steps.length === 0) {
    await pool.query("UPDATE expenses SET status = 'approved' WHERE id = $1", [expenseId]);
    return;
  }

  // Fetch expense amount for threshold comparison
  const expResult = await pool.query(
    'SELECT amount_in_base_currency FROM expenses WHERE id = $1',
    [expenseId]
  );
  const expenseAmount = parseFloat(expResult.rows[0].amount_in_base_currency || 0);

  // Check amount threshold bypass
  if (rule.amount_threshold !== null && expenseAmount <= parseFloat(rule.amount_threshold)) {
    await pool.query("UPDATE expenses SET status = 'approved' WHERE id = $1", [expenseId]);
    await writeLog(companyId, null, 'expense_auto_approved', 'expense', expenseId, {
      reason: `Amount ${expenseAmount} did not meet rule threshold ${rule.amount_threshold}`
    });
    return;
  }

  if (rule.rule_type === 'conditional') {
    // Conditional: create ALL approval requests at once for parallel evaluation
    for (const step of steps) {
      await createApprovalRequest(expenseId, step.approver_id, step.step_order);
    }
  } else {
    // Sequential or Hybrid → only create the first step
    await createApprovalRequest(expenseId, steps[0].approver_id, steps[0].step_order);
  }
}

/**
 * Process an approval/rejection action and advance the workflow.
 *
 * EDGE CASES HANDLED:
 * 1. Rejection → always stops the entire flow, marks expense as rejected
 * 2. Manager-first flow → after manager approves, create rule steps
 * 3. Sequential → advance to next step, approve if no more steps
 * 4. Conditional → evaluate percentage/specific-approver rules after each action
 * 5. Hybrid → advance sequentially BUT also check conditions after each step
 * 6. Specific approver override → if CFO approves, auto-approve entire expense
 * 7. Percentage threshold → if X% approved, auto-approve
 */
async function processApprovalAction(expenseId, approverId, action, companyId, employeeId) {
  const empResult = await pool.query(
    'SELECT manager_id, is_manager_approver FROM users WHERE id = $1',
    [employeeId]
  );
  const employee = empResult.rows[0];
  const approverIdInt = parseInt(approverId);

  // ── REJECTION: Always stops the entire flow ──
  if (action === 'rejected') {
    await pool.query("UPDATE expenses SET status = 'rejected' WHERE id = $1", [expenseId]);
    // Cancel all remaining pending requests
    await pool.query(
      "UPDATE approval_requests SET status = 'rejected', comment = 'Auto-rejected (prior step rejected)', acted_at = NOW() WHERE expense_id = $1 AND status = 'pending'",
      [expenseId]
    );
    return;
  }

  // ── APPROVAL FLOW ──
  const rule = await getRuleForCompany(companyId);

  // Check if this was the manager-first approval (step_order = 0)
  const managerRequest = await pool.query(
    'SELECT * FROM approval_requests WHERE expense_id = $1 AND approver_id = $2 AND step_order = 0',
    [expenseId, approverIdInt]
  );
  const wasManagerStep = managerRequest.rows.length > 0 && employee.is_manager_approver && employee.manager_id === approverIdInt;

  if (wasManagerStep) {
    // Manager approved — now create rule-based steps
    if (!rule) {
      // No further rules → expense approved after manager
      await pool.query("UPDATE expenses SET status = 'approved' WHERE id = $1", [expenseId]);
      return;
    }
    const steps = await getStepsForRule(rule.id);
    if (steps.length === 0) {
      await pool.query("UPDATE expenses SET status = 'approved' WHERE id = $1", [expenseId]);
      return;
    }

    // Fetch expense amount for threshold comparison
    const expResult = await pool.query(
      'SELECT amount_in_base_currency FROM expenses WHERE id = $1',
      [expenseId]
    );
    const expenseAmount = parseFloat(expResult.rows[0].amount_in_base_currency || 0);

    // Check amount threshold bypass
    if (rule.amount_threshold !== null && expenseAmount <= parseFloat(rule.amount_threshold)) {
      await pool.query("UPDATE expenses SET status = 'approved' WHERE id = $1", [expenseId]);
      await writeLog(companyId, null, 'expense_auto_approved', 'expense', expenseId, {
        reason: `Amount ${expenseAmount} did not meet rule threshold ${rule.amount_threshold}`
      });
      return;
    }

    if (rule.rule_type === 'conditional') {
      // Create all steps in parallel
      for (const step of steps) {
        await createApprovalRequest(expenseId, step.approver_id, step.step_order);
      }
    } else {
      // Sequential/Hybrid → create first rule step
      await createApprovalRequest(expenseId, steps[0].approver_id, steps[0].step_order);
    }
    return;
  }

  // ── NOT manager step — process rule-based flow ──
  if (!rule) {
    await pool.query("UPDATE expenses SET status = 'approved' WHERE id = $1", [expenseId]);
    return;
  }

  const steps = await getStepsForRule(rule.id);
  const allRequests = await getApprovalRequests(expenseId);
  // Filter out manager step (step_order=0) for rule evaluation
  const ruleRequests = allRequests.filter(r => r.step_order > 0);

  // ── CONDITIONAL or HYBRID evaluation ──
  if (rule.rule_type === 'conditional' || rule.rule_type === 'hybrid') {
    const approved = ruleRequests.filter(r => r.status === 'approved');

    // Check 1: Specific approver override (e.g., CFO approves → auto-approve all)
    if (rule.specific_approver_id) {
      const specificApproved = approved.find(
        r => parseInt(r.approver_id) === parseInt(rule.specific_approver_id)
      );
      if (specificApproved) {
        await pool.query("UPDATE expenses SET status = 'approved' WHERE id = $1", [expenseId]);
        await pool.query(
          "UPDATE approval_requests SET status = 'approved', comment = 'Auto-approved (specific approver rule)', acted_at = NOW() WHERE expense_id = $1 AND status = 'pending'",
          [expenseId]
        );
        return;
      }
    }

    // Check 2: Percentage threshold
    if (rule.percentage_threshold) {
      const totalApprovers = steps.length;
      const pct = totalApprovers > 0 ? (approved.length / totalApprovers) * 100 : 0;
      if (pct >= rule.percentage_threshold) {
        await pool.query("UPDATE expenses SET status = 'approved' WHERE id = $1", [expenseId]);
        await pool.query(
          "UPDATE approval_requests SET status = 'approved', comment = 'Auto-approved (percentage threshold met)', acted_at = NOW() WHERE expense_id = $1 AND status = 'pending'",
          [expenseId]
        );
        return;
      }
    }

    // For HYBRID: advance to next sequential step if conditions not yet met
    if (rule.rule_type === 'hybrid') {
      const currentRequest = ruleRequests.find(r => parseInt(r.approver_id) === approverIdInt);
      if (currentRequest) {
        const nextStep = steps.find(s => s.step_order === currentRequest.step_order + 1);
        if (nextStep) {
          const exists = ruleRequests.find(r => r.step_order === nextStep.step_order);
          if (!exists) {
            await createApprovalRequest(expenseId, nextStep.approver_id, nextStep.step_order);
          }
        } else {
          // All steps done — re-check final conditions
          const finalRequests = await getApprovalRequests(expenseId);
          const ruleOnly = finalRequests.filter(r => r.step_order > 0);
          const allDone = ruleOnly.every(r => r.status !== 'pending');
          if (allDone) {
            const finalApproved = ruleOnly.filter(r => r.status === 'approved').length;
            const finalPct = steps.length > 0 ? (finalApproved / steps.length) * 100 : 0;
            if (rule.percentage_threshold && finalPct >= rule.percentage_threshold) {
              await pool.query("UPDATE expenses SET status = 'approved' WHERE id = $1", [expenseId]);
            } else if (finalApproved === steps.length) {
              // Everyone approved
              await pool.query("UPDATE expenses SET status = 'approved' WHERE id = $1", [expenseId]);
            } else {
              await pool.query("UPDATE expenses SET status = 'rejected' WHERE id = $1", [expenseId]);
            }
          }
        }
      }
      return;
    }

    // PURE CONDITIONAL — check if all have acted
    const allActed = ruleRequests.every(r => r.status !== 'pending');
    if (allActed) {
      // Conditions weren't met (we checked above) → rejected
      await pool.query("UPDATE expenses SET status = 'rejected' WHERE id = $1", [expenseId]);
    }
    return;
  }

  // ── SEQUENTIAL flow ──
  const currentRequest = ruleRequests.find(r => parseInt(r.approver_id) === approverIdInt);
  if (!currentRequest) return;

  const nextStep = steps.find(s => s.step_order === currentRequest.step_order + 1);
  if (!nextStep) {
    // No more steps → expense approved
    await pool.query("UPDATE expenses SET status = 'approved' WHERE id = $1", [expenseId]);
    return;
  }

  // Create next approval request
  await createApprovalRequest(expenseId, nextStep.approver_id, nextStep.step_order);
}

module.exports = {
  initiateApproval,
  processApprovalAction,
  getApprovalRequests,
  getRuleForCompany,
  getStepsForRule,
  createApprovalRequest,
};

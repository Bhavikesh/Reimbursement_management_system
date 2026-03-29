const pool = require('../db/connection');

async function writeLog(companyId, actorId, action, entityType, entityId, meta = {}) {
  try {
    await pool.query(
      `INSERT INTO audit_logs (company_id, actor_id, action, entity_type, entity_id, meta)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [companyId, actorId, action, entityType, entityId, JSON.stringify(meta)]
    );
  } catch (err) {
    console.error('Audit log write error:', err);
  }
}

async function getLogsForEntity(entityType, entityId) {
  const result = await pool.query(
    `SELECT al.*, u.name as actor_name
     FROM audit_logs al
     LEFT JOIN users u ON al.actor_id = u.id
     WHERE al.entity_type = $1 AND al.entity_id = $2
     ORDER BY al.created_at ASC`,
    [entityType, entityId]
  );
  return result.rows;
}

module.exports = { writeLog, getLogsForEntity };

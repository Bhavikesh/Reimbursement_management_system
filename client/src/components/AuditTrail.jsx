export default function AuditTrail({ logs }) {
  if (!logs || logs.length === 0) {
    return <p className="text-muted">No audit trail available.</p>;
  }

  const formatAction = (action) => {
    return action.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
  };

  return (
    <div className="audit-trail">
      <h4 className="audit-title">Audit Trail</h4>
      <div className="audit-list">
        {logs.map((log, idx) => (
          <div key={log.id || idx} className="audit-item">
            <div className="audit-dot" />
            <div className="audit-content">
              <div className="audit-header">
                <span className="audit-actor">{log.actor_name || 'System'}</span>
                <span className="audit-action">{formatAction(log.action)}</span>
              </div>
              <span className="audit-time">
                {new Date(log.created_at).toLocaleString()}
              </span>
              {log.meta && log.meta.comment && (
                <span className="audit-comment">"{log.meta.comment}"</span>
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

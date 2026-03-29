export default function ApprovalStepper({ steps }) {
  if (!steps || steps.length === 0) return null;

  return (
    <div className="approval-stepper">
      {steps.map((step, idx) => {
        const statusClass = step.status === 'approved' ? 'step-approved' :
                            step.status === 'rejected' ? 'step-rejected' :
                            'step-pending';
        return (
          <div key={step.id || idx} className="stepper-item">
            <div className={`stepper-circle ${statusClass}`}>
              {step.status === 'approved' ? '✓' :
               step.status === 'rejected' ? '✗' :
               step.step_order}
            </div>
            <div className="stepper-info">
              <span className="stepper-name">{step.approver_name}</span>
              <span className={`stepper-status ${statusClass}`}>
                {step.status}
              </span>
              {step.comment && (
                <span className="stepper-comment">"{step.comment}"</span>
              )}
            </div>
            {idx < steps.length - 1 && <div className={`stepper-line ${statusClass}`} />}
          </div>
        );
      })}
    </div>
  );
}

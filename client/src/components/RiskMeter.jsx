export default function RiskMeter({ score }) {
  const getColor = (s) => {
    if (s >= 70) return '#e8533a';
    if (s >= 40) return '#f5a623';
    return '#2ecc8a';
  };

  const getLabel = (s) => {
    if (s >= 70) return 'High';
    if (s >= 40) return 'Medium';
    return 'Low';
  };

  const color = getColor(score);
  const label = getLabel(score);

  return (
    <div className="risk-meter">
      <div className="risk-meter-header">
        <span className="risk-label">Risk Score</span>
        <span className="risk-value mono" style={{ color }}>{score}</span>
      </div>
      <div className="risk-bar-track">
        <div
          className="risk-bar-fill"
          style={{ width: `${score}%`, backgroundColor: color }}
        />
      </div>
      <span className="risk-level" style={{ color }}>{label}</span>
    </div>
  );
}

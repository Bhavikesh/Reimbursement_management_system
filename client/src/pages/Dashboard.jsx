import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { getStats, getRiskAlerts, getByCategory } from '../api';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import RiskMeter from '../components/RiskMeter';

const COLORS = ['#e8533a', '#4a8cff', '#2ecc8a', '#f5a623', '#a78bfa', '#ec4899', '#14b8a6', '#f97316'];

export default function Dashboard() {
  const { user, company } = useAuth();
  const [stats, setStats] = useState(null);
  const [riskAlerts, setRiskAlerts] = useState([]);
  const [categories, setCategories] = useState([]);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      const [statsRes, riskRes, catRes] = await Promise.all([
        getStats(), getRiskAlerts(), getByCategory()
      ]);
      setStats(statsRes.data);
      setRiskAlerts(riskRes.data);
      setCategories(catRes.data);
    } catch (err) {
      console.error('Dashboard load error:', err);
    }
  };

  const formatCurrency = (amt) => {
    return new Intl.NumberFormat('en-US', {
      style: 'currency', currency: company?.default_currency || 'USD',
      minimumFractionDigits: 0, maximumFractionDigits: 0,
    }).format(amt);
  };

  if (!stats) {
    return <div className="page-loading"><div className="spinner"></div></div>;
  }

  return (
    <div className="page dashboard-page">
      <div className="page-header">
        <div>
          <h1>Dashboard</h1>
          <p className="text-muted">Overview of expense management</p>
        </div>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon stat-blue">📊</div>
          <div className="stat-info">
            <span className="stat-value mono">{stats.total}</span>
            <span className="stat-label">Total Expenses</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon stat-amber">⏳</div>
          <div className="stat-info">
            <span className="stat-value mono">{stats.pending}</span>
            <span className="stat-label">Pending</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon stat-green">✅</div>
          <div className="stat-info">
            <span className="stat-value mono">{stats.approved}</span>
            <span className="stat-label">Approved</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon stat-red">❌</div>
          <div className="stat-info">
            <span className="stat-value mono">{stats.rejected}</span>
            <span className="stat-label">Rejected</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon stat-purple">🚩</div>
          <div className="stat-info">
            <span className="stat-value mono">{stats.flagged}</span>
            <span className="stat-label">Flagged</span>
          </div>
        </div>
        <div className="stat-card stat-wide">
          <div className="stat-icon stat-green">💰</div>
          <div className="stat-info">
            <span className="stat-value mono">{formatCurrency(stats.total_approved_amount)}</span>
            <span className="stat-label">Total Approved Amount</span>
          </div>
        </div>
      </div>

      <div className="dashboard-charts">
        <div className="chart-card">
          <h3>Spend by Category</h3>
          {categories.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={categories}>
                <CartesianGrid strokeDasharray="3 3" stroke="#2a3245" />
                <XAxis dataKey="category" stroke="#8b92a8" fontSize={12} />
                <YAxis stroke="#8b92a8" fontSize={12} />
                <Tooltip
                  contentStyle={{ background: '#1e2535', border: '1px solid #2a3245', borderRadius: '8px', color: '#e8eaf2' }}
                />
                <Bar dataKey="total_amount" fill="#e8533a" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-muted">No expense data yet</p>
          )}
        </div>

        <div className="chart-card">
          <h3>Category Distribution</h3>
          {categories.length > 0 ? (
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie data={categories} dataKey="count" nameKey="category" cx="50%" cy="50%"
                     outerRadius={100} label={({category, count}) => `${category}: ${count}`}>
                  {categories.map((_, idx) => (
                    <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip contentStyle={{ background: '#1e2535', border: '1px solid #2a3245', borderRadius: '8px', color: '#e8eaf2' }} />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-muted">No expense data yet</p>
          )}
        </div>
      </div>

      {(user.role === 'admin' || user.role === 'manager') && riskAlerts.length > 0 && (
        <div className="section">
          <h3>⚠️ Risk Alerts</h3>
          <div className="table-container">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Employee</th>
                  <th>Category</th>
                  <th>Amount</th>
                  <th>Risk Score</th>
                  <th>Date</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {riskAlerts.map(alert => (
                  <tr key={alert.id}>
                    <td>{alert.employee_name}</td>
                    <td>{alert.category}</td>
                    <td className="mono">{formatCurrency(alert.amount_in_base_currency)}</td>
                    <td><RiskMeter score={alert.risk_score} /></td>
                    <td>{new Date(alert.date).toLocaleDateString()}</td>
                    <td><span className={`status-badge status-${alert.status}`}>{alert.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

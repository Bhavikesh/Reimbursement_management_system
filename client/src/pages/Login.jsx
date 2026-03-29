import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { login as loginAPI, signup as signupAPI, fetchCountries } from '../api';
import toast from 'react-hot-toast';

export default function Login() {
  const [isSignup, setIsSignup] = useState(false);
  const [countries, setCountries] = useState([]);
  const [form, setForm] = useState({
    email: '', password: '', name: '', companyName: '', country: '', currency: '',
  });
  const [loading, setLoading] = useState(false);
  const { loginUser, user } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (user) navigate('/dashboard');
  }, [user]);

  useEffect(() => {
    fetchCountries().then(data => {
      const parsed = data
        .map(c => {
          const currencyKey = c.currencies ? Object.keys(c.currencies)[0] : null;
          if (!currencyKey) return null;
          return {
            country: c.name.common,
            currency: currencyKey,
            symbol: c.currencies[currencyKey]?.symbol || '',
          };
        })
        .filter(Boolean)
        .sort((a, b) => a.country.localeCompare(b.country));
      setCountries(parsed);
    }).catch(() => toast.error('Failed to load countries'));
  }, []);

  const handleCountryChange = (e) => {
    const country = e.target.value;
    const match = countries.find(c => c.country === country);
    setForm(f => ({ ...f, country, currency: match?.currency || '' }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (isSignup) {
        const res = await signupAPI({
          companyName: form.companyName, name: form.name,
          email: form.email, password: form.password,
          country: form.country, currency: form.currency,
        });
        loginUser(res.data.token, res.data.user, res.data.company);
        toast.success('Company created successfully!');
      } else {
        const res = await loginAPI({ email: form.email, password: form.password });
        loginUser(res.data.token, res.data.user, res.data.company);
        toast.success('Welcome back!');
      }
      navigate('/dashboard');
    } catch (err) {
      toast.error(err.response?.data?.error || 'Something went wrong');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page">
      <div className="login-container">
        <div className="login-hero">
          <div className="hero-content">
            <svg width="48" height="48" viewBox="0 0 48 48" fill="none">
              <rect width="48" height="48" rx="14" fill="#e8533a"/>
              <path d="M14 24l8 8 14-14" stroke="#fff" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"/>
            </svg>
            <h1>ReimburseFlow</h1>
            <p>Streamline your expense management with intelligent approval workflows and real-time risk assessment.</p>
            <div className="hero-features">
              <div className="hero-feature">
                <span className="hero-icon">⚡</span>
                <span>Multi-level Approvals</span>
              </div>
              <div className="hero-feature">
                <span className="hero-icon">🛡️</span>
                <span>AI Risk Scoring</span>
              </div>
              <div className="hero-feature">
                <span className="hero-icon">💱</span>
                <span>Multi-Currency Support</span>
              </div>
              <div className="hero-feature">
                <span className="hero-icon">📸</span>
                <span>OCR Receipt Scanning</span>
              </div>
            </div>
          </div>
        </div>

        <div className="login-form-side">
          <div className="login-card">
            <div className="login-tabs">
              <button
                className={`login-tab ${!isSignup ? 'active' : ''}`}
                onClick={() => setIsSignup(false)}
              >
                Sign In
              </button>
              <button
                className={`login-tab ${isSignup ? 'active' : ''}`}
                onClick={() => setIsSignup(true)}
              >
                Sign Up
              </button>
            </div>

            <form onSubmit={handleSubmit} className="auth-form">
              {isSignup && (
                <>
                  <div className="form-group">
                    <label>Company Name</label>
                    <input type="text" value={form.companyName}
                      onChange={e => setForm(f => ({...f, companyName: e.target.value}))}
                      placeholder="Acme Corp" required />
                  </div>
                  <div className="form-group">
                    <label>Your Name</label>
                    <input type="text" value={form.name}
                      onChange={e => setForm(f => ({...f, name: e.target.value}))}
                      placeholder="John Doe" required />
                  </div>
                  <div className="form-group">
                    <label>Country</label>
                    <select value={form.country} onChange={handleCountryChange} required>
                      <option value="">Select country</option>
                      {countries.map(c => (
                        <option key={c.country} value={c.country}>{c.country}</option>
                      ))}
                    </select>
                  </div>
                  {form.currency && (
                    <div className="form-group">
                      <label>Default Currency</label>
                      <input type="text" value={form.currency} readOnly className="readonly" />
                    </div>
                  )}
                </>
              )}
              <div className="form-group">
                <label>Email</label>
                <input type="email" value={form.email}
                  onChange={e => setForm(f => ({...f, email: e.target.value}))}
                  placeholder="you@company.com" required />
              </div>
              <div className="form-group">
                <label>Password</label>
                <input type="password" value={form.password}
                  onChange={e => setForm(f => ({...f, password: e.target.value}))}
                  placeholder="••••••••" required minLength={6} />
              </div>
              <button type="submit" className="btn-primary btn-full" disabled={loading}>
                {loading ? 'Processing...' : (isSignup ? 'Create Company' : 'Sign In')}
              </button>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

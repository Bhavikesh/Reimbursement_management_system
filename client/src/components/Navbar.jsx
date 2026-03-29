import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, company, logout } = useAuth();
  const navigate = useNavigate();

  if (!user) return null;

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const roleBadgeClass = `role-badge role-${user.role}`;

  return (
    <nav className="navbar">
      <div className="nav-left">
        <div className="nav-logo">
          <svg width="28" height="28" viewBox="0 0 28 28" fill="none">
            <rect width="28" height="28" rx="8" fill="#e8533a"/>
            <path d="M8 14l4 4 8-8" stroke="#fff" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
          <span className="nav-title">ReimburseFlow</span>
        </div>
        <div className="nav-links">
          <NavLink to="/dashboard" className={({isActive}) => isActive ? 'nav-link active' : 'nav-link'}>
            Dashboard
          </NavLink>
          {user.role === 'employee' && (
            <NavLink to="/submit" className={({isActive}) => isActive ? 'nav-link active' : 'nav-link'}>
              Submit Expense
            </NavLink>
          )}
          {/* Employee sees own expenses, Manager sees team expenses */}
          {(user.role === 'employee' || user.role === 'manager') && (
            <NavLink to="/my-expenses" className={({isActive}) => isActive ? 'nav-link active' : 'nav-link'}>
              {user.role === 'manager' ? 'Team Expenses' : 'My Expenses'}
            </NavLink>
          )}
          {(user.role === 'manager' || user.role === 'admin') && (
            <NavLink to="/approvals" className={({isActive}) => isActive ? 'nav-link active' : 'nav-link'}>
              Approvals
            </NavLink>
          )}
          {user.role === 'admin' && (
            <>
              <NavLink to="/all-expenses" className={({isActive}) => isActive ? 'nav-link active' : 'nav-link'}>
                All Expenses
              </NavLink>
              <NavLink to="/admin" className={({isActive}) => isActive ? 'nav-link active' : 'nav-link'}>
                Admin
              </NavLink>
            </>
          )}
        </div>
      </div>
      <div className="nav-right">
        <div className="nav-company">{company?.name}</div>
        <span className={roleBadgeClass}>{user.role}</span>
        <div className="nav-user">
          <span className="nav-user-name">{user.name}</span>
          <button className="btn-logout" onClick={handleLogout}>Logout</button>
        </div>
      </div>
    </nav>
  );
}

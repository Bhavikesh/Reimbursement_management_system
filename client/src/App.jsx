import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import Navbar from './components/Navbar';
import Toast from './components/Toast';
import RoleGuard from './components/RoleGuard';
import Login from './pages/Login';
import Dashboard from './pages/Dashboard';
import SubmitExpense from './pages/SubmitExpense';
import MyExpenses from './pages/MyExpenses';
import Approvals from './pages/Approvals';
import Admin from './pages/Admin';

function AppRoutes() {
  const { user, loading } = useAuth();

  if (loading) {
    return <div className="loading-screen"><div className="spinner"></div></div>;
  }

  return (
    <>
      {user && <Navbar />}
      <main className={user ? 'main-content' : ''}>
        <Routes>
          <Route path="/" element={user ? <Navigate to="/dashboard" /> : <Login />} />
          <Route path="/dashboard" element={
            <RoleGuard><Dashboard /></RoleGuard>
          } />
          <Route path="/submit" element={
            <RoleGuard allowed={['employee']}><SubmitExpense /></RoleGuard>
          } />
          {/* Employee sees own expenses, Manager sees team expenses */}
          <Route path="/my-expenses" element={
            <RoleGuard allowed={['employee', 'manager']}><MyExpenses /></RoleGuard>
          } />
          {/* Admin sees all expenses across the company */}
          <Route path="/all-expenses" element={
            <RoleGuard allowed={['admin']}><MyExpenses /></RoleGuard>
          } />
          <Route path="/approvals" element={
            <RoleGuard allowed={['manager', 'admin']}><Approvals /></RoleGuard>
          } />
          <Route path="/admin" element={
            <RoleGuard allowed={['admin']}><Admin /></RoleGuard>
          } />
          <Route path="*" element={<Navigate to="/" />} />
        </Routes>
      </main>
    </>
  );
}

function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <Toast />
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}

export default App;
